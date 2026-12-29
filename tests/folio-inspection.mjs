// Only the built-in synthetic collection. Never use a saved user profile.
import {chromium} from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
const out=fileURLToPath(new URL("../qa/folio-inspection/",import.meta.url));
const file=new URL("../dist/PageFerry-Folio.html",import.meta.url);
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
  for(const width of [1360,375,320]){
    const context=await browser.newContext({viewport:{width,height:width<361?700:840},locale:"zh-CN",offline:true,acceptDownloads:true});
    const page=await context.newPage();
    page.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("external request")});
    page.on("pageerror",e=>errors.push(e.message.slice(0,128)));
    const el=id=>page.locator("#"+id);
    const click=async id=>el(id).click({timeout:9000});
    const capture=async id=>page.screenshot({path:out+id+"-"+width+".png"});
    const number=async()=>Number((await page.locator(".sampleNumber").textContent()).match(/批注 (\d+)/)[1]);
    const ready=async id=>el(id).waitFor({state:"visible",timeout:20000});
    const fits=async id=>assert(await el(id).evaluate(e=>e.scrollWidth<=e.clientWidth+1),id+" overflows at "+width);
    try{
      await page.goto(file.href);
      await click("batchDemo");await ready("reviewAuto");
      assert.equal(await el("total").textContent(),"360");
      assert.match(await el("autoCount").textContent(),/310 条，待核对 50 条/);
      assert(!await el("sampleCheck").isVisible());
      await click("reviewAuto");await ready("sampleCheck");
      await fits("autoStatus");
      await fits("topProject");
      assert(await page.locator(".topline").evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      await capture("entry");
      await click("sampleCheck");await ready("samplePage");
      await fits("modalContent");await fits("modalActions");
      assert.equal(await page.locator(".samplePair article").count(),2);
      await capture("pair");
      const first=await number();
      await click("samplePage");
      assert.equal(await el("spreadView").getAttribute("aria-pressed"),"true");
      await click("sampleCheck");await ready("sampleKeep");
      assert.equal(await number(),first);
      const seen=new Set([first]);
      await click("sampleReturn");
      await ready("sampleKeep");
      for(let i=1;i<12;i++){
        const current=await number();
        assert(!seen.has(current));
        seen.add(current);
        await click("sampleKeep");
      }
      await ready("sampleSave");await fits("modalContent");await fits("modalActions");
      await capture("summary");
      const download=page.waitForEvent("download");
      await click("sampleSave");
      const save=await download;
      const dst=out+width+".json";await save.saveAs(dst);
      const report=JSON.parse(fs.readFileSync(dst,"utf8"));
      assert.deepEqual(Object.keys(report).sort(),["confirmed","drawn","format","population","returned","reviewed"]);
      assert.equal(report.format,"pageferry.text-inspection.1");
      assert.equal(report.reviewed,12);
      assert.equal(report.drawn,12);
      assert.equal(report.confirmed,11);
      assert.equal(report.returned,1);
      assert(report.population<=310&&report.population>=24);
      await click("sampleNext");await ready("sampleKeep");
      assert(!seen.has(await number()));
      await click("modalX");
      assert.match(await el("autoCount").textContent(),/309 条/);
      await click("undo");
      assert.match(await el("autoCount").textContent(),/310 条/);
      if(!await el("sampleCheck").isVisible())await click("reviewAuto");
      await click("sampleCheck");await ready("sampleKeep");
      assert.match(await el("modalContent").innerText(),/重新抽样/);
      await click("modalX");
      console.log("inspection",width,"population",report.population,"withdrawal and undo verified");
    }catch(e){
      await capture("failure");
      console.log("UI errors",errors,await el("toast").textContent());
      throw e;
    }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
