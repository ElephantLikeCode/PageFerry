import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const preview=process.argv.includes("--preview");
const root=new URL("../",import.meta.url);
const file=new URL(preview?"qa/PageFerry-Review.html":"dist/PageFerry-Folio.html",root);
const dir=fileURLToPath(new URL("qa/folio-locate/",root));
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const issues=[];
try{
  for(const width of [1360,375,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width>1000?920:835}});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    ctx.on("request",r=>{if(/^https?:/.test(r.url()))issues.push("network")});
    page.on("pageerror",e=>{issues.push(e.message.slice(0,140));console.log("page error",issues.at(-1))});
    page.setDefaultTimeout(30000);
    await page.goto(file.href+"#reply");
    await $("work").waitFor();
    const initial=await $("autoCount").innerText();
    const original=page.locator('button[data-alt="0"]');
    await $("findAnother").click();
    await $("findSource").click();
    const hits=page.locator("#hits [data-quote-hit]");
    assert.equal(await hits.count(),2);
    assert(await $("usePick").isDisabled());
    assert.match(await $("positionText").innerText(),/2 处/);
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#modal,#modalContent,.quoteTools,#hits,[data-quote-hit],.findBar,.finder,.manualTools"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.id,e.scrollWidth-e.clientWidth])),[]);
    await page.screenshot({path:dir+"search-"+width+".png"});
    await hits.first().click();
    await page.waitForFunction(()=>!document.querySelector("#usePick").disabled);
    await $("findSource").click();
    assert(await $("usePick").isDisabled());
    await $("needle").fill("xyz_missing_phrase");
    await $("runSearch").click();
    assert.equal(await hits.count(),0);
    assert(await $("usePick").isDisabled());
    await $("needle").fill("still");
    await $("runSearch").click();
    await page.waitForFunction(()=>!document.querySelector("#usePick").disabled);
    await $("findSource").click();
    assert(await $("usePick").isDisabled());
    await page.keyboard.press("Escape");
    await $("findAnother").waitFor();
    assert.equal(await original.getAttribute("aria-pressed"),"true");
    assert.equal(await $("autoCount").innerText(),initial);
    await $("findAnother").click();
    await $("findSource").click();
    await hits.first().click();
    await $("usePick").click();
    assert.equal(await $("autoCount").innerText(),initial);
    assert(await $("keep").isEnabled());
    await $("undo").click();
    assert.equal(await original.getAttribute("aria-pressed"),"true");
    assert.deepEqual(issues,[]);
    await ctx.close();
    console.log(width,"search, preview, reset, cancel, use, undo");
  }
}finally{await browser.close()}
