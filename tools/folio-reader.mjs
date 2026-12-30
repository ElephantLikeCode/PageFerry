// Build each registered example from the same Desk export. Each step
// verifies its input and can be checked independently before proceeding.
// Run after python tools/build_offline.py and moon build --target js --release.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {reference} from "./folio-reference.mjs";

const root=new URL("../",import.meta.url);
function run(name,...args){
  const file=fileURLToPath(new URL("tools/folio-"+name+".mjs",root));
  const p=spawnSync(process.execPath,[file,...args],
    {cwd:root,stdio:"inherit",windowsHide:true});
  if(p.error)throw p.error;
  assert.equal(p.status,0,name||"base");
}
if(!process.argv.includes("--check")){
  reference();
  for(const name of ["marks","places"]){
    run(name);
    run(name,"--check");
  }
}else{
  run("places","--check");
}
const get=name=>readFileSync(new URL(name,root));
const sha=buf=>createHash("sha256").update(buf).digest("hex");
const path="tests/benchmark/folio-reader-lock.json";
const record=JSON.parse(get(path));
assert.equal(record.format,"pageferry-reader-1");
assert.equal(sha(get("tests/benchmark/folio-slips-lock.json")),record.parent);
for(const [name,h]of Object.entries(record.sources)){
  assert.match(name,/^(?:bridge\/(?:places|overhang|locate|strip)|citation|proofread|web|tools)\/[a-z0-9_-]+\.(?:js|mjs|css|mbt)$/);
  assert.equal(sha(get(name)),h,name);
}
for(const [file,hash]of [
  ["qa/PageFerry-Folio.html",record.baseQA],
  ["qa/PageFerry-Marks.html",record.qa],
  ["dist/PageFerry-Marks.html",record.base],
  ["dist/PageFerry-Folio.html",record.dist]
]){
  const buf=get(file);
  assert.equal(sha(buf),hash,file);
  if(file.startsWith("dist/"))assert(!buf.includes("window.testing"));
  if(file.endsWith("Folio.html")&&file.startsWith("qa/"))continue;
  const s=buf.toString("utf8"),start=s.indexOf("const DATA = {");
  const end=s.indexOf("  return {a,b,rows,names};",start);
  assert(start>0&&end>start);
  assert.equal(sha(s.slice(start,end)),record.alignment,file);
}
console.log("Checked the reader and both offline test fixtures.");
