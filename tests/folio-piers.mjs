// Exercise both the direct link and the example menu in fresh offline contexts.
// Readers must be able to compare locations and cancel without recording a choice.
import {strict as assert} from "node:assert";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import {piers,pierNote} from "../tools/folio-piers.mjs";

const root=new URL("../",import.meta.url);
const app=new URL("dist/index.html",root);
const dir=fileURLToPath(new URL("qa/folio-piers/",root));
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+"before.pdf",await piers(false));
fs.writeFileSync(dir+"after.pdf",await piers(true));
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  for(const width of [375,1360,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",
      viewport:{width,height:width>380?865:720}});
    ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    page.on("pageerror",err=>{console.error(err);errors.push(err.message)});
    page.setDefaultTimeout(12000);
    const snap=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:dir+name+"-"+width+".png"});
      assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        "#modal,#modalContent,.quoteTools,#hits,[data-quote-hit],.manualTools,#otherSamples"
      )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
      assert.deepEqual(errors,[]);
    };
    if(width===375||width===768)await page.goto(app.href+"#piers");
    else{
      await page.goto(app.href);
      await $("moreSamples").click();
      await snap("index");
      await page.locator("#otherSamples button").filter({hasText:"两座栈桥"}).click();
    }
    await $("work").waitFor();
    await $("findSource").waitFor();
    await snap("read");
    const choices=page.locator("#hits [data-quote-hit]");
    const results=await choices.allTextContents();
    console.log(width,results);
    assert.equal(results.length,2);
    assert.match(results[1],/保留 long-term.*拼回 recalibration/);
    assert.equal(await choices.last().locator("mark").textContent(),"long-↵term drift in the tide gauge after recalibra-↵tion");
    assert(await $("hits").evaluate(el=>el.lastElementChild.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1));
    assert.match(results[0],/West Pier/);
    assert.match(results[1],/断词和连字符.*East Pier/);
    assert.match(await $("positionText").textContent(),/旧笔记.*东栈桥/);
    assert.equal(await $("trackN").textContent(),"0");
    assert(await $("usePick").isDisabled());
    await choices.first().click();
    await page.waitForFunction(()=>!document.getElementById("usePick").disabled);
    await $("findSource").click();
    assert.equal(await $("trackN").textContent(),"0");
    assert(await $("usePick").isDisabled());
    await choices.last().click();
    await page.waitForFunction(()=>!document.getElementById("usePick").disabled);
    await snap("choose");
    await $("usePick").click();
    assert.equal(await $("trackN").textContent(),"0");
    await $("keep").click();
    await $("exportBtn").click();
    const offer=page.waitForEvent("download");
    await $("savePDF").click();
    const copy=dir+width+".pdf";
    await(await offer).saveAs(copy);
    const pdf=await PDFDocument.load(fs.readFileSync(copy));
    const marks=pdf.getPage(0).node.Annots().asArray().map(r=>pdf.context.lookup(r))
      .filter(m=>String(m.get(PDFName.of("Subtype")))==="/Highlight");
    assert.equal(marks.length,1);
    assert.equal(marks[0].get(PDFName.of("Contents")).decodeText(),pierNote);
    const quad=marks[0].get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber());
    assert.equal(quad.length,24);
    for(let i=0;i<3;i++)assert(Math.abs(quad[8*i+1]-(203-20*i))<16);
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
}finally{await browser.close()}
