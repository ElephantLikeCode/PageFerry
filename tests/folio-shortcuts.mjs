// These entry points use generated documents only. A new fragment
// must never replace an open comparison or change a user's decisions.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import fs from "node:fs";

const app=new URL("../dist/PageFerry-Folio.html",import.meta.url);
const out=fileURLToPath(new URL("../qa/folio-shortcuts/",import.meta.url));
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width===1360?920:835}});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    page.setDefaultTimeout(18000);
    page.on("pageerror",e=>errors.push(e.message.slice(0,160)));
    ctx.on("request",req=>{if(/^https?:/.test(req.url()))errors.push(req.url().slice(0,70))});
    async function check(label){
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        "#studyFoot,#studyFoot nav,.folioNote,.breakReading,.pageReview")]
        .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth]));
      await page.screenshot({path:out+label+"-"+width+".png",fullPage:label==="home"});
      assert.deepEqual(overflow,[],label+" "+width);
      assert.deepEqual(errors,[]);
    }
    await page.goto(app.href);
    await $("pageExample").waitFor();
    assert.equal(await $("studyIndex").getAttribute("href"),"evidence.html");
    await check("home");
    await $("pageExample").click();
    await $("pageReview").waitFor();
    assert.equal(await $("total").textContent(),"4");
    await page.goto(app.href+"#break");
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.equal(await $("total").textContent(),"4");
    assert.equal(await $("trackN").textContent(),"0");
    await page.reload();
    await page.locator(".breakReading").waitFor();
    assert.equal(await $("total").textContent(),"5");
    assert.deepEqual(await page.locator(".breakReading bdi").allTextContents(),["calibration","calibra-↵tion"]);
    assert.match(await $("autoCount").textContent(),/迁移 3 条，待核对 2 条/);
    await check("break");
    await $("next").click();
    await page.locator(".changedNumber").waitFor();
    assert.deepEqual(await page.locator(".excerpt mark").allTextContents(),["3.2","5.2"]);
    await ctx.close();
    console.log("Offline shortcuts",width);
  }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
