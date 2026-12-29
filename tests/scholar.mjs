import fs from "node:fs";
import {createRequire} from "node:module";
import {run} from "./browser.mjs";
import assert from "node:assert/strict";
const {PDFDocument,PDFHexString:Hex,StandardFonts,degrees}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const fn=fs.readFileSync("web/scholar.js","utf8");
const {samePointers}=new Function(fn+"\nreturn {samePointers};")();
assert(samePointers("Footnote [1, 3]","Footnote [2, 4]",[1,2,3]));
for(const [l,r]of [
  ["[1,3]","[2,5]"],["12 [1]","13 [2]"],["one [1]","two [2]"],["[1]","[2, 3]"],
  ["[1-3]","[2-4]"],["[1.3]","[2.4]"],["[1,3]","[4,2]"],["[01]","[02]"],
  ["[1] [5]","[2] [5]"],["[1] [3]","[2] [3]"],["[4]","[1]"],["[1]","[1]"]
])assert(!samePointers(l,r,[1,2,3]));
const references=[
 "Harbor A. Long-term tidal level and variation across continental coasts. Tide Records (1976).",
 "Moor B. Optical surveys of the migrating oyster beds in tidal rivers. Marine Gazette (1981).",
 "Coast C. A theory of shoreline dynamics in the intertidal zone. Bay Journal (1993).",
 "Beacon D. Short term changes in the location of drifting sand spits. Estuaries (1988).",
 "Brine E. The influence of salinity on dune tilt. Archives of Water (2004).",
 "Seaside F. Observing inlets under the influence of wind. Marine Studies (2009)."
];
const extra="Bird G. Counting the seasonal population of coastal plovers. Field Notes (2015).";
const note="depth of the inlet";
async function paper(old,mode){
 const doc=await PDFDocument.create();
 const font=await doc.embedFont(StandardFonts.Helvetica);
 const updated=!old;
 const journal=mode.startsWith("journal");
 const v=updated&&mode==="id"?"0000.00002":"0000.00001";
 const stamp="arXiv:"+v+"v"+(old?"1":"2")+" [test.Demo] 19 Feb 2020";
 const refs=references.slice();
 if(updated){
   refs.unshift(extra);
   if(mode==="alterRef")refs[2]=refs[2].replace("1981","1982");
   if(mode==="repeated")refs[4]=refs[2];
   if(mode==="cross")refs.splice(1,0,refs.splice(4,1)[0]);
   if(mode==="cross")refs.splice(2,1,extra);
   if(mode==="break")refs[1]=refs[3]="Entries too short";
 }
 for(let i=0;i<4;i++){
   const page=doc.addPage([640,820]);
   const line=(s,h)=>page.drawText(s,{font,x:72,y:h,size:10});
   if(i===0){
     page.drawText(stamp,{font,x:28,y:210,size:16,rotate:degrees(mode==="flat"?0:90)});
   }
   const name=updated&&mode==="journalAuthor"?"New Author":"Rowan Key";
   const date=updated?"2022":"2019";
   const label=name+" / Coastal Research Review "+(updated&&mode==="journalVol"?"13":"12")+" ("+date+") 1-4";
   if(journal&&(mode!=="journalBare"||i===1))line(label,752);
   if(i===0){
     line("Fieldwork on the changes in the estuary",654);
     line("Older gauges were calibrated by an independent field team.",628);
     line("This short booklet gives an account of the measurements taken at the river bank.",604);
   }
   if(i===1){
     const p=old?2:mode==="wrongRef"?4:3;
     const h=updated&&mode==="unit"?"5.0":"0.5";
     if(!journal)line("We report results recorded at "+h+" feet in the study by Moor ["+p+"].",752);
     line("Initial pressure readings are relative to the reference mark below the bridge.",722);
     line("A second team checked the distance and recorded the change for the next survey.",699);
     line((updated&&["journalRole","role"].includes(mode)?"South":"North")+" coastal area",661);
     line("At the entrance to the fishing port, a second gauge monitors current speed and water levels.",641);
     line("At low tide a reserve marker comes into view alongside the river bank.",619);
     line("The morning reading was compared to the monthly mean for this mooring.",597);
     const key=note+" in meters as measured by the staff at the small north quay.";
     line(key,574);
     line("Continue to the bridge and record the number attached to the eastern pier.",552);
     line("The channel boundary can move considerably between summer and winter.",531);
     if(old){
       const x=72,end=x+font.widthOfTextAtSize(note,10);
       page.node.addAnnot(doc.context.register(doc.context.obj({
         Type:"Annot",Subtype:"Highlight",Contents:Hex.fromText("Original"),T:Hex.fromText("Reader"),
         Rect:[x,572,end,583],QuadPoints:[x,583,end,583,x,572,end,572],C:[1,.8,.1],F:4,P:page.ref})));
     }
   }
   if(i===2)line("Regional index of observers and tides.",554);
   if(i===3){
     line(updated&&mode==="noList"?"Closing remarks":"References",710);
     for(const [j,t]of refs.entries())line("["+(j+1)+"] "+t,660-40*j);
   }
 }
 return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
 const summary=[];
 for(const name of ["cite","journal","alterRef","unit","repeated","wrongRef","cross","break","id","flat","noList","journalVol","journalBare","journalAuthor","journalRole","role"]){
   const [a,b]=await Promise.all([paper(true,name),paper(false,name)]);
   const res=await page.evaluate(inputs=>testing.align(inputs),[a,b,true,false]);
   const row=res.out[0];
   summary.push([name,row?.reason,!!res.pdf,row?.opts[0]?.quote===note]);
   if(res.pdf){
     const checks=await page.evaluate(s=>testing.inspect(s,1),res.pdf);
     const [mark]=checks.a;
     assert.equal(mark?.contentsObj?.str,"Original");
     assert.equal(mark?.titleObj?.str,"Reader");
     assert.equal(checks.a.length,1);
   }
 }
 console.log(JSON.stringify(summary));
 for(const [name,reason,got,text]of summary){
    assert(text,name+" should have a candidate");
    assert.equal(got,["cite","journal"].includes(name),name+" "+reason);
    if(got)assert.equal(reason,name==="journal"?"journal_year":"citation_list");
 }
});
