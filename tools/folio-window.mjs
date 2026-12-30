// The public bundle differs from the recorded caption reader only in
// manual position review. Verify the inverse edit and matcher digest.
import fs from "node:fs";
import {equation} from "./folio-equation.mjs";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

const file=name=>new URL("../"+name,import.meta.url);
const raw=name=>fs.readFileSync(file(name));
const read=name=>raw(name).toString("utf8").replace(/\r\n/g,"\n");
const sha=b=>createHash("sha256").update(b).digest("hex");
const stamp="tests/benchmark/folio-passages-lock.json";
assert.equal(sha(raw(stamp)),"189bbcd9e461a3d01ff3f6ce5b8d1c3c180727aa8bf1610418abac3bd71944f8");
const lock=JSON.parse(read(stamp));
const lib=read("_build/js/release/build/bridge/frames/frames.js").trimEnd();
const alias=lib.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+previewFrame\s*;?\s*};?$/);
assert(alias&&!/^(?:import|export)\b/m.test(lib.slice(0,alias.index)));
const script="const windowEngine=(()=>{\n"+lib.slice(0,alias.index)+"\nreturn "+alias[1]+
  ";\n})();\n"+read("web/folio-window.js");

const fixtures=await Promise.all(["source","same"].map(equation));
const samples=JSON.stringify(fixtures.map(b=>b.toString("base64")));
const demo=[
  'async function equationExample(){',
  '  if(location.hash!=="#formula"||readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
  '  $("demo").disabled=$("replyDemo").disabled=true;',
  '  try{',
  '    const [a,b]='+samples+'.map((s,i)=>new File([from64(s)],i?"栈桥 · 附录.pdf":"栈桥 · 推导.pdf",{type:"application/pdf"}));',
  '    await begin(a,b,true);',
  '    if(project?.isDemo&&rowAt()&&project.rows.length===1){',
  '      await findTarget();$("lookupWindow")?.click();',
  '    }',
  '  }catch(e){formError(reportError(e))}',
  '  finally{$("demo").disabled=$("replyDemo").disabled=false}',
  '}',
  'if(location.hash==="#formula")window.addEventListener("load",equationExample,{once:true});',
  'window.addEventListener("hashchange",equationExample);'
].join("\n");
const insert=(key,s)=>[key,s+key];
const add=(key,s)=>[key,key+s];
const edits=[
  insert("async function openPanels(){",demo+"\n"),
  insert("const passageCache=new WeakMap();",script+"\n"),
  insert("</style></head>",read("web/folio-window.css")),
  add("async function destination(b,s,r){",
    "\n  const frame=oldWindow(b,r,s);\n  if(frame)return frame;"),
  ["    if(dark<w/3||light<w)return;\n    return {data,w,h};",
    "    if(dark<w/3||light<w)return;\n"+
    "    return {data,w,h,frame:[k*(left-x),k*(top-y),k*(right-x),k*(bottom-y)]};"],
  insert('  bindLineCheck(row,book,()=>head||boxesMode,',
    '  bindWindowPreview(row,book,()=>head||boxesMode,draw,()=>{first=null;void draw(page)});\n'),
  ["const q=pin?rectQuad(pinBounds(book,span)):quadFrom(book,span,grid);",
    "const q=pin?rectQuad(pinBounds(book,span)):(oldWindow(book,row,span)||quadFrom(book,span,grid));"],
  ['    setText("positionText",picked);',
    '    if(s&&oldWindow(book,row,s)){\n      hide("nextPart");\n'+
    '      setText("positionText","预览原框 · 第 "+(s.page+1)+" 页。请看纸面符号，再使用选中位置。");\n'+
    '    }else setText("positionText",quoteClean(picked));'],
  ["const format=project.rows.some(r=>chosen(r)?.tail",
    'const format=project.rows.some(r=>oldWindow(project.b,r,chosen(r)))?"pageferry/4":\n'+
    '    project.rows.some(r=>chosen(r)?.tail'],
  insert("    id:r.id,action:r.action,byRule:!!r.byRule,to:chosen(r)||null,",
    "    originalBox:oldWindow(project.b,r,chosen(r))?true:undefined,\n"),
  ['["pageferry/1","pageferry/2","pageferry/3"].includes(record.format)',
    '["pageferry/1","pageferry/2","pageferry/3","pageferry/4"].includes(record.format)'],
  ['(data.to.parts||data.to.tail.parts)&&record.format!=="pageferry/3"',
    '(data.to.parts||data.to.tail.parts)&&!["pageferry/3","pageferry/4"].includes(record.format)'],
  ['chosen<0&&(record.format!=="pageferry/3"||data.manual!==true)',
    'chosen<0&&(!["pageferry/3","pageferry/4"].includes(record.format)||data.manual!==true)'],
  insert("    const unprintable=await revisitTargets(origin,changes);",
    '    recheck+=await restoreWindows(record,origin,changes);\n    if(origin!==project)return;\n'),
  insert('  if(r.manual)return r.type==="Text"?"核对便签位置":"核对所选位置";',
    '  if(r.manual&&oldWindow(project.b,r,chosen(r)))return "核对原框内的符号";\n')
];
const base=read("dist/current/PageFerry-Folio.html");
assert.equal(sha(base),lock.reader);
function apply(str,inverse=false){
  for(const pair of inverse?[...edits].reverse():edits){
    const [from,to]=inverse?[pair[1],pair[0]]:pair;
    const i=str.indexOf(from);
    assert(i>0&&i===str.lastIndexOf(from),from.slice(0,75));
    str=str.slice(0,i)+to+str.slice(i+from.length);
  }
  return str;
}
const result=apply(base);
assert.equal(sha(apply(result,true)),lock.reader);
const start=result.indexOf("const DATA = {");
const stop=result.indexOf("  return {a,b,rows,names};",start);
assert(start>0&&stop>start&&!result.includes("window.testing"));
assert.equal(sha(result.slice(start,stop)),lock.alignment);
const target=file("dist/reader/PageFerry-Folio.html"),dir=file("dist/reader");
fs.mkdirSync(dir,{recursive:true});
assert.equal(fs.realpathSync(dir),fileURLToPath(dir));
if(fs.existsSync(target))assert(fs.lstatSync(target).isFile());
if(process.argv.includes("--check"))assert.equal(sha(fs.readFileSync(target)),sha(result));
else fs.writeFileSync(target,result,{encoding:"utf8"});
console.log(JSON.stringify({reader:sha(result),previous:lock.reader,alignment:lock.alignment,logic:sha(lib),samples:fixtures.map(sha)}));
