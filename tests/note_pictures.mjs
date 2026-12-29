import fs from "node:fs";
import assert from "node:assert/strict";
import {run,read64} from "./browser.mjs";
const f=k=>"qa/note-pictures/"+k;
await run(async p=>{
  const apply=(from,to)=>p.evaluate(pair=>testing.align([...pair,true]),[from,to].map(name=>read64(f(name+".pdf"))));
  for(const key of ["clean","after","part"]){
    const {out,pdf}=await apply(key==="part"?"part":"good",key==="part"?"clean":key);
    const yes=out.filter(r=>r.status==="same");
    assert.equal(yes.length,1,JSON.stringify(out.map(r=>[r.status,r.reason])));
    assert.equal(yes[0].opts[0].page,key==="after"?3:1);
    assert.equal(out.length,key==="part"?2:1);
    assert.ok(pdf);
    fs.writeFileSync(f(key+"-out.pdf"),Buffer.from(pdf,"base64"));
  }
  for(const k of ["twin","changed"]){
    const {out,pdf}=await apply("good",k);
    assert(!pdf&&out.every(row=>row.status!=="same"),k);
  }
  const control=JSON.parse(fs.readFileSync(f("cases.json")));
  for(const name of control){
    const {out,pdf}=await apply(name,"clean");
    assert(!pdf&&out.every(row=>row.status!=="same"),name);
  }
  console.log("Rejected repeated and changed sheets and",control.length,"altered annotations");
});
