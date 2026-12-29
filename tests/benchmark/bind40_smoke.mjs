// Calibrate only on synthetic pages. Compare writer outputs, capture
// observed reasons, and guarantee that a newly approved placement never
// overrides a deliberately changed role, word, equation or competing claim.
import {chromium} from "playwright";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {pathToFileURL} from "node:url";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,StandardFonts}=createRequire(path.resolve("package.json"))("./node_modules/pdf-lib/dist/pdf-lib.min.js");
const [base,candidate,dest]=process.argv.slice(2);
const lead=["Sailing bulletin for the inland fleet","This bulletin applies to the entire north shore through November.",
   "It records comments from the pilots who sail along the channel every morning.",
   "The most recent observations are collected from the stations near the river"];
const selected="Every pilot should read the current instructions before entering the bay.";
const after=["Captains in the fleet must log any unexpected movement that occurs upstream",
   "and ask the navigator for further advice before they adjust course or speed.",
   "The same instructions are also printed in the handbook for experienced pilots."];
const words=("All distances are measured along the shore at regular intervals by technical staff working on the weekly ocean service").split(" ");
function note(doc,p,q) {
  const xx=q.filter((v,i)=>!(i%2)),yy=q.filter((v,i)=>i%2);
  p.node.addAnnot(doc.context.register(doc.context.obj({Type:"Annot",Subtype:"Highlight",
   Rect:[Math.min(...xx)-1,Math.min(...yy)-1,Math.max(...xx)+1,Math.max(...yy)+1],QuadPoints:q,C:[1,.9,.1],
   NM:Hex.fromText("page-test"),Contents:Hex.fromText("review"),F:4,P:p.ref})));
}
async function make(old,mode,count=10){
 const doc=await Doc.create(),font=await doc.embedFont(StandardFonts.Helvetica);
 const create=(mark)=>{
   const p=doc.addPage([730,850]);
   const ink=(s,y,x=44,size=12)=>{
     p.drawText(s,{x,y,size,font});
     const r=x+font.widthOfTextAtSize(s,size);
     return [x,y+.86*size,r,y+.86*size,x,y-.19*size,r,y-.19*size];
   };
   let y=794;
   for(const [i,item]of lead.entries()){
     const title=!old&&mode==="chapter"&&i===0?"Sailing bulletin for visiting tourists":item;
     ink(title,y,44,i?12:16);y-=i?15:30;
   }
   if(mode==="label"||mode==="inline"||mode==="rename"||mode==="duty"||mode==="missing"||mode==="shifted"){
     if(!(!old&&mode==="missing")){
       const x=mode==="rename"?"Undergraduate residents":mode==="duty"?"Adults":"8.4 Temporary procedures";
       const z=mode==="rename"?"Postgraduate residents":mode==="duty"?"Children":"8.7 Named procedures";
       ink((old?x:z)+(mode==="label"?":":""),y,44,mode==="shifted"?15:12);
       y-=16;
     }
   }
   const boundary=old?count:count+2;
   ink(words.slice(0,boundary).join(" "),y);y-=15;
   ink(words.slice(boundary).join(" "),y,44,!old&&mode==="size"?16:12);y-=mode==="gap"&&!old?72:15;
   const xo=mode==="column"&&!old?151:44;
   let selectedHere=selected;
   if(!old&&mode==="replace")selectedHere=selected.replace("should","should not");
   if(!old&&mode==="number")selectedHere=selectedHere.replace("Every","Each of the 35");
   if(!old&&mode==="edit")selectedHere=selectedHere.replace("entering","leaving");
   if(!old&&mode==="space")selectedHere=selectedHere.replace("current instructions","currentinstructions");
   if(!old&&mode==="condition")ink("If the fleet is not in port:",y),y-=15;
   if(!old&&mode==="delete"){y-=30;}
   else{
     const q=ink(selectedHere,y,xo);
     if(mark||mode==="occupied")note(doc,p,q);
     y-=15;
   }
   for(const [j,item]of after.entries()){
     ink(j===2&&!old?"This log must be entered before the crew leaves the boat.":item,y);y-=15;
   }
   // Unique acquisition stamp prevents a whole-page match.
   ink(old?"Acquisition release of the first multi-sensor survey.":"Complete report of the final journey.",84);
 };
 create(old);
 if(!old&&mode==="copies")create(false);
 return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
async function open(browser,f){
 const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
 ctx.on("request",q=>{assert(!/^https?:/i.test(q.url()))});
 const p=await ctx.newPage();
 p.on("pageerror",e=>console.error(e.message.slice(0,120)));
 await p.goto(pathToFileURL(path.resolve(f)).href);
 await p.waitForFunction(()=>!!window.testing);
 return p;
}
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
let rows=[];
try {
 for(const [num,html]of [base,candidate].entries()){
    const p=await open(browser,html);
    for(const m of ["valid","chapter","label","rename","duty","missing","shifted","size","gap","column","replace","edit","number","space","condition","occupied","copies","delete"]){
        const old=await make(true,m),fresh=await make(false,m);
        const action=await p.evaluate(async args=>{
          const {out,pdf}=await testing.align(args);
          const {status,reason,opts,risks}=out[0];
          return {status,reason,risks,matched:opts[0]?.quote,written:!!pdf};
        },[old,fresh,true,false]);
        if(!num)rows.push({case:m,old:action});
        else rows.find(r=>r.case===m).test=action;
    }
    await p.context().close();
 }
} finally{await browser.close()}
if(dest)fs.writeFileSync(dest,JSON.stringify(rows,null,2));
for(const {case:m,old:v,test:a}of rows){
 console.log(m,v.reason,a.reason,Number(v.written),Number(a.written));
 if(["valid","size","gap","column"].includes(m))assert(a.written,m);else assert(!a.written,m);
 if(a.written)assert.equal(a.matched,selected);
}
