// A verbatim quote can reappear in a different context. Never authorize
// a placement in an unrelated appendix just because the words agree.
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const marked="The harbour must be closed when the wind reaches thirty knots.";
async function build(old,mode){
  const pdf=await Doc.create(),f=await pdf.embedFont(StandardFonts.Helvetica);
  const add=(p,s,y)=>p.drawText(s,{x:42,y,size:13,font:f});
  const create=(different,header=false)=>{
    const p=pdf.addPage([680,805]);
    add(p,header?"Supplementary notes for tenants":"Notes for the coastal survey",700);
    add(p,different?"The legal team will store examples of earlier statements.":
        "The latest decision applies to every entrance on the eastern coast.",660);
    add(p,!old&&mode==="neg"?"Do not rely on this section for advice.":"",630);
    add(p,marked,612);
    add(p,different?"Names were taken from the glossary at the end of this exhibition.":
        "A green light can be used to open the gate after inspection.",570);
    if(old){
      const r=42+f.widthOfTextAtSize(marked,13);
      p.node.addAnnot(pdf.context.register(pdf.context.obj({Type:"Annot",Subtype:"Highlight",
        Rect:[41,609,r+1,623],QuadPoints:[42,623,r,623,42,609,r,609],C:[1,.9,.1],
        NM:Hex.fromText("sample"),Contents:Hex.fromText("check"),F:4,P:p.ref})));
    }
  };
  create(mode==="foreign",mode==="role");
  if(mode==="copy")create(false);
  return Buffer.from(await pdf.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
  const old=await build(true,"");
  for(const mode of ["same","foreign","role","copy","neg"]){
    const data=await page.evaluate(v=>testing.align(v),[old,await build(false,mode),true,false]);
    const v=data.out[0];console.log(mode,v.reason,v.status,Boolean(data.pdf));
    if(mode==="same")assert.ok(data.pdf);
    else assert.ok(!data.pdf,mode);
  }
});
