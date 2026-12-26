// Identical wording and even a copied heading may be on a different page.
// No customer keys, row numbers or labels are fed to the engine. Every
// example supplies a positive, a change, and a deletion control.
import assert from "node:assert/strict";
import {prepare,resolve} from "../_build/js/release/build/bridge/bridge.js";
import {readFileSync} from "node:fs";
const examples=JSON.parse(readFileSync(new URL("../examples/desk.json",import.meta.url)));
const fold=s=>s.normalize("NFKC").toLowerCase().replace(/\s/g,"");
function page(rows) {
 let text="",lines=[];
 for(const row of rows) {if(!row)continue;lines.push(text.length);text+=fold(row)}
 return {text,lines};
}
const open=rows=>prepare(JSON.stringify({pages:rows}));
const scores={};
for(const mode of ["unchanged","rename","clone","deleted","unanchored","duplicate"]) {
 const old=[],next=[],targets=[];
 for(const [i,[topic,q,z]] of examples.entries()){
   const left="The desk handling "+topic+" is inside the west foyer by the cafeteria.";
   const right="To appeal a decision about "+topic+", use the notice form in your folder.";
   const label="Walk-in customers";
   const tail="Check the printed terms at the front desk.";
   const p=page(["Visitor information",left,label,q,tail,right]);
   old.push(p);
   const original={page:i,start:p.text.indexOf(fold(q)),end:p.text.indexOf(fold(q))+fold(q).length};
   const revised=mode==="unchanged"?q:z;
   const revisedPage=page(["General notices",left,"At a serviced counter",
       mode==="deleted"?null:revised,"Visit the help centre for further details.",right]);
   const exactPage=page(["Self-service instructions","You may also apply through our website.",
     mode==="rename"||mode==="unchanged"?"Online visitors":label,q,tail,
     "We can send a copy to the registered address."]);
   const current=mode==="unchanged"?p:revisedPage;
   const pair=mode==="unanchored"?[page(["Self service",q,tail]),page(["Other arrangements",q,tail])]:
       mode==="duplicate"?[p,p]:[current,exactPage];
   const inserted=(i*7+3)%2;
   const answer=next.length+inserted;
   if(inserted)pair.reverse();
   next.push(...pair);
   targets.push({original,answer,revised,expect:["unchanged","rename","clone"].includes(mode)});
 }
 const a=open(old),b=open(next);
 const stats={count:0,goal:0,top:0,listed:0,batch:0,unsafe:0};
 for(const {original:s,answer,revised,expect} of targets){
   const r=JSON.parse(resolve(a,b,s.page,s.start,s.end));
   const j=r.choices.findIndex(({to})=>to.page===answer&&next[to.page].text.slice(to.start,to.end)===fold(revised));
   stats.count++;
   if(expect){stats.goal++;stats.top+=j===0;stats.listed+=j>=0}
   const auto=r.status==="same";
   stats.batch+=auto;
   stats.unsafe+=auto&&(j!==0||mode!=="unchanged");
   if(process.argv.includes("--explain"))console.log(mode,s.page,j,r.status,r.reason,r.choices.map(c=>c.evidence));
 }
 scores[mode]=stats;
}
console.table(scores);
if(process.argv.includes("--assert")){
 for(const [name,g] of Object.entries(scores)) {
   assert.equal(g.unsafe,0,name+" unsafe");
   assert.equal(g.top,g.goal,name+" first choice");
   if(name==="unchanged")assert.equal(g.batch,g.count,name+" coverage");
 }
}
