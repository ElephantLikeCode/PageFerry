import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import {createRequire}from "node:module";
import {createHash}from "node:crypto";
import {fileURLToPath,pathToFileURL}from "node:url";
import {front}from "../tools/folios.mjs";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const study=path.resolve(process.argv[2]||path.join(base,"dist/PageFerry-Abstract-Preview.html"));
const qa=path.join(base,"qa",process.argv[3]||"paper");
const fast=process.argv.includes("--small");
fs.mkdirSync(qa,{recursive:true});
// The duplicate replaces the row just above note 3, so that note loses its preceding context too.
const cases={"ed-number":[1,3],"ed-clean":[1,2,3],"ed-not":[1,3],"ed-echo":[1,3],"ed-overlap":[1,4],"ed-third":[],"ed-foot":[],"ed-existing":[],"ed-heading":[],"ed-space":[1,3],"ed-markup":[1,2,3],"ed-duplicate":[1]};
const browser=await chromium.launch({headless:true,channel:"chrome"});
const widths=fast?[1360]:[1360,375,320,768];
const faults=[];
try{
 for(const width of widths){
  for(const [key,want]of Object.entries(cases)){
   if(fast&&key!=="ed-number"||width!==1360&&!["ed-number","ed-clean"].includes(key))continue;
   const p=await browser.newPage({offline:true,viewport:{width,height:width===320?585:width<768?812:894}});
   p.on("request",r=>{if(/^https?:/.test(r.url()))faults.push("network")});
   p.on("pageerror",e=>faults.push(e.message));
   const $=k=>p.locator("#"+k);
   p.setDefaultTimeout(18000);
   const pathOut=path.join(qa,width+"-"+key);
   const save=async(name)=>{
    await $("exportBtn").click();const job=p.waitForEvent("download");
    await $("savePDF").click();await(await job).saveAs(pathOut+name+".pdf");
    await $("again").waitFor();await p.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
   };
   const sizes=async()=>assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('html,body,#titlePrompt,#modal,.titlePairs,.titlePairs p,.titlePairs span,#titleItems,#modalActions,#modalContent,.titleToggle,#titleItems bdi,#titleItems small')).filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.tagName,e.id,e.clientWidth,e.scrollWidth])),[]);
   try{
    await p.goto(pathToFileURL(study).href);
    const pair=await Promise.all([front(false,key),front(true,key)]);
    for(let i=0;i<=1;i++){
     fs.writeFileSync(pathOut+"-in"+i+".pdf",pair[i]);
     await $(i?"fileB":"fileA").setInputFiles({name:i?"修订稿.pdf":"带笔记的旧稿.pdf",mimeType:"application/pdf",buffer:pair[i]});
    }
    await $("autoSafe").check();await $("start").click();await $("work").waitFor();
    const base=+await $("trackN").innerText();
    assert.deepEqual(faults,[]);
    const has=await $("compareTitle").isVisible();
    console.log(width,key,base,has);
    assert.equal(has,!!want.length,key);
    if(!has)continue;
    assert.equal(base,0);
    const open=async()=>{
     await $("compareTitle").click();await $("titleItems").waitFor();
     assert(await $("titleApply").isDisabled());assert(!await $("titleAll").isChecked());
     const ids=await $("titleItems").locator("b").allTextContents();assert.deepEqual(ids.map(v=>parseInt(v,10)),want);
     assert.equal(await $("titleItems").locator("input:checked").count(),0);
     assert.equal((await $("titleAfter").innerText()).includes("winter survey vessel"),true);
     if(key==="ed-markup"){assert.equal(await $("titleItems").locator("em").count(),0);assert((await $("titleItems").innerText()).includes("<em>旧稿</em>"))}
    };
    const confirm=async()=>{
     await $("titleApply").click();await $("modal").waitFor({state:"hidden"});
    };
    await open();await sizes();
    if(["ed-number","ed-clean"].includes(key)){
     await p.screenshot({path:pathOut+"-initial.png"});
     await $("titleAll").check();await $("titleBack").click();
     assert.equal(+await $("trackN").innerText(),0);
     await open();
     const first=$("titleItems").locator("input").first();await first.check();
     assert.equal(await $("titleAll").evaluate(e=>e.indeterminate),true);
     await confirm();assert.equal(+await $("trackN").innerText(),1);
     await save("-single");await $("undo").click();assert.equal(+await $("trackN").innerText(),0);
     await open();
    }
    if(want.length===1)await $("titleItems").locator("input").first().check();else await $("titleAll").check();
    assert.equal(await $("titleItems").locator("input:checked").count(),want.length);
    if(key==="ed-number")await p.screenshot({path:pathOut+"-checked.png"});
    await confirm();
    assert.equal(+await $("trackN").innerText(),want.length);
    assert(!await $("compareTitle").isVisible());
    await save("-confirmed");
    await $("undo").click();
    assert.equal(+await $("trackN").innerText(),0);
    assert(await $("compareTitle").isVisible());
    assert.deepEqual(faults,[]);
   }catch(e){
    console.log("FAIL",key,faults);await p.screenshot({path:pathOut+"-issue.png"});throw e
   }finally{await p.close()}
  }
 }
}finally{await browser.close()}
