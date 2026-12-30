import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
const preview=process.argv.includes("--preview");
const root=new URL("../",import.meta.url);
const file=new URL(preview?"qa/PageFerry-Review.html":"dist/PageFerry-Folio.html",root);
const dir=fileURLToPath(new URL("qa/folio-places/",root));
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const issues=[];
try{
  for(const width of [1360,375,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width>1000?920:835}});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    ctx.on("request",r=>{if(/^https?:/.test(r.url()))issues.push("network")});
    page.on("pageerror",e=>{issues.push(e.message.slice(0,140));console.log("page error",issues.at(-1))});
    page.setDefaultTimeout(35000);
    await page.goto(file.href+"#reply");
    await $("work").waitFor();
    await $("seePlaces").waitFor();
    const first=await $("autoCount").innerText();
    const pick=i=>page.locator('button[data-alt="'+i+'"]');
    assert.equal(await pick(0).getAttribute("aria-pressed"),"true");
    await $("seePlaces").click();
    await $("backPlaces").waitFor();
    assert.equal(await $("modalContent").evaluate(el=>el.scrollTop),0);
    assert.equal(await page.locator(".placeEntry").count(),3);
    assert(await page.locator(".placeSentence strong").count()===3);
    assert.match(await $("modalContent").textContent(),/still/);
    assert.match(await $("modalContent").textContent(),/第 2 页/);
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#modal,#modalContent,.placeEntry,.placeMeta,.placeLabel,.placeSentence,#seePlaces,.refine"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className||e.id,e.scrollWidth-e.clientWidth])),[]);
    await page.screenshot({path:dir+"compare-"+width+".png"});
    await $("backPlaces").click();
    assert.equal(await pick(0).getAttribute("aria-pressed"),"true");
    await $("overview").click();
    await page.locator('button[data-slice="places"]').click();
    assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
    await page.locator("#indexRows [data-jump]").click();
    await $("seePlaces").click();
    await page.locator('button[data-visit="1"]').click();
    assert.equal(await pick(1).getAttribute("aria-pressed"),"true");
    assert.equal(await $("autoCount").innerText(),first);
    await $("undo").click();
    assert.equal(await pick(0).getAttribute("aria-pressed"),"true");
    await $("seePlaces").click();
    await page.keyboard.press("Escape");
    assert(await $("modal").isHidden());
    assert.equal(await $("autoCount").innerText(),first);
    await $("keep").click();
    assert.equal(await $("seePlaces").count(),0);
    assert.deepEqual(issues,[]);
    await ctx.close();
    console.log(width,"checked the alternative, cancellation, undo and a confirmed note.");
  }
}finally{await browser.close()}
