import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const prefix="qa/revisions/",pdf=k=>read64(prefix+k+".pdf");
const keys=JSON.parse(fs.readFileSync(prefix+"jobs.json","utf8"));
await run(async page=>{
  const a=pdf("original");
  for(const k of keys){
    const result=await page.evaluate(z=>testing.align(z),[a,pdf(k),true]);
    const n=result.out.filter(x=>x.status==="same").length;
    const counts={};
    for(const x of result.out)counts[x.reason]=(counts[x.reason]||0)+1;
    console.log(k,n,counts);
    assert.equal(result.out.length,6,k);
    const good=k==="later"||k==="leap"||k==="earlier";
    assert.equal(n,good?6:0,k);
    assert.equal(Boolean(result.pdf),good,k);
    if(n)assert.equal(counts.preprint_date,n,k);
    if(result.pdf)fs.writeFileSync(prefix+k+"-out.pdf",Buffer.from(result.pdf,"base64"));
  }
});
