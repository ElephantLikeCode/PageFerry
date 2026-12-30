// Offline end-to-end test for the second sample. No user's browser profile.
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import fs from "node:fs";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";

const app=new URL("../dist/PageFerry-Folio.html",import.meta.url);
const out=fileURLToPath(new URL("../qa/folio-paper/",import.meta.url));
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
 for(const width of [1360,375]){
  const ctx=await browser.newContext({offline:true,viewport:{width,height:width>400?860:812},locale:"zh-CN"});
  ctx.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("external request")});
  const page=await ctx.newPage();
  const $=id=>page.locator("#"+id);
  page.on("pageerror",e=>errors.push(e.message.slice(0,120)));
  page.setDefaultTimeout(25000);
  await page.goto(app.href);
  await $("readingMode").click();
  assert(!await $("paperDemo").isVisible());
  await $("transferMode").click();
  await page.screenshot({path:out+"start-"+width+".png"});
  await $("paperDemo").click();
  await $("work").waitFor({state:"visible"});
  assert.equal(await $("total").textContent(),"5");
  await page.locator(".changedNumber").waitFor({state:"visible"});
  assert.match(await $("autoCount").textContent(),/迁移 3 条，待核对 2 条/);
  assert.deepEqual(await page.locator(".excerpt mark").allTextContents(),["3.2","5.2"]);
  await page.screenshot({path:out+"passage-"+width+".png"});
  await $("next").click();
  assert.match(await page.locator(".new .excerpt").innerText(),/was not significant/);
  assert.equal(await page.locator(".changedCue").innerText(),"否定词有变　新增 not");
  await page.screenshot({path:out+"negation-"+width+".png"});
  await $("overview").click();
  await page.locator("[data-slice=cue]").click();
  assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
  assert.equal(await page.locator(".indexCue").innerText(),"否定词有变　新增 not");
  assert.equal(await page.locator("#indexRows [data-jump]").getAttribute("data-jump"),"3");
  assert(await page.locator("#indexRows").evaluate(x=>x.scrollWidth<=x.clientWidth+1));
  await page.screenshot({path:out+"phrases-"+width+".png"});
  await page.locator("[data-slice=wrap]").click();
  assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
  assert.equal(await page.locator("[data-jump]").getAttribute("data-jump"),"1");
  assert.equal(await page.locator(".indexBreak").innerText(),"calibration → calibra-↵tion");
  assert(await $("indexRows").evaluate(x=>x.scrollWidth<=x.clientWidth+1));
  await page.screenshot({path:out+"wrap-index-"+width+".png"});
  await page.locator("#indexRows [data-jump]").click();
  await page.locator(".breakReading").waitFor({state:"visible"});
  assert.deepEqual(await page.locator(".breakReading bdi").allTextContents(),
    ["calibration","calibra-↵tion"]);
  assert(await page.locator(".folioNote").evaluate(x=>x.scrollWidth<=x.clientWidth+1));
  await page.screenshot({path:out+"wrap-"+width+".png"});
  await $("overview").click();
  await page.locator("[data-slice=cue]").click();
  await page.locator("#indexRows [data-jump]").click();
  await page.locator(".changedCue").waitFor({state:"visible"});
  await $("prev").click();
  await $("passageView").click();
  await page.locator("#canvasnew[data-ready]").waitFor({state:"attached"});
  await page.screenshot({path:out+"paper-"+width+".png"});
  await $("exportBtn").click();
  const save=async(id,file)=>{
    const download=page.waitForEvent("download");await $(id).click();await (await download).saveAs(file);
  };
  await save("concordance",out+width+".md");
  const text=fs.readFileSync(out+width+".md","utf8");
  assert.equal(text,fs.readFileSync(new URL("../docs/folio/concordance.md",import.meta.url),"utf8").replace(/\r\n/g,"\n"));
  assert.match(text,/数字有变　3\.2 → 5\.2/);
  assert.match(text,/was not 〔significant after adjustment〕/);
  assert.match(text,/否定词有变　新增 not/);
  assert.match(text,/候选第 3 页/);
  assert(!/引用前核对|澜|观测计划|潮位观测|这句话能支持|核对校准记录/.test(text));
  assert.match(text,/calibra-↵tion record against the clock printout/);
  assert.match(text,/median error/);
  assert(await $("savePDF").isEnabled(), "The real paper demo must allow saving a PDF");
  {
    const dst=out+width+".pdf";await save("savePDF",dst);
    const pdf=await PDFDocument.load(fs.readFileSync(dst));
    assert.equal(pdf.getPageCount(),3);
    const owners=[];
    for(const [i,pg] of pdf.getPages().entries()){
      const annots=pg.node.Annots();
      for(let j=0;j<(annots?.size()||0);j++){
        const annot=annots.lookup(j);
        if(annot.lookup(PDFName.of("Contents")).decodeText().startsWith("核对校准记录")){
          assert.equal(annot.lookup(PDFName.of("QuadPoints")).size(),16);
        }
        owners.push([i+1,annot.lookup(PDFName.of("Contents")).decodeText()]);
      }
    }
    assert.deepEqual(owners.map(r=>r[0]),[1,1,3]);
    assert.equal(owners.filter(r=>r[1].startsWith("核对校准记录")).length,1);
    console.log("Tide proof",width,"three checked notes, two withheld");
    assert(owners.length>0&&!owners.some(([p,n])=>p===2||/引用前核对|这句话能支持/.test(n)));
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
