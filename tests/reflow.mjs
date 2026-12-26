import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument,StandardFonts,PDFHexString:Hex,PDFName:N}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
fs.mkdirSync("qa/reflow",{recursive:true});
async function write(old) {
 const doc=await PDFDocument.create();
 const font=await doc.embedFont(StandardFonts.Helvetica);
 const page=doc.addPage([480,610]);
 const put=(pg,t,y)=>pg.drawText(t,{x:40,y,font,size:13});
 const a="Bring the original ticket",b="and the card used for payment.";
 const first="Before you arrive, gather the following documents.";
 const last="No photocopies will be accepted.";
 put(page,first,old?514:92);
 put(page,old?a+" "+b:a,old?480:57);
 if(old){
   put(page,last,443);
   const w=font.widthOfTextAtSize(a+" "+b,13);
   page.node.addAnnot(doc.context.register(doc.context.obj({
    Type:"Annot",Subtype:"Highlight",Rect:[39,475,42+w,493],
    QuadPoints:[40,491,40+w,491,40,477,40+w,477],C:[1,.8,.05],
    Contents:Hex.fromText("不要带复印件。"),T:Hex.fromText("Review team"),F:4
   })));
 }else{
   put(page,"121",21);
   const second=doc.addPage([460,612]);
   put(second,"122",588);
   put(second,b,543);
   put(second,last,513);
 }
 fs.writeFileSync("qa/reflow/"+(old?"before":"after")+".pdf",await doc.save());
}
await write(true);await write(false);
await run(async page=>{
 const el=id=>page.locator("#"+id),click=id=>el(id).click();
 await el("fileA").setInputFiles(path.resolve("qa/reflow/before.pdf"));
 await el("fileB").setInputFiles(path.resolve("qa/reflow/after.pdf"));
 await click("start");await el("work").waitFor();
 await page.locator("[data-half='1']").waitFor({timeout:4800});
 assert.ok(await el("batch").isHidden());
 assert.match(await el("focus").innerText(),/Bring the original ticket/);
 await page.locator("[data-half='1']").click();
 assert.match(await page.locator(".new .paperTop").innerText(),/第 2 页/);
 await page.locator("#passageView").click();
 await page.waitForFunction(()=>document.querySelector("#canvasnew")?.width>300);
 await page.waitForTimeout(180);
 await page.screenshot({path:"qa/reflow/side-by-side.png"});
 await click("keep");await click("exportBtn");
 assert.ok((await el("modalContent").textContent()).includes("跨页"));
 const grab=page.waitForEvent("download",{timeout:9000});
 await click("savePDF");await (await grab).saveAs(path.resolve("qa/reflow/copied.pdf"));
 const out=await PDFDocument.load(fs.readFileSync("qa/reflow/copied.pdf"));
 assert.deepEqual(out.getPages().map(p=>p.node.Annots()?.size()),[1,1]);
 const imported=out.getPages().map(p=>p.node.Annots().lookup(0));
 assert.deepEqual(imported.map(i=>i.get(N.of("Contents")).decodeText()),["不要带复印件。",""]);
 const top=imported.map(i=>i.get(N.of("QuadPoints")).get(1).asNumber());
 assert.ok(top[0]>61&&top[0]<73&&top[1]>548&&top[1]<559);
 console.log("Across-page proof: 2 geometry records, one comment, two page numbers skipped, explicit consent.");
},{qa:false,width:1350,height:840});
