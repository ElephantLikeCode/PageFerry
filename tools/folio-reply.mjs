// Optional presentation step after tools/folio.mjs. Only insert a
// fictional example, its launcher and links to the lab results. Check
// that every byte of the frozen matcher stays in place.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {correspondence} from "./folio-correspondence.mjs";

const root=new URL("../",import.meta.url);
const file=path=>new URL(path,root);
const sha=v=>createHash("sha256").update(v).digest("hex");
const base=file("tests/benchmark/folio-press-lock.json");
assert.equal(sha(fs.readFileSync(base)),"2e46afa1faf0adbb9333cd1ff8f98f80e56349d5523823fcb2f9e485739abba4");
const previous=JSON.parse(fs.readFileSync(base,"utf8"));
const current={
  dist:"b96f130bb40e6f7e356fa631021ffeaf2354f2edc6925bc4dd996a922d8b4bdc",
  alignment:"831e461ec43a722490aeff521e29791e6bcad6dc8f09f22abb581772b5e59ba7"
};
const reader=file("dist/PageFerry-Folio.html");
const source=fs.readFileSync(reader,"utf8");
assert.equal(fs.realpathSync(reader),fileURLToPath(reader));
const original=sha(source);
const registered=original===previous.dist||original==="d2e5b6d189445671088ebd3804a6266dc829477fbd27aca702a31167bf47d332"?previous:current;
function verify(text) {
  const i=text.indexOf("const DATA = {"),j=text.indexOf("  return {a,b,rows,names};",i);
  assert(i>0&&j>i&&!text.includes("window.testing"));
  assert.equal(sha(text.slice(i,j)),registered.alignment);
}
verify(source);
const inputs=await Promise.all([false,true].map(correspondence));
const encoded=inputs.map(x=>x.toString("base64"));
const button='<button id="replyDemo" title="原审稿意见也出现在作者回复中"><span>找原话</span></button>';
const logic=[
  'async function openCorrespondence(){',
  '  if(readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
  '  $("demo").disabled=$("replyDemo").disabled=true;',
  '  try{',
  '    const [a,b]='+JSON.stringify(encoded)+'.map((value,i)=>new File([from64(value)],i?"北码头 · 审稿往来.pdf":"北码头 · 初审意见.pdf",{type:"application/pdf"}));',
  '    await begin(a,b,true);',
  '  }catch(error){formError(reportError(error))}',
  '  finally{$("demo").disabled=$("replyDemo").disabled=false}',
  '}',
  'listen("replyDemo",openCorrespondence);',
  'if(location.hash==="#reply")window.addEventListener("load",openCorrespondence,{once:true});',
  'window.addEventListener("hashchange",()=>{if(location.hash==="#reply")openCorrespondence()});'
].join("\n");
const inserts=[
  ['"新版有两处引文相同，请核对前后文。":','project?.isDemo&&r.body?"原批注「"+r.body+"」":'],
  ['<button id="demo" title="潮汐岛观察手册">',button+"\n      "],
  ['  hide("paperDemo",readingOnly||!!a||!!b);','  hide("replyDemo",readingOnly||!!a||!!b);\n'],
  ['listen("paperDemo",async()=>{',logic+"\n"]
];
// These links only work with the registered, locally generated papers.
// Respect an existing selection. Never replace the user's files on hashchange.
const shortcuts=[
  'listen("pageExample",openPageExample);',
  'let breakPreview=false;',
  'function tryBreak(){',
  '  if(location.hash!=="#break"||readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
  '  breakPreview=true;',
  '  $("paperDemo").click();',
  '}',
  'if(location.hash==="#break")window.addEventListener("load",tryBreak,{once:true});',
  'window.addEventListener("hashchange",tryBreak);'
].join("\n");
const links=registered===current?[
  ['<span>引文校勘实验版　·　导出副本后请核对原页。</span>',
   '<span>导出副本后请核对原页。　<a id="studyIndex" href="evidence.html" target="_blank" rel="noopener noreferrer">论文实测 ↗</a></span>'],
  ['<button id="moreInfo"', '<button type="button" id="pageExample" class="textLink">试同页核对</button>\n  <button id="moreInfo"'],
  ['  hide("batchDemo",readingOnly||!!a||!!b);','  hide("pageExample",readingOnly||!!a||!!b);\n  hide("batchDemo",readingOnly||!!a||!!b);'],
  ['listen("batchDemo",async()=>{',shortcuts+'\nlisten("batchDemo",async()=>{'],
  ['carryReady();navigate(2)}','carryReady();if(breakPreview){resetSearch();mode="all";setView("text");navigate(1)}else navigate(2)}'],
  ['finally{$("demo").disabled=$("paperDemo").disabled=false}', 'finally{breakPreview=false;$("demo").disabled=$("paperDemo").disabled=false}'],
  ['<footer class="homefoot">','<footer class="homefoot" id="studyFoot">'],
  ['.homefoot nav{gap:26px}', '.homefoot nav{gap:26px}#studyIndex{color:var(--teal,#075f57);text-decoration:underline;text-underline-offset:.25em}@media(max-width:520px){#studyFoot>span{display:flex;justify-content:space-between;align-items:center;min-height:38px}#studyFoot nav{gap:8px;flex-wrap:wrap}}']
]:[];
function patch(s,strip) {
  for(const [token,target]of [...inserts.map(([key,extra])=>[key,extra+key]),...links]){
    const [from,to]=strip?[target,token]:[token,target];
    const start=s.indexOf(from);
    assert(start>0&&start===s.lastIndexOf(from),token);
    s=s.slice(0,start)+to+s.slice(start+from.length);
  }
  return s;
}
const body=original===registered.dist?source:patch(source,true);
assert.equal(sha(body),registered.dist);
const complete=patch(body,false);
verify(complete);
assert.equal(sha(patch(complete,true)),registered.dist);
if(original!==registered.dist)assert.equal(original,sha(complete));
const record={base:registered.dist,dist:sha(complete),alignment:registered.alignment,papers:inputs.map(sha)};
if(process.argv.includes("--check")){
  assert.equal(original,record.dist);
}else if(original!==record.dist){
  fs.writeFileSync(reader,complete);
}
console.log(JSON.stringify(record));
