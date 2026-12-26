// A practical partial-highlight check through the actual shipped UI.
// Only the noun phrase was selected. A change outside it may overturn a rule.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {run} from "./browser.mjs";
const lib=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {PDFDocument,PDFHexString,StandardFonts} = lib;
const root="qa/context";
fs.mkdirSync(root,{recursive:true});
const examples = [
  ["Collectors may ","Collectors may not ","return a defective device"," within the original warranty period."],
  ["A team needs ","A team needs ","a portable battery"," if the trip is over 5 hours."," if the trip is over 15 hours."],
  ["The station accepts ","The station accepts ","an express parcel"," weighing up to 10 kg."," weighing up to 10 g."],
  ["Anyone can ","Anyone can ","delete a recording"," before confirmation."," after confirmation."],
  ["Show ","Show ","your membership card"," at entry. Call us on line 5."," at entry. Call us on line 6."],
];
async function make(current){
 const book=await PDFDocument.create();
 const f=await book.embedFont(StandardFonts.Helvetica);
 const bold=await book.embedFont(StandardFonts.HelveticaBold);
 for(const [i,[a,b,q,c,d=c]] of examples.entries()){
   const p=book.addPage([600,700]);
   const x=40,y=540-i*6;
   p.drawText("Field notes   /   0"+(i+1),{font:bold,size:19,x,y:620});
   p.drawText("The following rules apply to members.",{font:f,size:13,x,y:570});
   const left=current?b:a;
   p.drawText(left+q+(current?d:c),{font:f,size:13,x,y});
   p.drawText("Questions? Please contact your local branch.",{font:f,size:13,x,y:468});
   if(!current){
     const edge=x+f.widthOfTextAtSize(left,13),right=edge+f.widthOfTextAtSize(q,13);
     const ctx=book.context;
     const ref=ctx.register(ctx.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,Rect:[edge,y-3,right,y+11],
       QuadPoints:[edge,y+11,right,y+11,edge,y-3,right,y-3],C:[1,.72,.1],F:4,
       NM:PDFHexString.fromText("note-"+i),T:PDFHexString.fromText("Lee"),
       Contents:PDFHexString.fromText("Does this still apply? "+(i+1))}));
     p.node.addAnnot(ref);
   }
 }
 fs.writeFileSync(root+(current?"/new.pdf":"/old.pdf"),await book.save());
}
await make(false);await make(true);
await run(async page=>{
  const loc=id=>page.locator("#"+id);
  await loc("fileA").setInputFiles(path.resolve(root,"old.pdf"));
  await loc("fileB").setInputFiles(path.resolve(root,"new.pdf"));
  await loc("start").click();await loc("work").waitFor();
  assert.equal(await page.locator(".listItem").count(),5);
  for(let k=0;k<4;k++){
    await page.locator('[data-row="'+k+'"]').click();
    assert.equal(await page.locator(".new .excerpt u").count(),1,await loc("focus").innerText());
    assert.equal(await page.locator(".new .excerpt u").textContent(),examples[k][2]);
    assert.ok(await page.locator(".excerpt mark").count()>=1);
    if(k===0){
      await page.locator("#passageView").click();
      await page.waitForFunction(()=>document.querySelector("#canvasnew")?.width>300);
      await page.waitForTimeout(240);
      await page.screenshot({path:root+"/clause.png"});
      await loc("textView").click();
    }
  }
  await loc("batch").click();await loc("applyBatch").click();
  assert.equal(await loc("trackN").textContent(),"1");
  await page.locator('[data-row="0"]').click();await loc("keep").click();
  await loc("exportBtn").click();
  async function download(id,name){
    const pending=page.waitForEvent("download");await loc(id).click();
    await (await pending).saveAs(path.resolve(root,name));
  }
  await download("report","report.html");
  await download("savePDF","approved.pdf");
  const report=fs.readFileSync(root+"/report.html","utf8");
  assert.ok(report.includes("<u>"+examples[0][2]+"</u>"));
  assert.ok(report.includes("划线附近"));
  console.log("Clause changes: 4 held, 1 independent-sentence edit allowed, 1 reviewed by test, 2 written.");
},{qa:false,width:1220,height:850});
