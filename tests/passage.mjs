// Offline interaction with the embedded example and final exported document.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const dest=path.resolve("qa/passage");
fs.mkdirSync(dest,{recursive:true});
const file=x=>path.join(dest,x);
await run(async page=>{
  const $=id=>page.locator("#"+id);
  const shot=id=>page.screenshot({path:file(id+".png"),animations:"disabled",fullPage:true});
  const fits=async id=>{
    const delta=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(delta<=1,id+" overflow "+delta);
    const scroll=await $("focus").evaluate(v=>v.scrollWidth-v.clientWidth);
    assert.ok(scroll<=2,id+" inside "+scroll);
  };
  try{
    for(const width of [320,360,375,390,430,640,810,820,1024,1280,1440]){
      await page.setViewportSize({width,height:width>800?900:844});
      const metrics=await page.locator(".sampleIndex button").evaluateAll(a=>a.map(x=>[x.offsetTop,x.offsetWidth]));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      console.log("samples",width,metrics.map(t=>t[0]).join(","));
    }
    for(const [mode,width,height]of [["desk",1368,895],["phone",375,812]]){
      await page.setViewportSize({width,height});
      await shot(mode+"-start");
      await $("passageDemo").click();
      await $("work").waitFor();
      const tab=i=>page.locator('[data-half="'+i+'"]');
      await tab(1).waitFor();
      const excerpt=await $("focus").innerText();
      assert.match(excerpt,/深度/);
      assert.match(excerpt,/盐度/);
      assert.doesNotMatch(excerpt,/甲池|乙池/);
      assert.equal(await $("trackN").textContent(),"0");
      await fits(mode);await shot(mode+"-diff");
      await tab(1).click();
      assert.equal(await $("passageView").getAttribute("aria-pressed"),"true");
      await page.locator("#canvasnew[data-ready]").waitFor();
      await fits(mode);await shot(mode+"-tail");
      await tab(0).click();
      await page.locator("#canvasnew[data-ready]").waitFor();
      await $("keep").click();await $("exportBtn").click();
      await $("proof").click();await page.locator("#fullCanvas[data-ready]").waitFor();
      const next=page.waitForEvent("download");
      await $("proofSave").click();
      await (await next).saveAs(file(mode+".pdf"));
      await $("again").waitFor();await $("modalX").click();
      await $("restart").click();
      if(await page.locator("#modal[open]").count())await page.locator("#modalActions .danger").click();
      await $("home").waitFor();
    }
  }catch(e){await shot("failure");throw e}
},{qa:false});
