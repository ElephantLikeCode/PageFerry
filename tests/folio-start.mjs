// Use the same start page as the ZIP. Exercise the visible controls,
// including a return to the start page without replacing a selected PDF.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {equation} from "../tools/folio-equation.mjs";

const app=new URL("../dist/index.html",import.meta.url);
const out=fileURLToPath(new URL("../qa/folio-start/",import.meta.url));
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
const pdf={name:"chosen.pdf",mimeType:"application/pdf",buffer:await equation("source")};
try{
  for(const width of [375,1360,320,768]){
    const context=await browser.newContext({
      offline:true,locale:"zh-CN",viewport:{width,height:width>800?860:825}
    });
    const page=await context.newPage(), $=id=>page.locator("#"+id);
    page.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
    page.setDefaultTimeout(15000);
    context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
    const snap=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        "#folioExamples,.sampleIndex,.homefoot,#modal,#modalContent,#otherSamples,.placeEntry"
      )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1)
        .map(n=>n.id||n.className)),[],name);
      assert.deepEqual(errors,[]);
      await page.screenshot({path:out+name+"-"+width+".png",fullPage:name==="home"});
    };
    await page.goto(app.href);
    await $("formulaDemo").waitFor();
    assert.equal(await page.locator("#folioExamples button:visible").count(),5);
    assert.equal(await $("studyIndex").getAttribute("href"),"evidence.html");
    await snap("home");
    await $("help").click();
    assert.match(await $("modalContent").textContent(),/文字重复时.*也可能选错/);
    await $("modalX").click();
    await $("readingMode").click();
    assert(!await $("folioExamples").isVisible());
    assert(await $("deskDemo").isVisible());
    await $("transferMode").click();
    await $("fileA").setInputFiles(pdf);
    await $("folioExamples").waitFor({state:"hidden"});
    assert(!await $("deskDemo").isVisible());
    await page.goto(app.href+"#formula");
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert(await $("removeA").isVisible());
    assert.equal(await $("nameA").innerText(),"chosen.pdf");
    assert(!await $("work").isVisible());
    if(width===375||width===1360){
      await $("fileB").setInputFiles({...pdf,name:"second.pdf",buffer:await equation("same")});
      await $("start").click();
      await $("work").waitFor();
      assert.match(await $("topName").textContent(),/second\.pdf/);
      assert(!await $("sampleFlag").isVisible());
      await $("restart").click();
      await $("removeB").click();
    }
    await $("removeA").click();
    await $("moreSamples").click();
    const samples=page.locator("#otherSamples button");
    assert.equal(await samples.count(),11);
    assert.equal(await samples.filter({hasText:"港湾来信"}).count(),1);
    await snap("index");
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    await $("panelsDemo").click();
    await $("backPlaces").waitFor();
    assert.match(await page.locator(".passageIntro").textContent(),/原批注靠近 \(A\)/);
    assert.equal(await page.locator(".placeEntry").count(),3);
    await snap("captions");
    await $("backPlaces").click();
    await $("restart").click();
    await $("formulaDemo").click();
    await $("tryWindow").waitFor();
    assert(await $("usePick").isDisabled());
    assert.equal(await $("trackN").textContent(),"0");
    await snap("formula");
    await $("modalX").click();
    await $("restart").click();
    await $("slipsDemo").click();
    await $("slipExit").waitFor();
    await snap("breaks");
    await $("slipExit").click();
    await $("restart").click();
    await $("replyDemo").click();
    await $("seePlaces").waitFor();
    assert.equal(await $("trackN").textContent(),"0");
    await $("restart").click();

    for(const i of (width===375||width===1360?[0,1,2,3,4]:[0])){
      await $("moreSamples").click();
      await page.locator("#otherSamples button").nth(i).click();
      await $("work").waitFor();
      const total=await $("total").textContent();
      const name=await $("topName").textContent();
      assert.equal(total,["4","1","4","12","6"][i]);
      assert(name.startsWith(["码头调查","岩岸小志","野外观察簿","风铃街服务指南","潮汐岛观察手册"][i]));
      console.log(width,i,name,total);
      if(i===0){
        await $("pageReview").click();
        assert.equal(await page.locator(".pageRows li").count(),3);
        assert.equal(await $("trackN").textContent(),"0");
        await $("modalX").click();
      }
      await $("restart").click();
      await $("moreSamples").waitFor();
      assert.deepEqual(errors,[]);
    }
    await context.close();
  }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
