// Inject a deliberately damaged PDF readback. The real reader and the
// real sample PDFs are exercised separately by folio-paper.mjs and proof.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import * as citation from "../_build/js/release/build/bridge/folio/folio.js";

const source=fs.readFileSync(new URL("../web/folio-export.js",import.meta.url),"utf8");
const verify=new Function("engine","citation","readText","skipTypes","zReadBack","editorialReadback",
  source+"\nreturn verifyCopy;");
const src=[
  {name:"parent1",p:0,kind:"Highlight",body:"第一行\r\n第二行",quads:[20,80,50,80,20,70,50,70]},
  {name:"reply2",p:0,kind:"Text",body:"回复",parent:"8R"},
  {name:"ink3",p:1,kind:"Ink",body:"圈出",strokes:[[1.02,2.31,3.04,4.52],[2,2,8,6]]},
  {name:"shape4",p:1,kind:"Line",body:"线段",geometry:[1,2,3,4]},
  {name:"text5",p:1,kind:"FreeText",body:"附注"},
  {name:"paper6",p:1,kind:"Caret",body:"校记",paper:{}},
  {name:"paint7",p:1,kind:"Text",body:"印章",paint:true},
].map(item=>({...item,author:"A",readerFlags:4}));
function observed(s){
  return {pfName:s.name,subtype:s.kind,pfFlagBits:s.readerFlags,hasAppearance:true,zOK:true,paperOK:true,
    pfQuad:s.quads?.slice(),pfGeometry:s.geometry?.slice(),inkLists:s.strokes?.map(v=>Float32Array.from(v)),
    titleObj:{str:"A"},contentsObj:{str:s.body.replaceAll("\r\n","\n")},inReplyTo:s.parent,annotationFlags:s.paint?708:4};
}
async function replay(change=()=>{}){
  const seen=src.map(observed);
  const old={subtype:"Text",pfName:"earlier"};
  const pages=[[seen[1],old,seen[0]],seen.slice(2).reverse()];
  const doc={numPages:2,getPage:async n=>({getAnnotations:async()=>pages[n-1],cleanup:()=>{closed++}})};
  let destroyed=false,closed=0;
  const engine=async()=>({load:()=>({promise:Promise.resolve(doc),destroy:async()=>{destroyed=true}})});
  const fn=verify(engine,citation,o=>o.str,new Set(["Popup"]),(_,n)=>n.zOK,(_,n)=>n.paperOK);
  change(seen,pages,doc);
  try{
    await fn(new Uint8Array(0),{count:2,existing:[{page:0}]},src);
    assert.equal(closed,2);
  }finally{assert.equal(destroyed,true)}
}
await replay();
await replay((s,p)=>p[1].push({subtype:"Popup"},{subtype:"Text"}));
const faults=[
  (s,p,d)=>d.numPages--,
  (s,p)=>p[0].splice(1,1),
  (s,p)=>p[0].push(s[0]),
  (s,p)=>p[1].push(s[0]),
  s=>s[0].pfName="missing",
  s=>s[0].pfQuad[0]+=.5,
  s=>s[0].titleObj.str="B",
  s=>s[0].contentsObj.str="第一行",
  s=>s[0].pfFlagBits=0,
  s=>s[0].zOK=false,
  s=>s[0].pfConditional=true,
  s=>s[1].inReplyTo="9R",
  s=>s[2].inkLists[0][1]=NaN,
  s=>s[2].inkLists.reverse(),
  s=>s[2].hasAppearance=false,
  s=>s[3].pfGeometry.pop(),
  s=>s[4].hasAppearance=false,
  s=>s[5].paperOK=false,
  s=>s[6].annotationFlags=4,
  s=>s[6].hasAppearance=false
];
for(const fault of faults)await assert.rejects(replay(fault),/副本页数|有批注未能|批注回读/);
console.log("Folio export: two complete readbacks and",faults.length,"detected faults");
