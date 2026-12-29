// Verify default decisions, then let MuPDF examine the actual output.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const folder=path.resolve("qa/mount");
const file=k=>path.join(folder,k+".pdf");
const read=k=>fs.readFileSync(file(k)).toString("base64");
const positives=["shrink","shift","grow","direct","new-paper"];
const negatives=["digit","pixel","twin","same-twin","nonuniform","crop","cut","edge","tiny","rotation",
  "margin","stamp","pen","clip","occlude","changed-font","annotation","dynamic"];
await run(async page=>{
  const source=read("book");
  for(const k of [...positives,...negatives]){
    const {pdf,out}=await page.evaluate(z=>testing.align(z),[source,read(k),true]);
    const pen=out.filter(v=>v.type==="Ink");
    console.log(k,pen.map(v=>v.reason).join(","));
    assert.equal(pen.length,3);
    for(const r of pen){
      if(negatives.includes(k)&&r.old===2){assert.notEqual(r.status,"same",k);continue}
      assert.equal(r.status,"same",k);
      assert.equal(r.reason,"mounted_ink",k);
      assert.equal(r.opts.length,1);
      assert.equal(r.opts[0].page,r.old===3?2:(r.old===2?3:4+Number(k==="twin"||k==="same-twin")));
    }
    assert(pdf,k);
    fs.writeFileSync(file(k+"-out"),Buffer.from(pdf,"base64"));
  }
});
