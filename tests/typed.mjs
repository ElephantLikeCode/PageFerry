import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import {run,read64} from "./browser.mjs";
const f=x=>path.join("qa/typed",x);
const {cases,negative}=JSON.parse(fs.readFileSync(f("index.json")));
const expected={shift:15,still:15,twins:3,variant:12,existing:12};
await run(async p=>{
   const transfer=async (a,b)=>p.evaluate(pair=>testing.align([...pair,true]),[a,b].map(t=>read64(f(t+".pdf"))));
   for(const [name,order]of Object.entries(cases)){
     const {out,pdf}=await transfer("source",name);
     const rows=out.filter(r=>r.status==="same");
     console.log(name,out.map(r=>[r.old,r.type,r.status,r.reason].join("/")).join(" "));
     assert(pdf&&out.length===5);
     assert.equal(rows.length*3,expected[name]);
     for(const r of rows)assert.equal(r.opts[0].page,order.indexOf(r.old-1)+1);
     fs.writeFileSync(f(name+"-out.pdf"),Buffer.from(pdf,"base64"));
   }
   {
     const {out,pdf}=await transfer("mixed","still");
     assert(pdf);
     assert.equal(out.length,2);
     assert.equal(out.filter(t=>t.status==="same").length,1);
     assert.equal(out.filter(t=>t.reason==="text_box_complex"&&t.status==="unsupported").length,1);
     fs.writeFileSync(f("mixed-out.pdf"),Buffer.from(pdf,"base64"));
   }
   {
     const {out,pdf}=await transfer("script","shift");
     console.log("Mixed scripts",out.map(t=>t.reason));
     assert(pdf&&out.length===1&&out[0].status==="same"&&out[0].opts[0].page===3);
     fs.writeFileSync(f("script-out.pdf"),Buffer.from(pdf,"base64"));
   }
   for(const [side,a,b,slots,automatic]of [
     ["new","source","twins",[1,3],3],["new","source","twins",[2,4],3],
     ["old","repeated","still",[0],0],["old","repeated","still",[1],0]]){
     const answer=await p.evaluate(v=>testing.twins(...v),[read64(f(a+".pdf")),read64(f(b+".pdf")),side,slots]);
     assert.equal(answer.edits,slots.length);
     assert.equal(answer.wrote,automatic>0);
     assert.equal(answer.out.filter(t=>t.mode==="same").reduce((n,t)=>n+t.count,0),automatic);
     assert.equal(answer.out.filter(t=>t.reason==="ink_choose").reduce((n,t)=>n+t.count,0),6);
   }
   console.log("Unstable thumbnails, source and destination: zero silent twin choices.");
   for(const k of negative){
     const {out,pdf}=await transfer("veto-"+k,"still");
     assert(!pdf&&out.every(t=>t.status!=="same"),k+JSON.stringify(out.map(t=>[t.status,t.reason])));
   }
   console.log("Typed annotations. All controls refused",negative.length);
});
