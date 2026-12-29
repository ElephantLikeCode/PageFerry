import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const read=p=>fs.readFileSync(p,"utf8");
const dev=process.argv.includes("--preview");
const x=dev?JSON.parse(read("local/round05/workload.json")):JSON.parse(read("docs/review05.json")).trials.fields.workload;
assert.equal(Object.keys(x).length,dev?6:9);
let sum=0;
for(const [name,q]of Object.entries(x)){
 assert.equal(q.n,Object.values(q.papers).reduce((a,b)=>a+b,0));
 for(const mode of Object.keys(q.events)){
  const key=q.events[mode]=q.events[mode].join('');
  const a=q.methods[mode];
  assert.equal(key.length,q.n);
  assert(/^[A-H]+$/.test(key)&&!a.different,name+" input");
  const count=t=>[...key].filter(m=>t.includes(m)).length;
  for(const [t,k] of Object.entries({A:"hit",B:"off",C:"suggested",D:"remaining",E:"outside",G:"unknown",BD:"fixed",CDFH:"held",ABEG:"auto",AC:"allExact"})){
   assert.equal(a[k],count(t),name+"/"+mode+"/"+k);
  }
  assert.equal(count("ABCD"),q.kinds.score);
 }
 assert.equal(Object.keys(q.papers).length>1,true);
 assert.deepEqual([...q.events.desk].map(c=>"ABCD".includes(c)),[...q.events.gamma].map(c=>"ABCD".includes(c)));
 sum+=q.n;
}
assert.equal(sum,dev?5317:9809);
const string=JSON.stringify(x).replaceAll("<","\\u003c");
let content=read("tools/workload.html").replace("@STYLE@",()=>read("tools/workload.css")).replace("@DATA@",()=>string).replace("@LOGIC@",()=>read("tools/workload.js"));
assert(!/@(STYLE|DATA|LOGIC)@|<script src=/i.test(content));
if(dev)content=content.replace("公开对照","内部校样");
const out=(dev?"qa/results/":"dist/")+"PageFerry-Workload.html";
fs.mkdirSync(dev?"qa/results":"dist",{recursive:true});
fs.writeFileSync(out,content);
console.log(out,sum,Buffer.byteLength(content),createHash("sha256").update(content).digest("hex"));
