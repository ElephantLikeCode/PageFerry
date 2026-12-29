// These fixtures are independent of the public engineering benchmark.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const folder=path.resolve("qa/drafter");
const file=k=>path.join(folder,k+".pdf");
const read=k=>fs.readFileSync(file(k)).toString("base64");
const {ok,veto,extra}=JSON.parse(fs.readFileSync(path.join(folder,"suite.json"),"utf8"));
const problems=[];
await run(async page=>{
  for(const k of ["float-same","float-change"]){
    const {pdf,out}=await page.evaluate(z=>testing.align(z),[read(k),read("normal-grid"),true]);
    const [a]=out.filter(v=>v.type==="Drawing");
    console.log(k,a.status,a.reason,!!pdf);
    if(k==="float-change"){
      assert.notEqual(a.status,"same");assert(!pdf);
    }else{
      assert.equal(a.status,"same");assert.equal(a.reason,"mounted_drawing");assert(pdf);
      fs.writeFileSync(file(k+"-out"),Buffer.from(pdf,"base64"));
    }
  }
  const src=read("workbench");
  for(const k of [...ok,...veto]){
    const {pdf,out}=await page.evaluate(z=>testing.align(z),[src,read(k),true]);
    const rows=out.filter(v=>v.type==="Drawing");
    console.log(k,rows.map(v=>v.reason).join(","));
    try{
      assert.equal(rows.length,3);
      for(const r of rows){
        if(veto.includes(k)&&r.old===2){assert.notEqual(r.status,"same",k);continue}
        assert.equal(r.status,"same",k);
        assert.equal(r.reason,["quarter","half","left"].includes(k)?"view_turn":"mounted_drawing",k);
        assert.equal(r.opts.length,1);
        assert.equal(r.opts[0].page,r.old===1?4+Number(extra.includes(k)):r.old===3?2:3);
      }
      assert(pdf,k);
      fs.writeFileSync(file(k+"-out"),Buffer.from(pdf,"base64"));
    }catch(e){problems.push([k,e.actual,e.expected])}
  }
});
assert.deepEqual(problems,[]);
