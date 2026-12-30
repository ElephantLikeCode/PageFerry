// Optional presentation step after tools/folio.mjs. Only insert a
// fictional example, its launcher and one line of Chinese help. Check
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
  dist:"6d0993469299ef0645c21c83ff9348e8cae77dcd23c6aa80913c591ab087667f",
  alignment:"6b60ad17fbb5fbd24e98ad30b0cfbfb212baa03f8874d2ad9e420c2b74263cb1"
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
function patch(s,strip) {
  for(const [token,extra]of inserts){
    const [from,to]=strip?[extra+token,token]:[token,extra+token];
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
