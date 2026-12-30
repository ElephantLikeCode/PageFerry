// Exercise both the direct link and the example menu in fresh offline contexts.
// Readers must be able to compare locations and cancel without recording a choice.
import {strict as assert} from "node:assert";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import {reviews,reviewNote} from "../tools/folio-reviews.mjs";

const root=new URL("../",import.meta.url);
const app=new URL("dist/index.html",root);
const dir=fileURLToPath(new URL("qa/folio-reviews/",root));
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+"before.pdf",await reviews(false));
fs.writeFileSync(dir+"after.pdf",await reviews(true));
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
        "#modal,#modalContent,.placeEntry,.sectionTrail,.sectionPair,.sectionPair dd,#otherSamples"
      )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
      assert.deepEqual(errors,[]);
    };
    if(width===375||width===320)await page.goto(app.href+"#reviews");
    else{
      await page.goto(app.href);
      await $("moreSamples").click();
      await snap("index");
      await page.locator("#otherSamples button").filter({hasText:"审稿与回复"}).click();
    }
    await $("work").waitFor();
    await $("backPlaces").waitFor();
    const saved=()=>$("trackN").textContent();
    const option=i=>page.locator('button[data-alt="'+i+'"]');
    const titles=page.locator(".placeMeta .sectionTrail");
    const pair=page.locator(".sectionPair");
    const reviewer="Reviewer #1 (Public review):",reply="Author response:";
    assert.deepEqual(await titles.allTextContents(),
      [reviewer,reviewer,reply].map(x=>"同页上文　"+x));
    assert.match(await page.locator(".passageIntro").innerText(),/标题不同/);
    assert.equal(await pair.isVisible(),width<=630);
    if(width<=630){
      assert.deepEqual(await pair.locator("dt").allTextContents(),["第 2 页","第 1 页"]);
      assert.deepEqual(await pair.locator("dd").allTextContents(),[reviewer,reply]);
      assert(await pair.evaluate(el=>el.getBoundingClientRect().bottom<=
        document.getElementById("modalContent").getBoundingClientRect().bottom));
    }
    await snap("places");
    assert.equal(await saved(),"0");
    await $("backPlaces").click();
    for(const i of [0,1])assert.equal(await option(i).getAttribute("aria-pressed"),"false");
    await $("seePlaces").click();
    await page.locator("button[data-visit='1']").click();
    assert.equal(await option(1).getAttribute("aria-pressed"),"true");
    assert.equal(await saved(),"0");
    await $("seePlaces").click();
    assert.equal(await titles.count(),3);
    await page.locator("button[data-visit='0']").click();
    assert.equal(await option(0).getAttribute("aria-pressed"),"true");
    assert.equal(await saved(),"0");
    await snap("original");
    await $("keep").click();
    assert.equal(await saved(),"1");
    await $("exportBtn").click();
    const offer=page.waitForEvent("download");
    await $("savePDF").click();
    const copy=dir+width+".pdf";
    await(await offer).saveAs(copy);
    const pdf=await PDFDocument.load(fs.readFileSync(copy));
    assert.equal(pdf.getPageCount(),2);
    assert.equal(pdf.getPage(0).node.Annots()?.size()??0,0);
    const notes=pdf.getPage(1).node.Annots().asArray().map(r=>pdf.context.lookup(r));
    assert.equal(notes.length,1);
    assert.equal(String(notes[0].get(PDFName.of("Subtype"))),"/Highlight");
    assert.equal(notes[0].get(PDFName.of("Contents")).decodeText(),reviewNote);
    const quad=notes[0].get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber());
    assert.equal(quad.length,8);
    assert(quad[5]>252&&quad[1]<284&&quad[5]<265&&quad[1]>266);
    assert.deepEqual(errors,[]);
    console.log(width,"only the review on page 2 was marked");
    await ctx.close();
  }
}finally{await browser.close()}
