// Full local UI and emitted PDF. A switch is not consent to write a
// note, and a page with identical selected text can still be the wrong one.
import {chromium} from "playwright";
import {PDFDocument, PDFName} from "pdf-lib";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const app=new URL("../dist/PageFerry-Folio.html",import.meta.url);
const out=fileURLToPath(new URL("../qa/folio-reply/",import.meta.url));
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const context=await browser.newContext({offline:true,locale:"zh-CN",
      viewport:{width,height:width===1360?876:838}});
    context.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("external request")});
    const page=await context.newPage(), $=id=>page.locator("#"+id);
    page.on("pageerror",e=>errors.push(e.message.slice(0,110)));
    page.setDefaultTimeout(45000);
    const verifyWidth=async()=>{
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[document.documentElement,
        ...document.querySelectorAll(".folioNote,.excerpt,.pickAlt,.sampleIndex,.breakReading")]
        .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className||e.id,e.scrollWidth-e.clientWidth]));
      assert.deepEqual(overflow,[],width+" px");
    };
    if(width===375||width===1360){
      await page.goto(app.href);
      await $("readingMode").click();
      assert(!await $("replyDemo").isVisible());
      await $("transferMode").click();
      await verifyWidth();
      await page.screenshot({path:out+"home-"+width+".png"});
      await $("replyDemo").click();
    }else{
      await page.goto(app.href+"#reply");
    }
    await $("work").waitFor();
    const next=page.locator("#focus button.otherCitation");
    const pick=i=>page.locator('[data-alt="'+i+'"]');
    await next.waitFor();
    assert.match(await page.locator("#focus .folioNote").textContent(), /初稿原话.*still/);
    assert.equal(await $("total").textContent(),"1");
    assert.match(await next.innerText(),/第 2 页/);
    const original=await page.locator(".excerpt mark").allTextContents();
    assert.match(original.join(" "),/still/);
    const firstCount=await $("autoCount").textContent();
    assert.equal(await pick(0).getAttribute("aria-pressed"),"true");
    await verifyWidth();
    await page.screenshot({path:out+"review-"+width+".png"});
    await next.click();
    await next.waitFor();
    assert.match(await page.locator("#focus .folioNote").textContent(), /初稿原话.*still/);
    assert.match(await next.innerText(),/第 1 页/);
    assert.equal(await pick(1).getAttribute("aria-pressed"),"true");
    assert.equal(await $("autoCount").textContent(),firstCount);
    assert.equal(await page.locator(".excerpt mark").count(),0);
    await verifyWidth();
    await page.screenshot({path:out+"reply-"+width+".png"});
    await $("undo").click();
    assert.equal(await pick(0).getAttribute("aria-pressed"),"true");
    await next.click();
    assert.equal(await pick(1).getAttribute("aria-pressed"),"true");
    await $("keep").click();
    assert.equal(await next.count(),0);
    await $("exportBtn").click();
    const pending=page.waitForEvent("download");
    await $("savePDF").click();
    const download=await pending;
    const doc=await PDFDocument.load(fs.readFileSync(await download.path()));
    const pages=doc.getPages();
    assert.equal(pages.length,2);
    assert.equal(pages[0].node.Annots()?.size()??0,0);
    assert.equal(pages[1].node.Annots().size(),1);
    const item=doc.context.lookup(pages[1].node.Annots().get(0));
    assert.equal(item.get(PDFName.of("Subtype")).toString(),"/Highlight");
    assert.match(item.get(PDFName.of("Contents")).decodeText(),/still/);
    assert.equal(item.get(PDFName.of("QuadPoints")).size(),8);
    assert.deepEqual(errors,[]);
    console.log(width,"local example opened, switched, undone, confirmed on page two and reread");
    await context.close();
  }
}finally{await browser.close()}
