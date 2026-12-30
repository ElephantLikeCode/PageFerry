// A reversible UI-only layer over a frozen matcher and PDF writer.
// Import the checked, local module as a closed function. No runtime
// downloads, dynamic evaluation or global variables added to the app.
import fs from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {fieldNotes} from "./folio-field-notes.mjs";

const file=name=>new URL("../"+name,import.meta.url);
const raw=name=>fs.readFileSync(file(name));
const read=name=>raw(name).toString("utf8").replace(/\r\n/g,"\n").trimEnd();
const sha=v=>createHash("sha256").update(v).digest("hex");
const source=raw("tests/benchmark/folio-column-lock.json");
assert.equal(sha(source),"0c217eb8d9bf0563b1b658a67d88f4c8b50ea46b300796e6706fd9572961d72f");
const lock=JSON.parse(source);
const dest=file("dist/PageFerry-Folio.html");
assert.equal(fs.realpathSync(dest),fileURLToPath(dest));
assert.equal(sha(raw("qa/PageFerry-Folio.html")),lock.qa);
const app=fs.readFileSync(dest,"utf8");
function verify(s){
  const i=s.indexOf("const DATA = {"),j=s.indexOf("  return {a,b,rows,names};",i);
  assert(i>0&&j>i&&!s.includes("window.testing"));
  assert.equal(sha(s.slice(i,j)),lock.alignment);
}
verify(app);
const logic=read("_build/js/release/build/bridge/proofread/proofread.js");
const exports=logic.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+compareCut\s*;?\s*};?$/);
assert(exports);
const body=logic.slice(0,exports.index);
assert(!/^(?:import|export)\b/m.test(body));
const engine="const slipEngine=(()=>{\n"+body+"\nreturn "+exports[1]+";\n})();";
const paper=await Promise.all([false,true].map(fieldNotes));
const data=JSON.stringify(paper.map(s=>s.toString("base64")));
const openExample=[
  "async function openCutExample(){",
  '  if(location.hash!=="#slips"||readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
  '  $("demo").disabled=true;',
  '  try{',
  '    const [a,b]='+data+'.map((v,i)=>new File([from64(v)],i?"港口藏品 · 修订版.pdf":"港口藏品 · 初稿.pdf",{type:"application/pdf"}));',
  '    await begin(a,b,true);',
  '    if(project?.isDemo&&project.rows.length===3)openCutDesk();',
  '  }catch(e){formError(reportError(e))}finally{$("demo").disabled=false}',
  '}',
  'if(location.hash==="#slips")window.addEventListener("load",openCutExample,{once:true});',
  'window.addEventListener("hashchange",openCutExample);',
  'document.getElementById("slipsDemo").addEventListener("click",()=>{if(files.A||files.B||project||abort||readingOnly){toast("已选文件，请先完成当前操作。");return}if(location.hash==="#slips")openCutExample();else location.hash="slips"});'
].join("\n");
const ui=[engine,read("web/folio-slips.js"),openExample].join("\n");
const css=read("web/folio-slips.css");
assert(!/<\/script/i.test(ui)&&!/<\/style/i.test(css));
const pairs=[
 ['<button type="button" id="pageExample"', '<button type="button" id="slipsDemo" class="textLink">试断词校对</button>\n  <button type="button" id="pageExample"'],
 ["</style></head>",css+"\n</style></head>"],
 ["function openOverview() {",ui+"\nfunction openOverview() {"],
 ['<div id="indexRows"></div><div id="indexTurn"></div>',
  '<div id="slipLaunch" hidden></div><div id="indexRows"></div><div id="indexTurn"></div>'],
 ['    numericVariants($("indexRows"));','    showCutDesk(catalog,current);\n    numericVariants($("indexRows"));']
];
function transform(value,strip=false){
  for(const pair of pairs){
    const [x,y]=strip?[pair[1],pair[0]]:pair;
    const k=value.indexOf(x);
    assert(k>0&&value.lastIndexOf(x)===k,pair[0]);
    value=value.slice(0,k)+y+value.slice(k+x.length);
  }
  return value;
}
const before=sha(app)===lock.dist?app:transform(app,true);
assert.equal(sha(before),lock.dist);
const updated=transform(before);
assert.equal(sha(transform(updated,true)),lock.dist);
verify(updated);
if(process.argv.includes("--check")){
  assert.equal(sha(app),sha(updated));
}else if(sha(app)!==sha(updated))fs.writeFileSync(dest,updated);
console.log(JSON.stringify({source:lock.dist,output:sha(updated),logic:sha(logic),papers:paper.map(sha)}));
