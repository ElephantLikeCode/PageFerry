import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import fs from "node:fs";

const root=new URL("../",import.meta.url),browser=await chromium.launch({headless:true,
  channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const folder=fileURLToPath(new URL("qa/folio-together/",root));
fs.mkdirSync(folder,{recursive:true});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width===1360?920:835}});
    const page=await ctx.newPage(),$=id=>page.locator("#"+id);
    page.setDefaultTimeout(12000);
    page.on("pageerror",e=>errors.push(e.message.slice(0,140)));
    ctx.on("request",req=>{if(/^https?:/.test(req.url()))errors.push(req.url().slice(0,66))});
    const verify=async()=>{
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        ".pageRows li,.pageAll,.pairPage,.folioNote,.pageReview,#modalContent,#modalActions")]
        .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth]));
      assert.deepEqual(overflow,[],width+" px");
    };
    await page.goto(new URL("dist/PageFerry-Folio.html#together",root).href);
    await $("pageReview").waitFor();
    const count=async n=>assert.equal(await $("trackN").textContent(),String(n));
    await count(0);assert.equal(await $("total").textContent(),"4");
    assert.match(await $("pageReview").innerText(),/3 条/);
    await verify();
    await $("pageReview").click();
    const list=page.locator(".pageRows li"),boxes=page.locator(".pageRows .pickReview");
    assert.equal(await boxes.count(),3);
    assert.equal(await page.locator(".pageRows input:checked").count(),0);
    assert(await $("confirmPage").isDisabled());
    assert.deepEqual(await page.locator(".pairPage mark").allTextContents(),["NORTH","2023","SOUTH","2024"]);
    assert(!/fifteen|thirty/.test(await $("modalContent").innerText()));
    await verify();
    await $("choosePage").check();
    await boxes.nth(1).uncheck();
    assert(await $("choosePage").evaluate(x=>x.indeterminate));
    assert.match(await $("confirmPage").innerText(),/2 条/);
    await $("modalContent").evaluate(x=>{x.scrollTop=0});
    await page.screenshot({path:folder+"page-"+width+".png"});
    await list.nth(1).locator("button").click();
    await count(0);
    assert.match(await $("focus").innerText(),/tide gauge/);
    await $("pageReview").click();
    await $("choosePage").check();
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    await count(0);
    await $("pageReview").click();
    assert(await $("confirmPage").isDisabled());
    await $("choosePage").check();
    await $("confirmPage").click();
    await count(3);
    assert.equal(await $("pageReview").count(),0);
    await $("undo").click();
    await count(0);
    await $("pageReview").waitFor();
    if(width===1360){
      await $("listSearch").fill("方法栏");
      await page.waitForFunction(()=>document.getElementById("pageReview")?.textContent.includes("2 条"));
      await $("pageReview").click();
      assert.equal(await boxes.count(),2);
      assert(!/北码头/.test(await $("modalContent").innerText()));
      await $("choosePage").check();
    }else{
      await $("pageReview").click();
      await boxes.first().check();await boxes.last().check();
    }
    await $("confirmPage").click();
    await count(2);
    await verify();
    await $("exportBtn").click();
    const pending=page.waitForEvent("download");
    await $("savePDF").click();
    const pdf=await PDFDocument.load(fs.readFileSync(await (await pending).path()));
    const marks=pdf.getPages()[0].node.Annots();
    assert.equal(marks.size(),2);
    const texts=[0,1].map(i=>{
      const obj=pdf.context.lookup(marks.get(i));
      assert.equal(obj.get(PDFName.of("Subtype")).toString(),"/Highlight");
      assert.equal(obj.get(PDFName.of("QuadPoints")).size(),8);
      return obj.get(PDFName.of("Contents")).decodeText();
    });
    assert.deepEqual(texts.sort(),["方法栏补上双人复核。","方法栏注明保留原记录。"].sort());
    assert.deepEqual(errors,[]);
    console.log(width,"compared, cancelled, approved, reverted and exported only the two checked notes.");
    await ctx.close();
  }
}finally{await browser.close()}
