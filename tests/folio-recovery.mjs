// Reproduce a tall mark crossing a line without shipping anyone's PDF.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {PDFDocument, PDFName, PDFHexString, StandardFonts} from "pdf-lib";
import {chromium} from "playwright";
const root=new URL("../",import.meta.url);
const proof=new URL(process.argv.includes("--preview")?"qa/PageFerry-Review.html":"dist/PageFerry-Folio.html",root);
const dir=fileURLToPath(new URL("qa/folio-recovery/",root));
fs.mkdirSync(dir,{recursive:true});
async function make(version){
  const doc=await PDFDocument.create(),page=doc.addPage([520,650]);
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const line=(text,x,y)=>page.drawText(text,{font,x,y,size:10});
  const src="The absolute error has a lower bound of";
  const text=version==="different"?src.replace("lower","upper"):src;
  line(version==="first"?"Appendix for the first draft":"Revised appendix and symbols",70,568);
  line(text,70,520);
  line("ab",350,494);
  // The next baseline is below the box, the ascender crosses it.
  line("I",103,516);
  line("See the supplemental equation on page four.",70,458);
  if(version==="pixels")page.drawRectangle({x:88,y:521,width:4,height:4});
  if(version==="first"){
    const x=70+font.widthOfTextAtSize(src,10);
    const obj=doc.context.obj({Type:"Annot",Subtype:"Highlight",F:4,
      Contents:PDFHexString.fromText("Check the inequality."),
      QuadPoints:[70,528,x,528,70,517,x,517],Rect:[69,516,x+1,529],C:[1,1,0]});
    page.node.addAnnot(doc.context.register(obj));
  }
  return {name:version+".pdf",mimeType:"application/pdf",buffer:Buffer.from(await doc.save())};
}
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 for(const [version,width]of [["same",1360],["different",375],["pixels",375],["same",320]]){
  const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:810}});
  const page=await context.newPage(),$=id=>page.locator("#"+id);
  context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  page.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
  page.setDefaultTimeout(15000);
  await page.goto(proof.href);
  await $("fileA").setInputFiles(await make("first"));
  await $("fileB").setInputFiles(await make(version));
  await $("start").click();
  await $("work").waitFor();
  assert.equal(await $("findEmpty").count(),1);
  await $("findEmpty").click();
  assert.equal(await $("findSource").count(),0);
  await $("findBand").click();
  await page.waitForFunction(()=>!document.querySelector("#findBand").disabled);
  assert(await $("usePick").isDisabled());
  const hit=page.locator("button[data-quote-hit]");
  console.log(version,width,await $("positionText").innerText());
  if(version!=="same"){
    assert.match(await $("positionText").innerText(),/无法证实/);
    assert.equal(await hit.count(),0);
  }else{
    assert.equal(await hit.count(),1);
    assert.equal(await hit.locator("mark").innerText(),"The absolute error has a lower bound of");
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#modal,#modalContent,.quoteTools,#hits,[data-quote-hit],.findBar,.finder,.manualTools"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.id,e.scrollWidth-e.clientWidth])),[]);
    await page.screenshot({path:dir+"strip-"+width+".png"});
    await hit.click();await $("usePick").click();
    await $("keep").click();await $("exportBtn").click();
    const pending=page.waitForEvent("download");
    await $("savePDF").click();
    const output=dir+"verified-"+width+".pdf";
    await(await pending).saveAs(output);
    const doc=await PDFDocument.load(fs.readFileSync(output));
    const annots=doc.getPages()[0].node.Annots();
    assert.equal(annots.size(),1);
    const note=doc.context.lookup(annots.get(0));
    assert.equal(note.get(PDFName.of("Contents")).decodeText(),"Check the inequality.");
    const coords=note.get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber());
    assert.equal(coords.length,8);
    assert(coords[5]>516&&coords[1]<530);
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
