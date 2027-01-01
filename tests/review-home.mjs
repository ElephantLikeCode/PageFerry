// The front-page examples are ordinary PDF inputs. Verify the shorter index
// and each moved example while offline, including on a narrow phone.
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {pathToFileURL}from"node:url";
import assert from"node:assert/strict";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [file,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const base=pathToFileURL(path.resolve(file)).href;
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
 const trials=[[320,720,"#leadNotes"],[390,844,"#teamNotes"],[768,984,"#citationDemo"],[1024,768,"潮位观测"],
    [1420,905,"三人合校"],[360,740,"重复图注"],[414,865,"短公式"],[1280,770,"找原话"],[375,812,"#slipsDemo"]];
 for(const [width,height,which]of trials){
  const p=await browser.newPage({locale:"zh-CN",offline:true,viewport:{width,height}});
  p.setDefaultTimeout(45000);
  const bad=[];p.on("pageerror",e=>bad.push(e.message));p.on("request",r=>{if(/^https?:/i.test(r.url()))bad.push("unexpected network")});
  const shot=n=>p.screenshot({path:path.join(out,width+"-"+n+".png")});
  try{
   await p.goto(base);
   await p.evaluate(()=>document.fonts.ready);
   assert(await p.locator("#citationDemo").isVisible());
   const labels=await p.locator("#folioExamples button:visible").allTextContents();
   assert.deepEqual(labels,["核对笔记","三人合校","断词校对","更多示例…"]);
   const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(".studyFig,.variant,#folioExamples,.home .selection")].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(overflow,[]);
   await shot("home");
   if(which.startsWith("#"))await p.locator(which).click();
   else{
    await p.locator("#moreSamples").click();await shot("other");
    await p.locator("#otherSamples strong").getByText(which,{exact:true}).click();
   }
   await p.waitForFunction(()=>document.querySelector("#leafWindow[open]")||document.querySelector("#work:not([hidden]) #focus .deskPage")||document.querySelector("#work:not([hidden])")&&Number(document.getElementById("total")?.textContent)>0);
   if(["#teamNotes","三人合校","#leadNotes","#citationDemo"].includes(which)){
    await p.waitForFunction(()=>document.querySelector('#leafWindow[open][data-personal] .leafFrame[aria-busy=false]'));
    assert(await p.locator("#proofRisks").isVisible());
    if(["#teamNotes","三人合校"].includes(which))assert(await p.locator("#reviewHome").isVisible());
   }
   assert.deepEqual(bad,[]);console.log("PASS",which,width);
  }catch(e){await shot("error");console.log("STOP",which,width,bad);throw e}finally{await p.close()}
 }
}finally{await browser.close()}
