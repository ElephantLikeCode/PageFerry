import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import fs from "node:fs";

const root=new URL("../",import.meta.url),browser=await chromium.launch({headless:true,
  channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const folder=fileURLToPath(new URL("qa/folio-slips/",root));
fs.mkdirSync(folder,{recursive:true});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width===1360?920:835}});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>errors.push(e.message.slice(0,140)));
    ctx.on("request",req=>{if(/^https?:/.test(req.url()))errors.push(req.url().slice(0,66))});
    const verify=async()=>{
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        ".slipItem,.slipCopy,.slipHead,.slipQuote,.slipNote,.slipDesk,#modalContent,#modalActions,#indexFilters,#slipLaunch")]
        .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth]));
      assert.deepEqual(overflow,[],width+" px");
    };
    const reopen=async()=>{
      await $("overview").click();
      await page.locator('#indexFilters [data-slice="wrap"]').click();
      await $("openCutDesk").waitFor();await verify();
      await $("openCutDesk").click();
    };
    await page.goto(new URL("dist/PageFerry-Folio.html#slips",root).href);
    await $("slipExit").waitFor();
    const count=async n=>assert.equal(await $("trackN").textContent(),String(n));
    await count(0);assert.equal(await $("total").textContent(),"3");
    const list=page.locator(".slipItem"),boxes=page.locator(".slipPick"),edited=list.last();
    assert.equal(await list.count(),3);
    assert.equal(await boxes.count(),2);
    assert.equal(await edited.locator("input").count(),0);
    assert.equal(await page.locator(".slipList input:checked").count(),0);
    assert(await $("slipSave").isDisabled());
    assert.match(await edited.innerText(),/前文有改动/);
    const marks=(await edited.locator(".slipCopy mark").allTextContents()).join(" ");
    assert.match(marks,/example/);assert(!/voyage|across|inlet/.test(marks));
    await verify();
    await page.screenshot({path:folder+"slips-"+width+".png"});
    await $("slipAll").check();
    await boxes.nth(1).uncheck();
    assert(await $("slipAll").evaluate(x=>x.indeterminate));
    assert.match(await $("slipSave").innerText(),/1 条/);
    assert(await edited.locator("button").isDisabled());
    await $("slipExit").click();
    await count(0);
    await reopen();
    assert(await $("slipSave").isDisabled());
    await edited.locator("button").click();
    await count(0);
    assert.match(await $("focus").innerText(),/measure|举例/);
    await reopen();
    await $("slipAll").check();
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    await count(0);
    await reopen();
    assert(await $("slipSave").isDisabled());
    await $("slipAll").check();
    await $("slipSave").click();
    await count(2);
    await reopen();
    assert.equal(await list.count(),1);
    assert.equal(await boxes.count(),0);
    assert.equal(await $("slipSave").count(),0);
    await $("slipExit").click();
    await $("undo").click();
    await count(0);
    await reopen();
    await boxes.first().check();await boxes.last().check();
    await $("slipSave").click();
    await count(2);
    await page.evaluate(()=>{location.hash="slips-closed"});
    await page.evaluate(()=>{location.hash="slips"});
    await verify();
    await count(2);
    await $("exportBtn").click();
    const pending=page.waitForEvent("download");
    await $("savePDF").click();
    const pdf=await PDFDocument.load(fs.readFileSync(await (await pending).path()));
    const notes=pdf.getPages()[0].node.Annots();
    assert.equal(notes.size(),2);
    const texts=[0,1].map(i=>{
      const obj=pdf.context.lookup(notes.get(i));
      assert.equal(obj.get(PDFName.of("Subtype")).toString(),"/Highlight");
      assert.equal(obj.get(PDFName.of("QuadPoints")).size(),8);
      return obj.get(PDFName.of("Contents")).decodeText();
    });
    assert.deepEqual(texts.sort(),["把水印和馆藏目录里的图样对照。","核对照片顺序，保留封套上的编号。"].sort());
    assert.deepEqual(errors,[]);
    console.log(width,"checked nearby text, cancel, undo, blocked edit and PDF output.");
    await ctx.close();
  }
}finally{await browser.close()}
