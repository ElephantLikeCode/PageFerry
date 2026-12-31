// Exercise the same demo PDFs through ordinary file inputs. Swapping
// figure identity or a local qualifier must block the batch. A title
// confirmation should still be separately selectable and reversible.
import {caption}from "../tools/folio-caption.mjs";
import {chromium}from "playwright";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import {pathToFileURL,fileURLToPath}from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),source=path.resolve(process.argv[2]||"dist/PageFerry-Reader.html"),
out=path.join(root,"qa",process.argv[3]||"captions");
const cases=["normal","repeat","rename","number","negation","real-dash","injection","invisible","long","after","far","drift"];
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:"chrome"});
const errors=[];
try{
 for(const width of [1360,375,320,768]){
  for(const mode of (width===1360?cases:["normal"])){
    const stem=path.join(out,width+"-"+mode);
    const page=await browser.newPage({offline:true,viewport:{width,height:width===320?568:842}});
    const $=k=>page.locator("#"+k);
    const count=async()=>Number(await $("trackN").textContent());
    const save=async kind=>{
      await $("exportBtn").click();
      const f=page.waitForEvent("download");
      await $("savePDF").click();
      await(await f).saveAs(stem+"-"+kind+".pdf");await $("again").waitFor();
      await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
    };
    page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
    page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(8800);
    try{
      await page.goto(pathToFileURL(source).href);
      for(let i=0;i<2;i++){
        const bytes=await caption(!!i,"caption-"+mode);
        const dst=stem+"-"+(i?"new":"old")+".pdf";
        fs.writeFileSync(dst,bytes);await $(i?"fileB":"fileA").setInputFiles(dst);
      }
      assert(!await $("autoSafe").isChecked());
      await $("autoSafe").check();await $("start").click();await $("work").waitFor({timeout:24000});
      const n=await count();
      console.log(width,mode,n);
      assert.equal(n,mode==="normal"?1:0);
      assert.equal(await $("total").textContent(),"5");
      if(n)await save('auto');
      await $("overview").click();await $("indexRows").waitFor();
      const filter=page.locator('[data-slice="caption"]');
      if(mode==="drift"){
        // Both caption headings in this fixture move away from their text column.
        assert.equal(await filter.count(),0);
        await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
      }else{
      await filter.click();
      const rows=page.locator('#indexRows [data-jump]');
      const numbers=await rows.evaluateAll(a=>a.map(b=>Number(b.dataset.jump)+1));
      assert(numbers.includes(5));assert(!numbers.some(k=>k<4));
      if(mode==="normal"||mode==="injection"||mode==="far")assert(numbers.includes(4));
      if(mode==="repeat"||mode==="rename")assert(!numbers.includes(4));
      if(mode==="injection"){
        const row=page.locator('#indexRows [data-jump="3"]');
        // The list identifies only the wrap. The changed context belongs to the panel.
        assert.match(await row.innerText(),/obser-↵vations → observations/);
        assert.equal(await row.locator('.indexCue b').count(),0);
        await row.click();await $("readComparison").click();
        assert.equal(await page.locator("#readingPairs b").count(),0);
        assert.match(await $("readingPairs").textContent(),/<b>LOW<\/b>/);
        await $("editionBack").click();
      }else{
        await page.locator('#indexRows [data-jump="4"]').click();
        await $("readComparison").click();
        assert.deepEqual(await page.locator("#readingPairs mark").allInnerTexts(),["southern","northern"]);
        await $("editionBack").click();
      }
      }
      assert.equal(await count(),n);
      await $("compareTitle").click();
      assert.deepEqual((await page.locator("#titleItems b").allTextContents()).map(s=>parseInt(s,10)),[1,3]);
      assert(!await $("titleAll").isChecked());assert(await $("titleApply").isDisabled());
      await $("titleAll").check();await $("titleApply").click();
      assert.equal(await count(),n+2);
      await save("confirmed");await $("undo").click();assert.equal(await count(),n);
      if(n){
        await $("undo").click();assert.equal(await count(),0);
        assert(await $("compareTitle").isVisible());
      }
      assert.deepEqual(errors,[]);
    }catch(error){
      await page.screenshot({path:stem+"-fail.png"});console.log("FAIL",mode,width,errors);throw error;
    }finally{await page.close()}
  }
 }
}finally{await browser.close()}
