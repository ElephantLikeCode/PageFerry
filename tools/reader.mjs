// Optional local reader. Build on the signed, measured Form artifact without changing it.
import {readFileSync as read,writeFileSync as write,existsSync,lstatSync,realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {gzipSync,gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const p=n=>path.join(root,n);
const sha=data=>createHash("sha256").update(data).digest("hex");
const additions=read(p("web/reader-policy.js"),"utf8").replace(/\r\n/g,"\n");
assert(!/<\/script/i.test(additions));
function once(s,needle,body){
  const i=s.indexOf(needle);
  assert(i>=0&&s.lastIndexOf(needle)===i,"Expected exactly one hook for "+needle.slice(0,96));
  return s.slice(0,i)+body+s.slice(i+needle.length);
}
for(const [dir,original] of [["dist","7f2c619b1c5aacb133a474962960207f2e63c69f3cae98e252a3166b700c523c"],["qa","75be9182e97f32cacc52537fbce39ac2c28bbc1d2cd27f1c7eed5d4cd68466c5"]]){
  const qa=dir==="qa",raw=read(p(dir+"/PageFerry-Form.html"));
  assert.equal(sha(raw),original);
  let source=raw.toString("utf8");
  const patch=(a,b)=>{source=once(source,a,b)};
  const needle='annotationType: AnnotationType[subtype?.toUpperCase()],';
  const packed=source.match(/"worker":"([A-Za-z0-9+/=]+)"/)?.[1];
  const code=gunzipSync(Buffer.from(packed,"base64")).toString("utf8");
  const hooked=once(code,needle,needle+"\n      pfFlagBits:dict.has('F')?dict.get('F'):0, pfConditional:dict.has('OC'),");
  patch(packed,gzipSync(hooked,{level:7}).toString("base64"));
  const entry="function noteFrom(item,page) {";
  patch(entry,additions+"\n"+entry);
  patch('return {id:item.id,page,type,anchored,','return {id:item.id,readerPolicy:sourceMarkPolicy(item),page,type,anchored,');
  patch('const row=noteFrom(item,index);','const row=noteFrom(item,index);\n        if(row.readerPolicy.hold){row.body="";row.author="";row.subject=""}');
  patch('  await findEditedFields(a,b,rows,signal);','  await findEditedFields(a,b,rows,signal);\n  guardReaderRows(rows,b);');
  patch('  if(r.brokenEdit)return false;','  if(r.readerHold||r.brokenEdit||(r.readerLocked&&r.readerAnchor!==spanKey(s)))return false;');
  patch('!r.action&&!r.manual&&!r.byRule&&!r.batch&&r.body===r.originalBody&&','!r.readerHold&&!r.readerLocked&&!r.action&&!r.manual&&!r.byRule&&!r.batch&&r.body===r.originalBody&&');
  patch('const check=[],profiles=new Map(),penPages=[];','const check=[],profiles=new Map(),penPages=[],flagsByName=new Map();\n  for(const r of keep)guardedOutput(r,false);');
  patch('Type:"Annot",F:4,P:page.ref,NM:text(name)','Type:"Annot",F:carryFlag(info,name,flagsByName),P:page.ref,NM:text(name)');
  patch('  await verifyCopy(bytes,b,check);','  for(const item of check){\n    if(!flagsByName.has(item.name))throw Error("部分标记未能确认显示属性。");\n    item.readerFlags=flagsByName.get(item.name);\n  }\n  await verifyCopy(bytes,b,check);');
  patch('const itemOK=n=>n&&n.subtype===item.kind','const itemOK=n=>n&&n.pfFlagBits===item.readerFlags&&!n.pfConditional&&n.subtype===item.kind');
  patch('if(keep.some(r=>!writableType(r.type)||r.strokes))','for(const r of keep)guardedOutput(r,true);\n  if(keep.some(r=>!writableType(r.type)||r.strokes))');
  patch('title:info.author||"",flags:"print",','title:info.author||"",flags:exchangeFlags(info),');
  patch('if(pin)attributes.icon="Comment";','if(!attributes.flags)delete attributes.flags;\n    if(pin)attributes.icon="Comment";');
  patch('if(data.id!==r.id||!["","keep","skip"].includes(data.action)||','if(((r.readerLocked||r.readerHold)&&(data.body!==null||data.manual))||data.id!==r.id||!["","keep","skip"].includes(data.action)||');
  patch('const edit=row.status==="unsupported"?','const edit=(row.status==="unsupported"||row.readerLocked)?');
  patch('function editNote(){\n  const r=rowAt();','function editNote(){\n  const r=rowAt();\n  if(r.readerHold||r.readerLocked)return;');
  patch('const alt=row.byRule?"":switchMarkup(row);','const alt=(row.readerLocked||row.readerHold||row.byRule)?"":switchMarkup(row);');
  patch('const paint=side=>parts.map(d=>d.same?esc(d[side]):d[side]?"<mark>"+esc(d[side])+"</mark>":"").join("");','const paint=side=>parts.map(d=>markLetters(d,side)).join("");');
  patch('const explanation=readingHint(row,reason,signals)+','const explanation=(row.readerHold?readerAdvice(row):[readingCorrection(row,s),readerAdvice(row),readingHint(row,reason,signals)].filter(Boolean).join(" "))+');
  patch('esc(readingTitle(row,reason))','esc(row.readerHold?"保留在旧版":readingTitle(row,reason))');
  if(qa){
    patch('window.testing={completeXref,','window.testing={letterHint,markLetters,letterPair,sourceMarkPolicy,guardedOutput,exchangeFlags,compareFiles,asPDF:(...args)=>asPDF(...args),writeCopy,writeXFDF,completeXref,');
  }else{
    patch("页渡 · 整页实验版","页渡 · 校对版");
    patch("<span>整页实验版</span>","<span>校对版</span>");
    assert(!source.includes('window.testing'));
  }
  const out=p(dir+"/PageFerry-Reader.html");
  assert.equal(realpathSync(path.dirname(out)),path.dirname(out));
  if(existsSync(out)){
    assert(lstatSync(out).isFile()&&!lstatSync(out).isSymbolicLink());
    assert(read(out,"utf8").includes("function guardReaderRows("));
  }
  write(out,source);
  console.log(dir,sha(source));
}
