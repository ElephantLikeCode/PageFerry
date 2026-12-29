import fs from "node:fs";
import assert from "node:assert/strict";
import {read64,run} from "./browser.mjs";
const at=key=>"qa/pen-proof/"+key+".pdf";
await run(async p=>{
  const check=(key,mode)=>p.evaluate(([src,dst,action])=>testing.penTrial(src,dst,action),
    [read64(at("old")),read64(at(key)),mode]);
  assert.deepEqual(await p.evaluate(()=>testing.penReads()),[true,false,false,false,true]);
  const real=await check("new","real");
  assert.equal(real.count,1,JSON.stringify(real));
  assert.ok(real.pdf);fs.writeFileSync(at("restored"),Buffer.from(real.pdf,"base64"));
  const forced=await check("new","first");
  assert.equal(forced.count,1,JSON.stringify(forced));
  assert.equal(forced.proofs,1);assert.ok(forced.pdf);
  const negative="digit width unit not-grid range code origin crop metrics image font move glyph".split(" ");
  for(const name of negative){
    const data=await check(name,"first");
    assert.equal(data.count,0,name);
    assert(!data.pdf);
  }
  for(const name of ["digit","glyph","font","image","move"]){
    const data=await check(name,"real");assert.equal(data.count,0,name+" on actual pixels");
  }
  const mismatch=await check("new","control");
  assert.equal(mismatch.proofs,1);assert.equal(mismatch.count,0);
  console.log("Checked the normal path, forced proof, changed control render and",negative.length,"changes");
});
