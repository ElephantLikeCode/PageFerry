// Exercise the policy around the MoonBit quote predicate. The predicate
// is tested separately on strings and duplicate documents in citation/.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const src=fs.readFileSync(new URL("../web/folio-targets.js",import.meta.url),"utf8");
const order=vm.runInNewContext(src+"\n;orderForReading",{
  wrapSource:(_a,r)=>!r.unsupported,
  wrapPage:(book,page)=>book.pages[page],
  uncertainAt:p=>p.uncertain,
  surplusDash:(_p,t,start,end)=>t.start===start&&t.end===end+1&&t.dash,
  citation:{reviewQuote:(_p,_s,_e,q)=>q.match}
});
function book(){
  return {pages:[0,1,2].map(n=>({
    text:"A".repeat(400),offsets:[],rotation:0,dynamic:false,match:n===1
  })),inkStamps:new Set(),async grid(i){return this.pages[i]},
  core:{reversible:p=>!p.broken}};
}
function example(){
  const from={page:0,start:108,end:116};
  const first={evidence:"revision",context_score:77,to:{...from,page:2}};
  const next={evidence:"quote",context_score:92,exact:true,to:{...from,page:1}};
  const row={from,status:"review",chosen:0,reason:"reused",risks:["revision"],
    action:"",batch:false,byRule:false,manual:false,choices:[first,next]};
  return {a:book(),b:book(),row,first,next};
}
for (const choice of [-1,0]){
  const {a,b,row,first,next}=example();
  row.chosen=choice;
  await order(a,[row],b);
  assert.equal(row.choices[0],next);
  assert.equal(row.choices[1],first);
  assert.equal(next.readingChoice,"flanks");
  assert.equal(row.action,"");
  assert.equal(row.chosen,choice);
  assert.equal(row.batch,false);
  assert.equal(row.byRule,false);
  assert.equal(row.status,"review");
  assert.deepEqual(row.risks,["revision"]);
}
for (const field of ["batch","byRule","invalidTargets","changedHeading","folioWitness","manual",
  "sameQuadKey","transformedQuad","unsupported"]){
  const {a,b,row}=example();
  row[field]=true;
  const prior=structuredClone(row);
  await order(a,[row],b);
  assert.deepEqual(row,prior,field);
}
for (const prevent of [
  ({row})=>row.chosen=1,({row})=>row.action="skip",({row})=>row.action="keep",
  ({row})=>row.status="same",({row})=>row.risks.push("scope_change"),
  ({row})=>row.reason="surrounding",({row})=>row.reason="slot",
  ({first,next})=>first.to={...next.to,end:117},
  ({row,next})=>row.choices.push(structuredClone(next)),
  ({b})=>b.pages[1].dynamic=true,({b})=>b.pages[1].rotation=90,
  ({a})=>a.pages[0].uncertain=true,({b})=>b.pages[1].uncertain=true,
  ({a})=>a.pages[0].broken=true,({b})=>b.pages[1].broken=true,
  ({b})=>b.pages[1].match=false,({b})=>b.inkStamps.add(1),
  ({next})=>next.context_score=88,({next})=>next.exact=false,
  ({first})=>first.to.tail={},({next})=>next.to.pin=true
]){
  const state=example();prevent(state);
  const {a,b,row}=state,prior=structuredClone(row);
  await order(a,[row],b);
  assert.deepEqual(row,prior,String(prevent));
}
for (const dash of [false,true]){
  const {a,b,row,first,next}=example();
  row.reason="slot";
  first.evidence="anchors";
  first.to={...next.to,dash,end:next.to.end+1};
  await order(a,[row],b);
  assert.equal(row.choices[0],dash?next:first);
  assert.equal(row.choices[1],dash?first:next);
  assert.equal(next.readingChoice,dash?"edge":undefined);
  assert.equal(row.action,"");
}
const {a,b,row}=example();
const before=structuredClone(row);
await assert.rejects(order(a,[row],b,AbortSignal.abort()),{name:"AbortError"});
assert.deepEqual(row,before);
console.log("Review order keeps all alternatives and does not grant approval.");
