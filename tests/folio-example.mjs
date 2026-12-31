// Try the built-in samples through their public entry points. Verify a URL
// change cannot replace an in-progress document or a pending selection.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL}from "node:url";
import {chromium}from "playwright";
import {chart}from "../tools/folio-shore.mjs";
const url=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry-FieldGuide.html")).href;
const tag=process.argv[3]||"demo-check";assert(/^[A-Za-z0-9-]+$/.test(tag));
const out=path.resolve("qa",tag);fs.mkdirSync(out,{recursive:true});
const is=async node=>await node.isVisible();
const app=await chromium.launch({channel:"chrome",headless:true});
const dims=[[1360,904],[375,812],[320,568],[768,1024],[640,360]];
const receipts=[];
try{
 for(const [w,h]of dims){
  for(const route of (w===1360?["shore","shore-wrap","shore-time","shore-reverse","shore-both","menu","pending"]:["shore","menu"])){
   const p=await app.newPage({viewport:{width:w,height:h},locale:"zh-CN",offline:true,hasTouch:w<600});
   const $=id=>p.locator("#"+id),errors=[];p.on("pageerror",e=>errors.push(e.message));
   p.on("request",r=>{if(/^https?:/u.test(r.url()))errors.push("network")});p.setDefaultTimeout(12000);
   try{
    const nav=route==="menu"||route==="pending";
    await p.goto(nav?url:url+"#"+route);
    if(route==="pending"){
     const file=path.join(out,"pending.pdf");fs.writeFileSync(file,await chart(false),{flag:"wx"});
     await $("fileA").setInputFiles(file);
     await p.evaluate(()=>new Promise(resolve=>{window.addEventListener("hashchange",()=>resolve(true),{once:true});location.hash="#shore"}));
     assert(!await is($("work")));assert.equal(await $("nameA").textContent(),"pending.pdf");assert(await is($("removeA")));
     assert(!await is($("removeB")));assert((await $("start").textContent()).includes("选择新版"));assert.deepEqual(errors,[]);console.log("pending selection protected");continue;
    }
    if(route==="menu"){
     assert.equal(await $("studyIndex").getAttribute("href"),"实测对照.html");
     if(w===1360){await $("changes").click();assert((await $("modal").textContent()).includes("0.12.4"));await p.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"})}
     await $("moreSamples").click();
     const ex=p.locator("#otherSamples button").filter({hasText:"海岸记录"});assert.equal(await ex.count(),1);
     if(w<600)await ex.tap();else await ex.click();
    }
    await $("work").waitFor();
    assert.equal(+await $("total").textContent(),1);assert.equal(+await $("trackN").textContent(),0);
    assert(await is($("sampleFlag")));assert.equal(await p.locator(".keptWrap").count(),1);
    const titles=await p.locator(".nearProof h3").allTextContents();
    assert.equal(titles.length,route==="shore-both"?2:route==="shore-wrap"?0:1);
    if(route==="shore"||route==="menu")assert(titles[0].includes("新增 not"));
    if(route==="shore-time")assert(titles[0].includes("7 → 8"));
    if(route==="shore-reverse")assert(titles[0].includes("删除 never"));
    assert((await $("topName").textContent()).includes("海岸记录"));
    const before=await $("topName").textContent();
    await p.evaluate(()=>new Promise(resolve=>{window.addEventListener("hashchange",()=>resolve(true),{once:true});location.hash="#harbour"}));
    assert.equal(await $("topName").textContent(),before);assert.equal(+await $("total").textContent(),1);
    assert.deepEqual(errors,[]);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(route==="shore")await p.screenshot({path:path.join(out,"view-"+w+".png")});
    receipts.push({w,route,titles});console.log(w,route,titles.length);
   }catch(e){await p.screenshot({path:path.join(out,"problem-"+w+"-"+route+".png")});console.log(errors);throw e}
   finally{await p.close()}
  }
 }
 fs.writeFileSync(path.join(out,"examples.json"),JSON.stringify(receipts)+"\n",{flag:"wx"});
}finally{await app.close()}
