// Offline companion, embedded downloads and A4 print layout.
import {chromium} from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import {createHash} from "node:crypto";
const dir=path.resolve(process.argv[2]||"dist"),dest="qa/report";
const channel=process.env.PAGEFERRY_BROWSER||"chrome";
const testData=JSON.parse(fs.readFileSync("docs/review04.json","utf8"));
fs.mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({channel,headless:true});
const issues=[];
try{
 const ctx=await browser.newContext({offline:true,acceptDownloads:true,locale:"zh-CN",viewport:{width:1400,height:900}});
 const page=await ctx.newPage();
 page.setDefaultTimeout(16000);
 const q=s=>page.locator(s),id=s=>q("#"+s);
 page.on("pageerror",e=>issues.push(e.message));
 ctx.on("request",req=>{if(/^https?:/.test(req.url()))issues.push(req.url())});
 await page.goto(pathToFileURL(path.join(dir,"PageFerry-review.html")).href);
 await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.src).map(i=>i.decode())));
 assert.equal(await q(".page").count(),6);assert.equal(await q("table").count(),3);
 assert.match(await q("#results tbody").innerText(),/24 \/ 32/);
 const size=async width=>{
   await page.setViewportSize({width,height:width<640?844:920});
   const overflow=await page.evaluate(()=>[...document.querySelectorAll("html,body,main,.page,table,#gallery,figure,.tabs,.links,nav,.focus")]
     .filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1).map(n=>[n.nodeName,n.id,n.className,n.clientWidth,n.scrollWidth]));
   assert.deepEqual(overflow,[],"Overflow at "+width+": "+JSON.stringify(overflow));
 };
 for(const w of [1920,1440,1280,1024,900,810,768,690,661,660,480,430,390,375,360,320]){
   await size(w);
   if([1280,390,320].includes(w)){
     await page.screenshot({path:dest+"/screen-"+w+".png",fullPage:true});
     await page.screenshot({path:dest+"/top-"+w+".png"});
   }
 }
 for(const [set,expected] of [["library","61"],["inbox","52"],["middle","32"],["new_manuals","14"],["fresh","58"]]){
   await q('[data-set="'+set+'"]').click();
   assert.equal(await id("afterTodo").innerText(),"待核对 "+expected+" 条");
   assert.match(await id("sampleTitle").innerText(),new RegExp(expected+" 条"));
   if(set==="middle")assert.match(await id("matched").innerText(),/365 条/);
   await size(320);
 }
 const pictures=new Set();
 for(const view of ["home","mobile-home","laptop","mobile"]){
  for(const v of [1,2,3,4]){
    await q('[data-view="'+view+'"]').click();await q('[data-v="'+v+'"]').click();
    await id("preview").evaluate(i=>i.decode());
    const src=await id("preview").getAttribute("src");
    const file=v===4?"docs/v04/"+view:v===3?"docs/v03/"+(view==="mobile-home"?"start-mobile":view):"docs/images/"+(v===1?"v01-":"")+view;
    assert.equal(src,"data:image/png;base64,"+fs.readFileSync(file+".png").toString("base64"));
    pictures.add(src.slice(-160));
    assert.match(await id("screenCopy").innerText(),new RegExp("0\\."+v));
    await size(320);await id("gallery").click();await id("big").evaluate(i=>i.decode());
    assert.equal(await id("big").getAttribute("src"),src);
    await id("magnify").click();await page.keyboard.press("Escape");assert.equal(await id("zoom").isVisible(),false);
  }
 }
 assert.equal(pictures.size,16);
 await size(1280);
 for(const b of await q("[data-shot]").all()){
   await b.click();await id("big").evaluate(i=>i.decode());
   assert.ok(await id("big").evaluate(i=>i.naturalWidth>320));await id("closePic").click();
 }
 for(const k of ["desk-old","desk-new","inbox-old","inbox-new","data"]){
   const pending=page.waitForEvent("download");
   await (k==="data"?id("downloadData"):q('[data-file="'+k+'"]')).click();
   const d=await pending;
   assert.equal(await d.failure(),null);const bytes=fs.readFileSync(await d.path());
   if(k==="data")assert.deepEqual(JSON.parse(bytes),testData);
   else assert.ok(bytes.equals(fs.readFileSync("examples/"+k+".pdf")));
 }
 await page.emulateMedia({media:"print"});
 const gaps=await page.evaluate(()=>[...document.querySelectorAll(".page")].map(p=>{
   const f=p.querySelector("footer");
   const top=f.getBoundingClientRect().top;
   return [p.id,Math.round(p.getBoundingClientRect().bottom-f.getBoundingClientRect().bottom),
    Math.round(top-Math.max(...[...p.children].filter(n=>n!==f&&n.offsetHeight).map(n=>n.getBoundingClientRect().bottom)))];
 }));
 console.log("Print [page, lower margin, remaining space in px]",JSON.stringify(gaps));
 await page.pdf({path:dest+"/paper.pdf",preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
 assert.ok(gaps.every(([,margin,free])=>margin>30&&free>=8),JSON.stringify(gaps));
 await page.emulateMedia({media:"screen"});
 const app=path.resolve(dir,"PageFerry.html");
 if(fs.existsSync(app)){
   await id("openReader").click();await id("deskDemo").waitFor();
   assert.equal(await page.evaluate(()=>!!window.testing),false);
   const actual=createHash("sha256").update(fs.readFileSync(app)).digest("hex");
   if(process.argv[2])assert.equal(actual,testData.app_sha256);
 }
 assert.deepEqual(issues,[]);
 console.log(channel,"offline companion: 16 widths, 16 version views, sample switcher and PDF previews, downloads and print layout OK.");
}finally{await browser.close()}
