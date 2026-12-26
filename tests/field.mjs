// Public, deterministic integration corpus. Uses only synthetic catalogue
// records and original annotations. Never requires a personal document.
import { createRequire } from "node:module";
import fs from "node:fs";
import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
const lib=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {PDFDocument:PDF,PDFHexString:Hex,StandardFonts:F,degrees}=lib;
const enc=t=>Hex.fromText(t);
const shapes=["Highlight","Underline","Squiggly","StrikeOut"];
let serial=0;
function markup(doc,page,quad,kind,body,withReply=false){
 const ctx=doc.context;
 const xs=quad.filter((_,i)=>i%2===0),ys=quad.filter((_,i)=>i%2===1);
 const rect=[Math.min(...xs)-1,Math.min(...ys)-1,Math.max(...xs)+1,Math.max(...ys)+1];
 const ref=ctx.register(ctx.obj({Type:"Annot",Subtype:kind,P:page.ref,Rect:rect,QuadPoints:quad,
   T:enc("读者 / Reader"),NM:enc("note-"+(++serial)),Contents:enc(body),Subj:enc("待确认"),C:[.98,.73,.16],CA:.64,F:4}));
 page.node.addAnnot(ref);
 if(withReply){
  const thread=ctx.register(ctx.obj({Type:"Annot",Subtype:"Text",P:page.ref,Rect:[500,630,515,645],
    Contents:enc("收到 🐋"),T:enc("Lee"),IRT:ref,RT:"R",NM:enc("reply-"+serial),F:4}));
  page.node.addAnnot(thread);
 }
}
function print(pg,f,s,x,y,sz=13,angle=0){
 pg.drawText(s,{font:f,size:sz,x,y,rotate:degrees(angle)});
 const sin=Math.sin(angle*Math.PI/180),cos=Math.cos(angle*Math.PI/180),v=f.widthOfTextAtSize(s,sz);
 const pt=(length,height)=>[x+cos*length-sin*height,y+sin*length+cos*height];
 return [...pt(0,sz*.82),...pt(v,sz*.82),...pt(0,-sz*.21),...pt(v,-sz*.21)];
}
function add(doc,label,ft,rotate=0){
 const p=doc.addPage([562,770]);
 p.setCropBox(12,18,529,737);
 if(rotate)p.setRotation(degrees(rotate));
 print(p,ft.bold,label,48,690,18);
 return p;
}
const fonts=async doc=>({bold:await doc.embedFont(F.HelveticaBold),body:await doc.embedFont(F.Helvetica)});
async function generate(){
 const a=await PDF.create(),b=await PDF.create();
 const fa=await fonts(a),fb=await fonts(b);
 const goal=[];
 const unchanged=["Handover","Wifi","Repair","Waste","Admission","Events","Leasing","Retirement"];
 let kinds=0;
 for(let i=0;i<unchanged.length;i++){
   const name=unchanged[i];
   const q="Save form "+(i+12)+" for confirmation.";
   const original=add(a,name,fa,i%4*90);
   print(original,fa.body,"First make sure the tray has a replacement label.",48,635);
   const quad=print(original,fa.body,q,48,607);
   print(original,fa.body,"Use the agreement number shown on the form.",48,579);
   const kind=shapes[kinds++%4];
   const body=name+" / proof";
   markup(a,original,quad,kind,body,true);
   if(i%2===0)add(b,"Additional notices "+i,fb);
   const dst=add(b,name,fb,(i+1)%4*90);
   print(dst,fb.body,"First make sure the tray has a replacement label.",66,545);
   const expected=print(dst,fb.body,q,66,511);
   print(dst,fb.body,"Use the agreement number shown on the form.",66,482);
   goal.push({body,kind,page:b.getPageCount(),text:q,ready:true,expected,reply:true});
 }
 const rot=add(a,"Signs",fa);
 print(rot,fa.body,"Words printed on the upper sign.",70,710);
 const note=print(rot,fa.body,"Elevator sign B",190,280,15,90);
 print(rot,fa.body,"Ask for a replacement sign.",70,200);
 markup(a,rot,note,"Underline","direction");
 const rotB=add(b,"Signs",fb);
 print(rotB,fb.body,"Words printed on the upper sign.",70,710);
 const expected=print(rotB,fb.body,"Elevator sign B",230,248,15,90);
 print(rotB,fb.body,"Ask for a replacement sign.",70,200);
 goal.push({body:"direction",kind:"Underline",page:b.getPageCount(),text:"Elevator sign B",ready:true,expected});
 let after=0;
 // Reassign a number to an entirely different title across page boundaries.
 const long=["Bring both printed receipts for the purchase to the service office.",
   "Use the counter inside the large orange building near the railway station.",
   "Please leave all bulky luggage in a storage locker before you enter."];
 for(let i=0;i<8;i++){
   const label="Permit category "+String.fromCharCode(65+i);
   const q="Tickets can be used for "+(30+i)+" days.";
   const z="Tickets can be used for "+(60+i)+" days.";
   const bookPage=(doc,ft,heading,quote)=>{
     const p=add(doc,heading,ft);
     long.forEach((t,j)=>print(p,ft.body,t,40,636-j*27));
     const quad=print(p,ft.body,quote,40,543);
     print(p,ft.body,"Show this to a member of the inspection team.",40,512);
     return {p,quad};
   };
   const src=bookPage(a,fa,label,q);
   markup(a,src.p,src.quad,"Highlight","permit "+i);
   bookPage(b,fb,"Visitor pass "+String.fromCharCode(76+i),q);
   if(i<6){
     bookPage(b,fb,label,z);
     goal.push({body:"permit "+i,page:b.getPageCount(),text:z,ready:false});after++;
   }else goal.push({body:"permit "+i,page:null,text:null,ready:false});
 }
 const paragraph=["We recorded the location of the first bicycle and then","walked back to the main entrance."];
 const one=add(a,"Lost and found",fa);
 const areas=paragraph.flatMap((s,i)=>print(one,fa.body,s,52,620-25*i));
 print(one,fa.body,"Do not dispose of found items before asking the owner.",52,520);
 markup(a,one,areas,"Highlight","paragraph");
 const two=add(b,"Lost and found",fb);
 const words=["We recorded the location of the","first bicycle and then walked","back to the main entrance."];
 const qs=words.flatMap((s,i)=>print(two,fb.body,s,70,603-24*i));
 print(two,fb.body,"Do not dispose of found items before asking the owner.",70,480);
 goal.push({body:"paragraph",page:b.getPageCount(),text:paragraph.join(" "),kind:"Highlight",ready:true,expected:qs});
 const non=add(a,"Two unrelated clauses",fa);
 const first=print(non,fa.body,"Project A",50,600);
 print(non,fa.body,"Do not transfer this material to another team.",50,561);
 const last=print(non,fa.body,"Project B",50,510);
 markup(a,non,[...first,...last],"Highlight","disconnected");
 goal.push({body:"disconnected",page:null,text:null,ready:false});
 fs.mkdirSync("qa/study",{recursive:true});
 fs.writeFileSync("qa/study/old.pdf",await a.save());
 fs.writeFileSync("qa/study/new.pdf",await b.save());
 fs.writeFileSync("qa/study/labels.json",JSON.stringify(goal,null,2));
 return goal;
}
const gold=await generate();
await run(async page=>{
 const {out,pdf}=await page.evaluate(input=>window.testing.align(input),[read64("qa/study/old.pdf"),read64("qa/study/new.pdf"),true]);
 const same=(x,y)=>x?.replace(/\s/g,"")===y?.replace(/\s/g,"");
 const rows=gold.map(g=>{
   const r=out.find(u=>u.note===g.body);
   const top=r?.opts[0];
   const correct=top?.page===g.page&&same(top?.quote,g.text);
   const danger=r?.status==="same"&&(!correct||!g.ready);
   return {id:g.body,status:r?.status,why:r?.reason,good:correct,need:g.page!=null,batch:g.ready,danger};
 });
 fs.writeFileSync("qa/study/results.json",JSON.stringify(rows,null,2));
 fs.writeFileSync("qa/study/rewritten.pdf",Buffer.from(pdf,"base64"));
 console.table(rows);
 assert.equal(out.length,gold.length);
 assert.equal(rows.filter(r=>r.danger).length,0);
 assert.equal(rows.filter(r=>r.good).length,rows.filter(r=>r.need).length);
 assert.equal(rows.filter(r=>r.status==="same").length,rows.filter(r=>r.batch).length);
});
