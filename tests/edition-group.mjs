// Drive the ordinary proof and the confirm / undo path using the bilingual fixture.
import {chromium} from "playwright";
import path from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const [site,dir,capture]=process.argv.slice(2);
const browser=await chromium.launch({channel:process.env.PF_BROWSER||"chrome",headless:true});
const errors=[];
try{
 for(const lang of ["zh","en"])for(const width of [320,1280]){
  const p=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width,height:width===320?640:850},isMobile:width===320,hasTouch:width===320});
  const $=id=>p.locator("#"+id);
  const file=ext=>path.join(dir,lang+"-"+width+ext);
  p.setDefaultTimeout(24000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  try{
   await p.goto(pathToFileURL(path.join(path.resolve(site),lang==="en"?"en":"","index.html")).href);
   await $("fileA").setInputFiles(path.join(dir,"old.pdf"));
   await $("fileB").setInputFiles(path.join(dir,"new.pdf"));
   await $("start").click();await $("leafWindow").waitFor();
   assert.equal(+await $("trackN").textContent(),0);
   await $("proofBatch").click();
   const items=p.locator(".matchEntry");
   assert.equal(await items.count(),6);
   assert.equal(await p.locator("#matchPreview file").count(),0);
   const literal=await $("matchPreview").innerText();
   for(const str of ["Check <File> & Notes","Renée 林","Confirm 1 notes","原稿不变","🐘"])assert(literal.includes(str),str);
   const all=p.locator(".matchAll input");
   assert(await all.isChecked());
   await all.click();assert(await $("applyBatch").isDisabled());
   assert.equal(await p.locator(".matchEntry input:checked").count(),0);
   await all.click();assert.equal(await p.locator(".matchEntry input:checked").count(),6);
   const omit=p.locator(".matchEntry").filter({hasText:"Two versions"});
   await omit.click();assert(await all.evaluate(el=>el.indeterminate));
   assert.equal(await p.locator(".matchEntry input:checked").count(),5);
   assert.match(await $("applyBatch").innerText(),/5/);
   if(capture)await p.screenshot({path:file(".png")});
   assert(await $("modal").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await $("matchBack").click();
   assert.equal(+await $("trackN").textContent(),0);
   for(const undo of [true,false]){
    await $("proofBatch").click();
    assert.equal(await p.locator(".matchEntry input:checked").count(),6);
    await omit.locator("input").focus();
    await p.keyboard.press("Space");
    assert.equal(await p.locator(".matchEntry input:checked").count(),5);
    await $("applyBatch").click();
    assert.equal(+await $("trackN").textContent(),5);
    if(undo){
     await $("proofUndo").click();
     assert.equal(+await $("trackN").textContent(),0);
    }
   }
   const download=p.waitForEvent("download");
   await $("leafDownload").click();
   if(await $("savePDF").isVisible())await $("savePDF").click();
   await(await download).saveAs(file(".pdf"));
   console.log(lang,width,"confirmed, reversed and saved a selection of five out of six");
  }catch(e){
   await p.screenshot({path:file("-stop.png")});throw e;
  }finally{await p.close()}
 }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
