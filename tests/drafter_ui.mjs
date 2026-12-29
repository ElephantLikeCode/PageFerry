// Run the actual file picker and PDF download without browser test hooks.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const base=path.resolve("qa/drafter");
const entrance=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry.html")).href;
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  for(const k of ["inset","quarter","digit","flat-twin"]){
    const compact=k==="quarter"||k==="flat-twin";
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",acceptDownloads:true,viewport:compact?{width:390,height:844}:{width:1350,height:910}});
    try{
      const page=await ctx.newPage(),events=[];
      ctx.on("request",r=>{if(/^https?:/i.test(r.url()))events.push("network")});
      page.on("pageerror",e=>events.push(e.message));
      const id=s=>page.locator("#"+s),tap=s=>id(s).click();
      await page.goto(entrance);
      assert(!await page.evaluate(()=>!!window.testing));
      await id("fileA").setInputFiles(path.join(base,"workbench.pdf"));
      await id("fileB").setInputFiles(path.join(base,k+".pdf"));
      await id("autoOption").waitFor();await id("autoSafe").check();
      await tap("start");await id("work").waitFor({timeout:95000});
      const count=Number(await id("trackN").textContent());
      console.log(k,"kept groups",count,events);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);

      const kept=k==="inset"||k==="quarter"?3:2;
      const details=String(kept*6)+" 个标记";
      assert.equal(count,kept);
      assert((await id("autoCount").textContent()).includes(details));
      assert((await id("exportBtn").getAttribute("title")).includes(details));
      if(await id("reviewAuto").isVisible())await tap("reviewAuto");
      await page.waitForFunction(()=>document.getElementById("canvasnew")?.dataset.preview);
      assert.equal(await id("canvasnew").getAttribute("data-preview"),"group");
      const layer=page.locator("#cropnew .ferryMarks");
      assert(await layer.isVisible());
      assert(await layer.evaluate(c=>{
        const el=c.previousElementSibling;
        const a=c.getBoundingClientRect(),b=el.getBoundingClientRect();
        return c.width===el.width&&c.height===el.height&&["left","top","width","height"].every(k=>Math.abs(a[k]-b[k])<.3);
      }));
      await page.screenshot({path:path.join(base,k+".png")});
      const body=await page.locator("body").innerText();
      assert(body.includes(k==="quarter"?"图形随页显示":"图形会跟着整页调整"));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
      await tap("markView");
      assert(!await layer.isVisible());
      await tap("markView");
      assert(await layer.isVisible());
      await tap("cropnew");
      await page.waitForFunction(()=>document.getElementById("fullCanvas")?.dataset.preview==="group");
      await tap("largeMarkView");
      assert.equal(await id("fullCanvas").getAttribute("data-preview"),"paper");
      await tap("enlarge");
      await page.waitForFunction(()=>document.getElementById("fullCanvas")?.dataset.preview==="paper");
      await tap("largeMarkView");
      assert.equal(await id("fullCanvas").getAttribute("data-preview"),"group");
      await page.keyboard.press("Escape");
      await id("modal").waitFor({state:"hidden"});
      await tap("exportBtn");
      assert((await id("modal").textContent()).includes(kept+" 项，共 "+details));
      const file=page.waitForEvent("download");
      await tap("savePDF");
      await(await file).saveAs(path.join(base,k+"-desk.pdf"));
      await id("again").waitFor();
      assert((await id("modal").textContent()).includes(details));
      assert.deepEqual(events,[]);
    }finally{await ctx.close()}
  }
}finally{await browser.close()}
