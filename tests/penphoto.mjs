import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const folder=path.resolve("qa/penphoto");
const file=k=>path.join(folder,k+".pdf");
const read=k=>fs.readFileSync(file(k)).toString("base64");
const positives=["copy","normal","cover"];
const traps=["remote","note","crop","rotation","stamp","shift","coarse","clone","reverse","both","edit-twin","with-pen","move-stroke"];
await run(async page=>{
  const validate=async (k,t,accept)=>{
    const {pdf,out}=await page.evaluate(z=>testing.align(z),[read(k),read(t),true]);
    const pen=out.filter(v=>v.type==="Ink");
    assert.equal(pen.length,1);
    const offsets=pen[0].opts;
    console.log(k,t,pen[0].status,pen[0].reason,offsets.length,!!pdf);
    if(!accept){
      assert.notEqual(pen[0].status,"same",t);
      assert(!pdf,t);
    }else{
      assert(pdf,t);
      assert.equal(pen[0].status,"same");
      assert.equal(offsets.length,1);
      assert.equal(offsets[0].page,t==="cover"?2:1);
      fs.writeFileSync(file(k+"-"+t+"-out"),Buffer.from(pdf,"base64"));
    }
  };
  for(const src of ["pen","mixed"]){
    for(const t of positives)await validate(src,t,true);
    for(const t of traps)await validate(src,t,false);
  }
  for(const src of ["twin-source","duplicate-source","edge-pen"])await validate(src,"normal",false);
});
