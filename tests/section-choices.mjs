import fs from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL}from"node:url";
import assert from"node:assert/strict";
import {createRequire}from"node:module";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [file,out]=process.argv.slice(2),base=pathToFileURL(path.resolve(file)).href;
const examples=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../examples");
const browser=await chromium.launch({channel:"chrome",headless:true});
const variants=["different","renumber","repeat","mismatch","fake","example","normal","demo","menu"];
try{
 for(const mode of variants){
  const width=mode==="menu"?390:mode==="demo"?320:1180;
  const p=await browser.newPage({locale:"zh-CN",offline:true,acceptDownloads:true,viewport:{width,height:845}});
  const problems=[],shot=which=>p.screenshot({path:path.join(out,mode+"-"+which+".png")});
  p.setDefaultTimeout(45000);
  p.on("pageerror",err=>problems.push(err.message));
  p.on("request",r=>{if(/^https?:/i.test(r.url()))problems.push("external request")});
  const $=s=>p.locator(s),action=s=>$(s).first().click();
  const ready=async()=>{
   await p.waitForFunction(()=>document.querySelector('#leafWindow[open][data-personal] .leafFrame[aria-busy=false]'));
   assert(!await $(".proofError").count());
  };
  try{
   await p.goto(base+(mode==="demo"?"#river":""));
   if(mode==="menu"){await action("#moreSamples");await p.getByText("江岸手记",{exact:true}).click()}
   else if(mode!=="demo"){
    await $("#fileA").setInputFiles(path.join(examples,"river-old.pdf"));
    await $("#fileB").setInputFiles(mode==="normal"?path.join(examples,"river-new.pdf"):path.join(out,mode+".pdf"));
    await $("#autoSafe").check();await action("#start");
   }
   await ready();await shot("sheet");
   assert.equal(+await $("#total").textContent(),4);
   const expected=mode==="different"?2:0;
   assert.equal(+await $("#trackN").textContent(),expected);
   if(mode==="different"){
    const result=p.waitForEvent("download");await action("#leafDownload");
    await(await result).saveAs(path.join(out,"retained-number.pdf"));await action("#modalX");
   }
   if(["demo","normal","menu"].includes(mode)){
    assert(await $("#reviewHome").isVisible());
    await action("#reviewHome");await shot("panel");
    assert.equal(await $("#reviewList input:checked").count(),0);
    assert.equal(await $("#reviewList input").count(),4);
    await action("#reviewEvery");await action("#reviewApply");
    await $("#modal").waitFor({state:"hidden"});await ready();
    assert.equal(+await $("#trackN").textContent(),4);
    const pending=p.waitForEvent("download");await action("#leafDownload");
    const d=await pending;await d.saveAs(path.join(out,width+"-reviews.pdf"));
    await action("#handoverShow");await shot("signed");
    assert.equal(await $("#handoverWho option").count(),3);
    await action("#modalX");await action("#proofUndo");await ready();
    assert.equal(+await $("#trackN").textContent(),0);
   }else{
    assert(!await $("#reviewHome").isVisible(),mode);
    assert.equal(await $(".reviewOptions").count(),0);
    assert.equal(+await $("#trackN").textContent(),expected);
   }
   assert.deepEqual(problems,[]);console.log(mode,"PASS");
  }catch(err){console.log(mode,problems,(await $("#proofRows").innerText({timeout:700}).catch(()=>"")).slice(0,120));await shot("failed");throw err}
  finally{await p.close()}
 }
}finally{await browser.close()}
