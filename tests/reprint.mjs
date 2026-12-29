import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const base=path.resolve("qa/reprint");
const file=k=>path.join(base,k+".pdf");
const read=k=>fs.readFileSync(file(k)).toString("base64");
await run(async page=>{
  const exercise=async (source,k)=>{
    const {out,pdf}=await page.evaluate(pair=>testing.align(pair),[read(source),read(k),true]);
    const n=out.filter(item=>item.status==="same");
    console.log(k,n.length,!!pdf,Array.from(new Set(out.map(x=>x.reason))).join("/"));
    return {out,n,pdf};
  };
  let failures=0;
  for(const dpi of [78,93,103,122,136]){
    const key="pool"+dpi;
    const {out,n,pdf}=await exercise("../tide/book",key);
    if(n.length!==9||out.length!==9||!pdf)failures++;
    if(pdf)fs.writeFileSync(file(key+"-out"),Buffer.from(pdf,"base64"));
  }
  for(const k of ["spot","mark","extra","edge","line","stamp","crop","rotate","shift","twice","reverse","copies","tiny","edit-twin"]){
    const {n,pdf}=await exercise("single",k);
    assert.equal(n.length,0,k);
    assert(!pdf,k);
  }
  assert.equal(failures,0);
});
