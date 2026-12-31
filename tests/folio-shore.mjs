// Browser tests for a printed hyphen. Never pass a reference to the app.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL}from "node:url";
import {chromium}from "playwright";
import {chart}from "../tools/folio-shore.mjs";
const file=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry-ReaderPlus.html")).href;
const tag=process.argv[3]||"shore";
assert(/^[A-Za-z0-9-]+$/.test(tag));
const qa=path.resolve("qa",tag);fs.mkdirSync(qa,{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true});
const fixtures=new Map();
async function pdf(name){
 const f=path.join(qa,name+".pdf");
 if(!fixtures.has(name)){
  const bytes=await chart(name!=="old",name);
  fs.writeFileSync(f,bytes,{flag:"wx"});fixtures.set(name,bytes);
 }
 return f;
}
const main=["same","no-auto","number","negation","not-after"];
const other=["identity","third","order","footer","folio","echo","existing","two-edits","literal-tag"];
const checks=[];
try{
 for(const [w,h]of [[1360,904],[375,812],[320,568],[768,1024],[640,360]]){
  for(const mode of (w===1360?[...main,...other]:main)){
   const p=await browser.newPage({offline:true,viewport:{width:w,height:h},locale:"zh-CN",hasTouch:w<660});
   const errors=[],$=k=>p.locator("#"+k),count=async()=> Number(await $("trackN").textContent());
   p.on("request",req=>{if(/^https?:/u.test(req.url()))errors.push("network")});
   p.on("pageerror",e=>errors.push(e.message));
   p.setDefaultTimeout(15000);
   try{
    await p.goto(file);await $("fileA").setInputFiles(await pdf("old"));
    await $("fileB").setInputFiles(await pdf(mode==="no-auto"?"same":mode));
    assert(!await $("autoSafe").isChecked());
    await $("autoSafe").setChecked(mode!=="no-auto");await $("start").click();await $("work").waitFor();
    const n=await count();assert.equal(+await $("total").textContent(),1);
    assert.equal(n,+(mode==="same"),mode+" / "+w);
    const title=p.locator(".nearProof h3"),wrap=p.locator(".deskPage .keptWrap");
    const text=await $("work").innerText();
    if(main.includes(mode)){
     assert.equal(await wrap.count(),1);
     assert.equal(await p.locator(".papers mark").count(),0,"No fake edits");
    }
    if(["number","negation","not-after"].includes(mode)){
     const cue={number:"7 → 8",negation:"新增 not","not-after":"删除 never"}[mode];
     assert((await title.first().textContent()).includes(cue),text);
     assert(!text.includes("页首第 1 行有变化"));
     assert((await p.locator(".nearProof mark").count())>0);
    }
    if(mode==="two-edits")assert.equal(await title.count(),2);
    if(mode==="literal-tag"){
     assert.equal(await p.locator(".deskPage svg[data-test],.deskPage b[data-test]").count(),0);
     assert(text.includes("<b data-test>"));
    }
    const overflow=await p.evaluate(()=>Array.from(document.querySelectorAll(".deskPage,.nearProof,.nearProof bdi,.papers,.papers .readLabel,#focus")).filter(v=>v.clientWidth&&v.scrollWidth>v.clientWidth+2).map(v=>v.className||v.id));
    assert.deepEqual(overflow,[],w+" "+mode+" "+overflow);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(main.includes(mode))await p.screenshot({path:path.join(qa,w+"-"+mode+".png")});
    if(mode==="no-auto"){await $("keep").click();assert.equal(await count(),1)}
    if(mode==="same"||mode==="no-auto"){
      const pending=p.waitForEvent("download");await $("exportBtn").click();await $("savePDF").click();
      await(await pending).saveAs(path.join(qa,w+"-"+mode+"-copy.pdf"));await $("again").waitFor();
      await p.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
      await $("undo").click();assert.equal(await count(),0);
      assert.equal(await wrap.count(),1);
    }
    assert.deepEqual(errors,[]);checks.push({width:w,mode,count:n});
    console.log(w,mode,n);
   }catch(ex){
    await p.screenshot({path:path.join(qa,"error-"+w+"-"+mode+".png")});console.log(errors);throw ex
   }finally{await p.close()}
  }
 }
 fs.writeFileSync(path.join(qa,"shore-checks.json"),JSON.stringify(checks)+"\n",{flag:"wx"});
}finally{await browser.close()}
