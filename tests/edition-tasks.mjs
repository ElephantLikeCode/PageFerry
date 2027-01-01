import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [site,source,destination,mode="all"]=process.argv.slice(2);
const input=path.resolve(source),out=path.resolve(destination);
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:"chrome",headless:true});
const hash=data=>createHash("sha256").update(data).digest("hex");
const errors=[],ledger={};
try{
for(const doc of ["zh","en"])for(const lang of ["en","zh"])for(const width of (mode==="quick"?[390]:[390,1280,320])){
 const id=lang+"-"+doc+"-"+width;
 const page=await b.newPage({viewport:{width,height:width===320?580:847},offline:true,acceptDownloads:true,
   isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
 const $=s=>page.locator(s),pick=tag=>$("#"+tag);
 const root=path.join(path.resolve(site),lang==="en"?"en":"");
 page.on("pageerror",e=>errors.push([id,e.message]));
 page.on("request",req=>{if(/^https?:/.test(req.url()))errors.push([id,"network"])});
 page.setDefaultTimeout(24000);
 const png=async name=>{
  const extra=await page.evaluate(()=>{
   const roots=[document.documentElement,...document.querySelectorAll("dialog[open]")];
   const sheet=roots.at(-1), buttons=Array.from(sheet.querySelectorAll("button,[role=button],label,input,textarea,select")).filter(e=>e.offsetHeight>0&&!e.closest("[hidden]"));
   const out=buttons.filter(el=>{
     const r=el.getBoundingClientRect();return r.width>3&&(r.right>window.innerWidth+2||r.left< -2);
   }).map(el=>el.id||el.className||el.textContent?.trim().slice(0,20));
   return {overflow:Math.max(...roots.map(el=>el.scrollWidth-el.clientWidth)),out};
  });
  ledger[id][name]=extra;
  if(extra.overflow>1)errors.push([id,name,extra]);
  if(mode==="capture"&&lang!==doc)await page.screenshot({path:path.join(out,id+"-"+name+".png")});
 };
 try{
  console.log(id,"start");
  const changes=["draft","revision"].map((w,i)=>({name:i?"修订稿 · Révision ⑵.pdf":"读书笔记 · Åsa 原稿 ①.pdf",buffer:fs.readFileSync(path.join(input,doc+"-"+w+".pdf")),mimeType:"application/pdf"}));
  ledger[id]={edition:hash(fs.readFileSync(path.join(root,"index.html"))),inputs:changes.map(c=>hash(c.buffer))};
  await page.goto(pathToFileURL(path.join(root,"index.html")).href);
  await pick("fileA").setInputFiles(changes[1]);await pick("fileB").setInputFiles(changes[0]);await pick("swap").click();
  const home=await pick("home").innerText();
  assert(home.includes(changes[0].name)&&home.includes(changes[1].name));
  assert(home.indexOf(changes[0].name)<home.indexOf(changes[1].name));
  assert.equal(await pick("autoSafe").isChecked(),false);await png("swapped");
  await pick("start").click();await $("#leafWindow[open] #proofRows .leafCase").first().waitFor();
  assert.equal(+await pick("total").textContent(),3);
  assert.equal(+await pick("trackN").textContent(),0);
  await png("first");
  // The match preview must not list either note with a quantity alert.
  const batch=pick("proofBatch");
  // The two real-layout fixtures have different surrounding text. The
  // English document has no batch-eligible note in either interface.
  if(doc==="en")assert(!await batch.isVisible());
  else{
   if(lang==="en")assert.equal(await batch.innerText(),"Review match · 1");
   await batch.click();await pick("matchPreview").waitFor();
   const line=$(".matchEntry");
   assert.equal(await line.count(),1);
   assert((await line.innerText()).includes(doc==="zh"?"步行登船":"boarding on foot"));
   assert((await line.innerText()).includes(doc==="zh"?"林澄":"C. Lin"));
   assert.equal(await line.locator("input").isChecked(),true);
   assert.equal(await pick("applyBatch").isEnabled(),true);
   await png("matches");
   await line.click();assert(await pick("applyBatch").isDisabled());
   await page.keyboard.press("Escape");await pick("modal").waitFor({state:"hidden"});
   assert.equal(+await pick("trackN").textContent(),0);
   await batch.click();await pick("applyBatch").click();
   assert.equal(+await pick("trackN").textContent(),1);
   await pick("proofUndo").click();
   assert.equal(+await pick("trackN").textContent(),0);
  }
  const correctFirst=async()=>{
   await $("#proofRows .leafCase .citeRevise").first().click();
   const draft=await pick("noteBody").inputValue();
   assert(draft.includes("12")&&!draft.includes("18")&&!draft.includes("\ufffd"));
   assert(doc==="zh"?/分钟/.test(draft):/minutes/.test(draft));
   await png("note");await pick("citeApply").click();assert.equal(+await pick("trackN").textContent(),1);
  };
  await correctFirst();await pick("proofUndo").click();assert.equal(+await pick("trackN").textContent(),0);
  await correctFirst();
  for(let i=2;i<=3;i++){
   if(!await $("#proofRows .leafCase:not(:has(input:checked))").count())await pick("proofPending").click();
   const choice=$("#proofRows .leafCase:not(:has(input:checked))").first();
   const option=choice.locator('input[value="0"]');
   assert.equal(await option.count(),1);
   await option.click();assert.equal(+await pick("trackN").textContent(),i);
  }
  await png('kept');
  const pending=page.waitForEvent("download");
  await pick("leafDownload").click();if(await pick("savePDF").isVisible())await pick("savePDF").click();
  const saved=await pending;assert.equal(await saved.failure(),null);
  const dest=path.join(out,id+".pdf");await saved.saveAs(dest);
  ledger[id].copy=hash(fs.readFileSync(dest));
  assert(!((await $("body").innerText()).includes("\ufffd")));
  console.log(id,"downloaded");
 }catch(e){
  await page.screenshot({path:path.join(out,id+"-stop.png")});
  errors.push([id,String(e).slice(0,370)]);console.log(id,String(e).slice(0,450));
 }finally{await page.close()}
 if(errors.length>2)throw Error("Several checks failed");
}
}finally{
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({errors,ledger},null,1));
 await b.close();
}
assert.deepEqual(errors,[]);
