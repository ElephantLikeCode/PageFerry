// Chromium touch emulation. Tests gestures, the file chooser and exports.
// It cannot validate a physical phone's local-file or download permissions.
import {chromium} from "playwright";
import {appPath} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const channel=process.env.PAGEFERRY_BROWSER||"chrome";
const browser=await chromium.launch({headless:true,channel});
const errors=[], dir="qa/touch";
fs.mkdirSync(dir,{recursive:true});
try{
  const context=await browser.newContext({
    locale:"zh-CN",isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:true,
    viewport:{width:390,height:844},acceptDownloads:true
  });
  const page=await context.newPage();
  page.on("pageerror",e=>errors.push(e.message));
  context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.setDefaultTimeout(12000);
  const id=k=>page.locator("#"+k),tap=k=>id(k).tap();
  const shot=k=>page.screenshot({path:dir+"/"+k+".png",scale:"css"});
  const bounds=async name=>{
    const result=await page.evaluate(()=>{
      const over=document.documentElement.scrollWidth>innerWidth+1;
      const overlap=[];
      for(const button of document.querySelectorAll("button:not(:disabled)")){
        const r=button.getBoundingClientRect();
        if(r.width===0||r.height===0||getComputedStyle(button).visibility!=="visible")continue;
        // Off-screen rows still have a layout box when their list scrolls.
        let clipped=false;
        for(let p=button.parentElement;p;p=p.parentElement){
          const s=getComputedStyle(p),b=p.getBoundingClientRect();
          if((s.overflowY!=="visible"&&(r.y+r.height/2<b.top||r.y+r.height/2>b.bottom))||
            (s.overflowX!=="visible"&&(r.x+r.width/2<b.left||r.x+r.width/2>b.right)))clipped=true;
        }
        if(clipped)continue;
        if(document.querySelector("dialog[open]")&&!button.closest("dialog"))continue;
        if(r.y<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)continue;
        if(!button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
          overlap.push(button.id||button.className);
      }
      return {over,overlap};
    });
    assert.deepEqual(result.overlap,[],name+" has obscured touch targets");
    assert.ok(!result.over,name+" overflows");
  };
  async function download(key,name){
    const saved=page.waitForEvent("download");
    await tap(key);const file=await saved;
    const out=path.join(dir,name);
    await file.saveAs(out);return fs.readFileSync(out);
  }
  await page.goto(appPath(false));
  await bounds("home");
  const pair=page.waitForEvent("filechooser");await tap("start");
  const picker=await pair;assert.equal(picker.isMultiple(),true);
  await picker.setFiles(["examples/after.pdf","examples/before.pdf"]);
  assert.equal(await id("nameA").textContent(),"after.pdf");
  await tap("swap");assert.equal(await id("nameA").textContent(),"before.pdf");
  await tap("readingMode");await tap("start");
  await id("scanQuery").tap();await id("scanQuery").fill("时钟");
  assert.equal(await page.locator(".scanItem").count(),1);
  const note=await download("scanSave","notes.md");
  assert.ok(note.toString("utf8").includes("旧木箱"));await tap("modalX");
  await tap("transferMode");await tap("start");await id("work").waitFor();
  await tap("openSide");await page.locator('[data-row="1"]').tap();
  await tap("textView");
  await bounds("text");await shot("text");
  await page.locator('[data-alt="1"]').tap();
  assert.equal(await page.locator('[data-alt="1"]').getAttribute("aria-pressed"),"true");
  await tap("undo");
  assert.equal(await page.locator('[data-alt="0"]').getAttribute("aria-pressed"),"true");
  await tap("editNote");await id("noteBody").tap();await id("noteBody").fill("核对过，报名时间改成五天。");
  await page.locator("#modalActions .primary").tap();
  assert.match(await page.locator(".note p").innerText(),/五天/);
  await tap("passageView");await page.locator("#canvasnew[data-ready]").waitFor();
  await page.setViewportSize({width:844,height:390});
  await tap("spreadView");await page.locator("#canvasnew[data-ready]").waitFor();
  await bounds("landscape");await shot("landscape");await tap("zoomold");await id("fullCanvas").waitFor();
  await tap("modalX");
  await page.setViewportSize({width:360,height:740});await tap("keep");
  await tap("openSide");await tap("batch");await tap("applyBatch");await tap("exportBtn");
  await bounds("export");await shot("export");
  const bytes=await download("savePDF","touch-"+channel+".pdf");
  assert.ok(bytes.subarray(0,5).toString()==="%PDF-");
  await id("again").waitFor();
  const report=await download("afterReport","check.html");
  assert.ok(report.toString("utf8").includes("核对过，报名时间改成五天。"));
  assert.deepEqual(errors,[]);
  console.log(channel,"offline touch flow passed. File chooser, exchange, search, notes, candidate undo, landscape, zoom, batch, PDF and report.");
}finally{await browser.close()}
