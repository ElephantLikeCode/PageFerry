// Optional local reader. Build on the signed, measured Reader artifact without changing it.
import {readFileSync as read,writeFileSync as write,existsSync,lstatSync,realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {gzipSync,gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const p=n=>path.join(root,n);
const sha=data=>createHash("sha256").update(data).digest("hex");
const additions=read(p("web/zotero.js"),"utf8").replace(/\r\n/g,"\n");
assert(!/<\/script/i.test(additions));
function once(s,needle,body){
  const i=s.indexOf(needle);
  assert(i>=0&&s.lastIndexOf(needle)===i,"Expected exactly one hook for "+needle.slice(0,96));
  return s.slice(0,i)+body+s.slice(i+needle.length);
}
for(const [dir,original] of [["dist","cd8740b07b2d9a6035131d60b582648909ca673824e2705d027240941e3dbaf2"],["qa","5224735b39a334a189f4f94cff303ccf4ca5dd30199781e8c40db6ecfd56b19c"]]){
  const qa=dir==="qa",raw=read(p(dir+"/PageFerry-Reader.html"));
  assert.equal(sha(raw),original);
  let source=raw.toString("utf8");
  const patch=(a,b)=>{source=once(source,a,b)};
  const needle='annotationType: AnnotationType[subtype?.toUpperCase()],';
  const packed=source.match(/"worker":"([A-Za-z0-9+/=]+)"/)?.[1];
  const code=gunzipSync(Buffer.from(packed,"base64")).toString("utf8");
  const extract=(key,max)=>"(()=>{try{const name='Zotero:"+key+"';if(!dict.has(name))return null;const v=dict.get(name);return typeof v==='string'&&v.length<="+max+"?stringToPDFString(v):false}catch{return false}})()";
  const boxFields="(()=>{try{\n  if(subtype?.toUpperCase()!=='FREETEXT'||!dict.has('Zotero:Rect'))return null;\n  const rect=dict.getArray('Zotero:Rect'),rotate=dict.get('Zotero:Rotation'),size=dict.get('Zotero:FontSize');\n  const color=dict.has('Zotero:Color')?dict.getArray('Zotero:Color'):null;\n  if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rotate!==0||\n      !Number.isFinite(size)||size<1||size>640||!(color===null||Array.isArray(color)&&\n        color.length===3&&color.every(x=>Number.isFinite(x)&&x>=0&&x<=1)))return null;\n  return {rect,size,color};\n}catch{return null}})()";
  const hooked=once(code,needle,needle+"\n      pfZAuthor:"+extract("AuthorName",8192)+", pfZTags:"+extract("Tags",131072)+", pfZKey:"+extract("Key",96)+", pfZBox: "+boxFields+",");
  patch(packed,gzipSync(hooked,{level:7}).toString("base64"));
  patch('["BM","Type","CA","ca","AIS"].includes(key.decodeText())','["BM","Type","CA","ca","AIS","LC","LJ"].includes(key.decodeText())');
  patch('          const spec={Type:"ExtGState"};','          const spec={Type:"ExtGState"};\n          for(const op of ["LC","LJ"])if(get(data,op)){\n            spec[op]=number(get(data,op));inkRequire([0,1,2].includes(spec[op]));\n          }');
  patch('shape(d.dict,compact?"Length Length1 Filter Subtype":font?"Length Length1 Filter":"Length Filter");','shape(d.dict,compact?"Length Length1 Filter Subtype":font||role==="unicode"?"Length Length1 Filter":"Length Filter");');
  const entry="function noteFrom(item,page) {";
  patch(entry,additions+"\n"+entry);
  patch("return {id:item.id,readerPolicy:sourceMarkPolicy(item),","return {id:item.id,zSource:zSource(item),readerPolicy:sourceMarkPolicy(item),");
  patch("row.body=\"\";row.author=\"\";row.subject=\"\"","row.body=\"\";row.author=\"\";row.subject=\"\";row.zSource=null");
  patch("function reserveNames(a,b){","function reserveNames(a,b,forZotero=false){");
  patch("/[0-9]/.test(key)&&a?.names?.get(key)===1","(/[0-9]/.test(key)||(forZotero&&zNamed(key)))&&a?.names?.get(key)===1");
  patch("async function writeCopy(session,progress){","async function writeCopy(session,progress,forZotero=false){\n  const zProof=new Map();");
  patch('      for(const item of allMarks)if(item.pfName){','      for(const item of allMarks){\n        if(item.pfZKey&&zNamed("Zotero-"+item.pfZKey)&&item.pfName!=="Zotero-"+item.pfZKey){\n          const alias="Zotero-"+item.pfZKey; book.names.set(alias,(book.names.get(alias)||0)+1);\n        }\n      }\n      for(const item of allMarks)if(item.pfName){');
  patch('    const key=info?.persistentName;', '    const key=forZotero&&zNamed(info?.persistentName)&&info.zSource?.key&&info.persistentName!=="Zotero-"+info.zSource.key?null:info?.persistentName;');
  patch('P:page.ref,NM:text(name),T:text(info.author)','P:page.ref,NM:forZotero&&zNamed(name)?lib.PDFString.of(name):text(name),T:text(info.author)');
  patch('putPen(page,pen,profiles,common(pen.row,key))','putPen(page,pen,profiles,common(pen.row,key,pen))');
  patch('    const style=name(get(bs,"S"))||"S";','    const oldStyle=name(get(bs,"S"))||"S";\n    const plain=!drawing&&oldStyle==="N"&&zNamed(row.persistentName)&&row.zSource?.key===row.persistentName.slice(7)&&width>0&&!get(bs,"D")&&name(get(bs,"Type"))==="Border"&&!!get(d,"AP");\n    const style=plain?"S":oldStyle;');
  patch('    if(box)inkRequire(!!shape.DA);','    if(plain)inkRequire(!!ap&&ap.bytes?.length>0&&!ap.raster);\n    if(box)inkRequire(!!shape.DA);');
  patch('const spec=noteTextProgram(bytes,{...resources,fonts:keys});','const spec=noteTextProgram(zFontPrefix(bytes,keys),{...resources,fonts:keys});');
  patch("const reserve=reserveNames(session.a,b);","const reserve=reserveNames(session.a,b,forZotero);");
  patch("const common=(info,name)=>({","const common=(info,name,pen=null)=>({\n      ...zDictionary(info,name,zProof,forZotero,text,pen),");
  patch("item.readerFlags=flagsByName.get(item.name);","item.readerFlags=flagsByName.get(item.name);\n    item.zExpected=zProof.get(item.name);");
  patch("const itemOK=n=>n&&n.pfFlagBits","const itemOK=n=>n&&zReadBack(item,n)&&n.pfFlagBits");
  patch("      (pdf?'<button id=\"proof\"","      (pdf?zOption(kept,project.a,b):'')+\n      (pdf?'<button id=\"proof\"");
  patch('async function exportPDF(preview=false){','async function exportPDF(preview=false){\n  const optedIn=$("useZotero")?.checked===true;');
  patch('Math.floor(i)+" / "+n+" 项"));','Math.floor(i)+" / "+n+" 项"),optedIn);');
  if(qa){
    patch('window.testing={letterHint,','window.testing={zSource,zOption,zNamed,zPayload,letterHint,');
  }else{
    assert(!source.includes('window.testing'));
    patch("页渡 · 校对版","页渡 · 校对版（支持 Zotero 字段）");
  }
  const out=p(dir+"/PageFerry-Zotero.html");
  assert.equal(realpathSync(path.dirname(out)),path.dirname(out));
  if(existsSync(out)){
    assert(lstatSync(out).isFile()&&!lstatSync(out).isSymbolicLink());
    assert(read(out,"utf8").includes("function zReadBack("));
  }
  write(out,source);
  console.log(dir,sha(source));
}
