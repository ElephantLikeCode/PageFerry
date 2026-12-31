// Unbranded field notes, no embedded article ID or publisher template.
import {PDFDocument,StandardFonts,PDFHexString,PDFName}from "pdf-lib";
import {chromium}from "playwright";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL}from "node:url";
const source=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry-Spreads.html")).href;
const dir=path.resolve("qa",process.argv[3]||"outside");
fs.mkdirSync(dir,{recursive:true});
const cases=["measure","before","not","reverse","constant","repeat","altered","end","heading","hidden"];
async function file(mode,revised){
 const pdf=await PDFDocument.create({updateMetadata:false});
 pdf.setProducer("PageFerry");pdf.setTitle("Harbour commission | sample");
 const face=await pdf.embedFont(StandardFonts.TimesRoman),size=12;
 const p=pdf.addPage([612,792]);
 const before=mode==="before",neg=mode==="not"||mode==="reverse",first=mode==="reverse";
 const quote=mode==="altered"&&revised?"average error in the downstream tide gauge":"average error in the upstream tide gauge";
 const number=revised&&!["constant","heading","hidden"].includes(mode)?"5.2":"3.2";
 const prefix=before?"At a depth of "+number+" meters, the ":"Near the old pier, the ";
 const suffix=neg?(revised!==first?" did not exceed":" did exceed")+" the limit in the trial.":before?" remained stable during the winter.":" was "+number+" mm in the first trial.";
 const lines=["Field observations","Surveying staff checked each gauge at the same hour in the early morning.",
  "All sites used the same reference scale and the same time window for the survey.",
  prefix+quote+suffix,
  "The original logbooks were kept at the station for later verification by the crew.",
  "After the trial, the clerk signed the inspection form and recorded the time."];
 if(mode==="heading"&&revised)lines[0]="Updated field observations";
 if(mode==="end")lines[3]=prefix+quote+" was "+number+" mm.",lines.length=4;
 if(mode==="hidden"&&revised)lines.push("The archive now closes at five in the evening.");
 if(mode==="repeat"&&revised)lines.push(...lines);
 const width=t=>face.widthOfTextAtSize(t,size);
 for(const [i,s] of lines.entries()){
  assert(width(s)<516,s);
  const y=708-i*21;
  p.drawText(s,{x:48,y,size,font:face});
  if(i!==3||revised)continue;
  const x=48+width(prefix),z=48+width(prefix+quote);
  const value=pdf.context.obj({Type:"Annot",Subtype:"Highlight",Rect:[x,y-2,z,y+11],QuadPoints:[x,y+11,z,y+11,x,y-2,z,y-2],
    NM:PDFHexString.fromText("tide-note"),F:4,C:[1,.85,.2],
    Contents:PDFHexString.fromText("核对测量值。")});
  p.node.set(PDFName.of("Annots"),pdf.context.obj([pdf.context.register(value)]));
 }
 const f=path.join(dir,mode+(revised?"-new.pdf":"-old.pdf"));
 fs.writeFileSync(f,await pdf.save({useObjectStreams:false}));return f;
}
const browser=await chromium.launch({headless:true,channel:"chrome"});
try{
 for(const mode of cases){
  const width=mode==="not"?375:1200;
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:820}});
  const $=k=>page.locator("#"+k);
  const errors=[];page.setDefaultTimeout(9000);
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(source);
   await $("fileA").setInputFiles(await file(mode,false));await $("fileB").setInputFiles(await file(mode,true));
   await $("start").click();await $("work").waitFor();
   const n=+await $("trackN").textContent();
   console.log(mode,n,await page.locator(".changedNumber,.changedCue").allTextContents(),await $("viewChange").isVisible());
   const eligible=["measure","before","not","reverse"].includes(mode);
   assert.equal(await $("viewChange").isVisible(),eligible,mode);
   if(mode==="end")assert.match(await page.locator(".changedNumber").innerText(),/3\.2 → 5\.2/);
   if(eligible){
     await $("viewChange").click();await page.locator("#comparePaper[data-traced]").waitFor();
     const labels=await page.locator("#printedChanges button").allTextContents();
     assert.deepEqual(labels,[mode==="not"?"加入 not":mode==="reverse"?"删去 not":"3.2 → 5.2"]);
     if(mode==="not")assert.equal(await $("viewLater").getAttribute("aria-pressed"),"true");
     assert.equal(await page.locator("#printedChanges button").first().getAttribute("aria-pressed"),"true");
     assert.equal(await $("comparePaper").evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
     console.log(mode,labels);
     await page.screenshot({path:path.join(dir,mode+".png")});
     assert.equal(await page.locator("#spreadPair canvas[data-ready='yes']").count(),2);
     await $("returnExcerpt").click();
     await $("editionBack").click();assert.equal(+await $("trackN").textContent(),n);
   }
   assert.deepEqual(errors,[]);
  }catch(e){
   await page.screenshot({path:path.join(dir,mode+"-fail.png")});console.log(errors);throw e;
  }finally{await page.close()}
 }
}finally{await browser.close()}
