// Build an offline companion from the recorded runs. Never load screenshots
// or PDFs from a user directory, remote service or untracked experiment.
import fs from "node:fs";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("..",import.meta.url)));
const src=fs.readFileSync("tools/compare-page.html","utf8").replace(/\r\n/g,"\n").trimEnd();
const data=JSON.parse(fs.readFileSync("docs/comparison.data.json","utf8"));
assert.equal(data.app,"0.2.0");
assert.deepEqual(data.manuals.all.batch,{exact:255,held:1});
assert.deepEqual(data.manuals.all.reference,{exact:133,extra:123});
assert.deepEqual(data.ui_routes.map(x=>x.entry.length),[3,1]);
assert.equal(data.editions.removed.batch.absent_unwritten,24);
assert.equal(data.legacy.editions.removed.first_proposal.absent_written,24);
assert.deepEqual(data.legacy.manuals.all.batch,data.manuals.all.batch);
assert.equal(Object.keys(data.input_pair_sha256).length,17);
assert.equal(Object.values(data.shuffle).reduce((s,x)=>s+x.pageferry.unique.exact,0),499);
assert.equal(Object.values(data.shuffle).reduce((s,x)=>s+x.pageferry.width[2].unwritten,0),130);
const names=["home","laptop","mobile","mobile-home","inventory","report"];
const sheets=["original","pageferry","reference"].flatMap(name=>[name+"-0",name+"-1"]);
const images={},docs={};
for(const k of [...sheets,...names,...names.map(k=>"v01-"+k)]){
  const bytes=fs.readFileSync("docs/images/"+k+".png");
  assert.ok(bytes.subarray(1,4).equals(Buffer.from("PNG")));
  images[k]="data:image/png;base64,"+bytes.toString("base64");
}
for(const k of ["old","new","pageferry","maforn"]){
  const bytes=fs.readFileSync("docs/proofs/"+k+".pdf");
  assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
  docs[k]="data:application/pdf;base64,"+bytes.toString("base64");
}
const vars={DATA:data,IMAGES:images,PDFS:docs};
const html=src.replace(/@@(\w+)@@/g,(_,k)=>{
  assert.ok(Object.hasOwn(vars,k));
  return JSON.stringify(vars[k]).replaceAll("<","\\u003c");
});
fs.mkdirSync("dist",{recursive:true});
fs.writeFileSync("dist/PageFerry-review-02.html",html+"\n");
console.log("Review with",Object.keys(images).length,"screens & renders, 4 sample PDFs and 17 input pairs.");
