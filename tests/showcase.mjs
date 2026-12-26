// Optional historical comparison. Pass the archived 0.1 and 0.2 HTML files.
// Counts the scripted route for each task; not a timing or preference study.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import fs from "node:fs";
if(!process.argv[3])throw Error("Usage: node tests/showcase.mjs version-01.html version-02.html");
const after=pathToFileURL(path.resolve(process.argv[3])).href;
const before=process.argv[2]&&pathToFileURL(path.resolve(process.argv[2])).href;
const directory="qa/showcase";
fs.mkdirSync(directory,{recursive:true});
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const report=[];
try{
 for(const old of before?[true,false]:[false]){
  const trouble=[];
  const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1440,height:900}});
  const page=await ctx.newPage();
  const file=old?before:after;
  page.on("pageerror",e=>trouble.push(e.message));
  ctx.on("request",r=>{if(/^https?:/.test(r.url()))trouble.push(r.url())});
  page.setDefaultTimeout(18000);
  const sel=name=>page.locator(name[0]==="."||name[0]==="["?name:"#"+name);
  let clicks=[];
  const tap=async name=>{await sel(name).click();clicks.push(name)};
  const shot=async name=>{
    await page.mouse.move(0,0);await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:directory+"/"+(old?"v01-":"")+name+".png",animations:"disabled"});
  };
  async function open(width=1440,height=900){
    await page.setViewportSize({width,height});await page.goto(file);clicks=[];
  }
  const ready=async()=>{
    await page.waitForFunction(()=>["old","new"].every(k=>document.getElementById("canvas"+k)?.width>300));
    if(!old)await page.waitForFunction(()=>["old","new"].every(k=>document.getElementById("canvas"+k)?.dataset.ready));
    else await page.waitForTimeout(400);
  };
  async function workbook(){
    if(old)await tap("help");
    await tap("deskDemo");await page.waitForFunction(()=>document.querySelector(".listItem.active")?.dataset.row==="7");
    await ready();
    if(old)await tap(".support summary");
    assert.ok(await sel(".witness").isVisible());
    assert.ok((await sel(".witness").innerText()).includes("申诉"));
  }
  async function visible(){
    return page.evaluate(()=>{
      const focus=document.getElementById("focus").getBoundingClientRect();
      const limit=Math.min(document.getElementById("decision").getBoundingClientRect().top,innerHeight,focus.bottom);
      const ok=s=>Array.from(document.querySelectorAll(s)).every(el=>{
        const box=el.getBoundingClientRect();
        return box.height>0&&box.top>=Math.max(focus.top,0)-1&&box.bottom<=limit+1;
      });
      return {quotes:ok(".excerpt"),anchors:ok(".witness"),choices:ok(".pickAlt"),note:ok(".note p")};
    });
  }
  await open();await shot("home");await workbook();
  const entry=clicks.slice();
  clicks=[];
  await shot("decision");
  if(!old){
    await tap("spreadView");await ready();
    assert.ok(await sel("canvasnew").isVisible()&&await sel("canvasold").isVisible());
    await shot("spread");
  }else{
    for(const k of ["old","new"]){
      if(k==="new")await tap("modalX");
      await tap("zoom"+k);await sel("fullCanvas").waitFor();
      await page.waitForFunction(()=>document.getElementById("fullCanvas")?.width>300);
    }
  }
  const full=clicks.slice();
  await open(1280,720);await workbook();await shot("laptop");
  const laptop=await visible();
  await open(390,844);await shot("mobile-home");await workbook();
  await shot("mobile-paper");if(!old)await tap("textView");await shot("mobile");
  const phone=await visible();
  await open(1366,830);await tap("demo");await ready();
  await shot("reading");await tap("next");await ready();await shot("context");
  await tap("restart");
  if(!old)await tap("readingMode");
  await sel("fileA").setInputFiles(path.resolve("examples/before.pdf"));
  await tap(old?"scan":"start");await sel("scanQuery").waitFor();await shot("inventory");await tap("modalX");
  await open(1366,830);await tap("demo");await ready();await tap("batch");await tap("applyBatch");await tap("exportBtn");
  await shot("export");
  const downloaded=page.waitForEvent("download");await tap("report");
  const f=path.resolve(directory,(old?"v01-":"")+"report.html");
  await (await downloaded).saveAs(f);
  const p=await ctx.newPage();await p.goto(pathToFileURL(f).href);
  assert.equal(await p.locator("article").count(),6);
  await p.screenshot({path:directory+"/"+(old?"v01-":"")+"report.png"});
  await ctx.close();
  assert.deepEqual(trouble,[]);
  report.push({version:old?"0.1":"0.2",entry,full,laptop,phone});
 }
}finally{await browser.close()}
fs.writeFileSync(directory+"/metrics.json",JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
