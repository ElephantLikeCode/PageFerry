// A repeated figure caption must remain visible without changing picks.
import {panels} from "../tools/folio-panels.mjs";
import {chromium} from "playwright";
import {PDFDocument, PDFName} from "pdf-lib";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const file=new URL("../dist/current/PageFerry-Folio.html",import.meta.url);
const folder=fileURLToPath(new URL("../qa/folio-panels/",import.meta.url));
fs.mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width>800?940:828}});
    const page=await context.newPage(),$=id=>page.locator("#"+id);
    page.setDefaultTimeout(35000);
    page.on("pageerror",e=>errors.push(e.message));
    context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
    await page.goto(file.href+"#panels");
    await $("work").waitFor();
    await $("seePlaces").waitFor();
    const before=await $("autoCount").innerText();
    const option=i=>page.locator('button[data-alt="'+i+'"]');
    assert.equal(await option(0).getAttribute("aria-pressed"),"true");
    await $("overview").click();
    await page.locator('button[data-slice="repeats"]').click();
    const entries=page.locator("#indexRows [data-jump]");
    assert.equal(await entries.count(),1);
    await entries.first().click();
    await $("seePlaces").click();
    await $("backPlaces").waitFor();
    assert.match(await page.locator(".passageIntro").innerText(),/原批注靠近 \(A\)/);
    assert.equal(await page.locator(".placeEntry").count(),3);
    assert.deepEqual(await page.locator(".placeSentence strong").allTextContents(),Array(3).fill("tide line"));
    const hints=await page.locator(".passageContext").allTextContents();
    assert.equal(hints.length,2);
    assert.match(hints[0],/前 216 字相同.*后 129 字相同/);
    assert.match(hints[1],/前 46 字相同.*后 87 字相同/);
    const widthIssue=await page.evaluate(()=>Math.max(...[document.documentElement,
      ...document.querySelectorAll("#modalContent,.placeSentence,.placeEntry,.passageContext,.passageIntro")].
      map(el=>el.scrollWidth-el.clientWidth)));
    assert(widthIssue<=1);
    assert.equal(await $("modalContent").evaluate(el=>el.scrollTop),0);
    await page.screenshot({path:folder+"panels-"+width+".png"});
    await $("backPlaces").click();
    assert.equal(await $("autoCount").innerText(),before);
    await $("seePlaces").click();
    await page.locator("button[data-visit='1']").click();
    assert.equal(await option(1).getAttribute("aria-pressed"),"true");
    assert.equal(await $("autoCount").innerText(),before);
    await $("undo").click();
    assert.equal(await option(0).getAttribute("aria-pressed"),"true");
    await $("keep").click();
    await $("exportBtn").click();
    const download=page.waitForEvent("download");
    await $("savePDF").click();
    const dest=folder+"selected-"+width+".pdf";
    await(await download).saveAs(dest);
    const doc=await PDFDocument.load(fs.readFileSync(dest));
    assert.equal(doc.getPageCount(),1);
    const annotations=doc.getPages()[0].node.Annots();
    assert.equal(annotations.size(),1);
    const note=doc.context.lookup(annotations.get(0));
    assert.match(note.get(PDFName.of("Contents")).decodeText(),/东栈桥 \(A\)/);
    const q=note.get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber());
    assert(q.length===8&&q[5]>420&&q[1]<460,"selected the wrong panel");
    await page.goto(file.href+"?next#reply");
    await $("work").waitFor();
    await $("overview").click();
    assert.equal(await page.locator('button[data-slice="repeats"]').count(),0,"one weak neighbour");
    assert.equal(await page.locator('button[data-slice="places"]').count(),1);
    // The same competing destinations must also be reachable after
    // opting in to automatic transfer. Browsing cannot edit a kept note.
    await page.goto(file.href+"?checked");
    const source=async changed=>({
      name:changed?"revision.pdf":"marked.pdf",mimeType:"application/pdf",buffer:await panels(changed)
    });
    await $("fileA").setInputFiles(await source(false));
    await $("fileB").setInputFiles(await source(true));
    await $("autoSafe").check();
    await $("start").click();
    await $("work").waitFor();
    await $("overview").click();
    await page.locator('button[data-slice="repeats"]').click();
    await page.locator("#indexRows [data-jump]").click();
    await $("seePlaces").waitFor();
    const kept=await $("autoCount").innerText();
    assert.match(kept,/自动迁移 1 条/);
    await $("seePlaces").click();
    await $("returnPlace").waitFor();
    assert.match(await $("modalContent").innerText(),/已迁移 · 位置 1/);
    assert.equal(await page.locator("button[data-visit]").count(),0);
    await page.keyboard.press("Escape");
    assert.equal(await $("autoCount").innerText(),kept);
    await $("seePlaces").click();
    await $("returnPlace").click();
    assert(await $("autoStatus").isHidden());
    assert.equal(await option(0).getAttribute("aria-pressed"),"true");
    await $("undo").click();
    assert.equal(await $("autoCount").innerText(),kept);
    await $("seePlaces").click();
    assert(await $("returnPlace").isVisible());
    await $("backPlaces").click();
    await $("exportBtn").click();
    const saving=page.waitForEvent("download");
    await $("savePDF").click();
    const automatic=folder+"automatic-"+width+".pdf";
    await(await saving).saveAs(automatic);
    const autoDoc=await PDFDocument.load(fs.readFileSync(automatic));
    const saved=autoDoc.getPages()[0].node.Annots();
    assert.equal(saved.size(),1);
    const autoNote=autoDoc.context.lookup(saved.get(0));
    assert.deepEqual(autoNote.get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber()),q);
    await context.close();
    console.log("Compared and exported two captions",width);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
