// Check direct pointer and keyboard navigation through real PDF rendering.
import {chromium}from "playwright";
import path from "node:path";
import fs from "node:fs";
import {pathToFileURL}from "node:url";
import assert from "node:assert/strict";
const uri=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry.html")).href;
const target=path.resolve("qa",process.argv[3]||"ink");
fs.mkdirSync(target,{recursive:true});
const browser=await chromium.launch({headless:true,channel:"chrome"});
try{
 for(const [width,height]of [[1360,880],[375,812],[320,568],[768,1024]]){
  const page=await browser.newPage({offline:true,viewport:{width,height},locale:"zh-CN",hasTouch:width<500});
  const errors=[];page.setDefaultTimeout(13000);
  page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  const $=n=>page.locator("#"+n);
  const edits=page.locator("#readingPairs mark[role=button]");
  const check=async label=>{
    const active=page.locator('#printedChanges button[aria-pressed="true"]');
    await active.waitFor();
    assert.equal((await active.innerText()).trim(),label);
    assert.equal(await active.evaluate(b=>document.activeElement===b),true);
    assert.equal(await $("traceStatus").isVisible(),false);
    assert.equal(await $("compareSheets").getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator('#spreadPair canvas[data-ready="yes"]').count(),2);
    assert.equal(await $("trackN").textContent(),"0");
    assert.equal(await $("modalContent").evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
  };
  try{
    await page.goto(uri+"#harbour");await edits.first().waitFor();
    assert.equal(await edits.count(),2);
    if(width<500)await edits.first().tap();else await edits.first().click();
    await check("southern → northern");
    await page.screenshot({path:path.join(target,width+"-figure.png")});
    await $("returnExcerpt").click();await edits.nth(1).press("Enter");
    await check("southern → northern");
    await $("nextReading").click();await edits.first().press("Space");
    await check("makes it clear → does not establish");
    await page.screenshot({path:path.join(target,width+"-qualifier.png")});
    await $("nextReading").click();assert.equal(await edits.count(),0);
    await $("nextReading").click();
    await edits.first().click();await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    assert.equal(await $("trackN").textContent(),"0");
    await $("readComparison").click();await edits.first().waitFor();
    assert.equal(await $("comparePaper").isVisible(),false);
    assert.deepEqual(errors,[]);console.log(width,"pointer, keyboard, navigation and close checked");
  }catch(e){console.log(width,errors);await page.screenshot({path:path.join(target,width+"-issue.png")});throw e}
  finally{await page.close()}
 }
}finally{await browser.close()}
