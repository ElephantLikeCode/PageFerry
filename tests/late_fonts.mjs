// Thumbnail retries are permitted only after a typeset page is uniquely
// owned and physically confirmed again. Simulate delayed font activation.
import assert from "node:assert/strict";
import fs from "node:fs";
const src=fs.readFileSync("web/surface.js","utf8");
const body=src.slice(src.indexOf("function settledSheet"),src.indexOf("async function surfacePlans"));
const same=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
const own=(_,a,b)=>a.map(t=>a.filter(v=>v===t).length===1&&b.filter(v=>v===t).length===1?b.indexOf(t):-2);
const test=async mutation=>{
 const row={text:"abcdefghijklmn".repeat(12),raw:"actual",view:[0,0,400,500],unit:1,rotation:0,lines:[0,50]};
 const book=()=>({inkStamps:new Set(),pages:[{...row}],existing:[],grid:async()=>[1,3,5,7]});
 const a=book(),b=book(),left=["full/left"],right=["full/right"],initial=[-1];
 const changes={
   text:()=>b.pages[0].text+="s",repeated:()=>b.pages.push({...row}),
   oldTwin:()=>a.pages.push({...row}),newInk:()=>b.existing.push({page:0}),
   image:()=>b.pages[0].dynamic=true,angle:()=>b.pages[0].rotation=90,
   raw:()=>a.pages[0].raw+="x",shift:()=>b.grid=async()=>[1,3,5,7.01],
   taken:()=>initial.push(0),duplicate:()=>initial[0]=-2,
   oldStamp:()=>a.inkStamps.add(0),newStamp:()=>b.inkStamps.add(0),
   twinOnRepaint:()=>right.push("full/current"),blank:()=>left[0]="sparse/left",
   unit:()=>a.pages[0].unit=2,box:()=>a.pages[0].view=[0,0,400,700],
 };
 if(typeof mutation==="string")changes[mutation]?.();
 const calls=[];
 const fingerprint=async(book,i,n,stamps)=>{
  calls.push(n);assert(!stamps&&i===0);
  if(calls.length===mutation)return "mismatch";
  return "current";
 };
 const verify=new Function("identicalArray","pairPages","fingerprintPrint",body+"\nreturn settledSheet")(same,own,fingerprint);
 const fn=verify(a,b,left,right,initial);
 const value=await fn(0);
 assert.equal(value,mutation? -1:0,String(mutation));
 assert.equal(await fn(0),value);
 if(!mutation)assert.deepEqual(calls,[174,174,517,517,1211,1211,174,174]);
};
await test(null);
for(const k of "text repeated oldTwin newInk image angle raw shift taken duplicate oldStamp newStamp twinOnRepaint blank unit box".split(" "))await test(k);
for(let i=1;i<=8;i++)await test(i);
console.log("One delayed sheet recovered. Twenty-four independent vetoes passed.");
