// Read and write through the actual offline reader. This process never
// receives the separate target coordinate file produced by sections.py.
import {run} from "./browser.mjs";
import assert from "node:assert/strict";
import path from "node:path";
const dir="qa/departments";
await run(async page=>{
 const q=s=>page.locator(s),id=s=>q("#"+s),tap=s=>id(s).click();
 const save=async name=>{
   await tap("exportBtn");
   const d=page.waitForEvent("download");await tap("savePDF");
   await (await d).saveAs(path.resolve(dir,name+".pdf"));await id("again").waitFor();await tap("modalX");
 };
 await id("pairInput").setInputFiles(["old.pdf","new.pdf"].map(n=>path.resolve(dir,n)));
 await tap("start");await id("work").waitFor();assert.equal(await id("total").innerText(),"32");
 await tap("batch");await tap("applyBatch");await save("batch");
 let distinct=0,absent=0;
 for(let i=0;i<32;i++){
   await q('[data-row="'+i+'"]').click();
   const labels=await q(".pickAlt").allInnerTexts();
   if(labels.length===2){
     assert.match(labels.join(" "),/technical staff|维修人员/);
     assert.match(labels.join(" "),/purchasing staff|采购人员/);
     assert.match(await q(".explain").innerText(),/technical staff|维修人员/);
     distinct++;
     if(distinct===1||distinct===8){
       await page.setViewportSize({width:320,height:615});
       assert.ok(await q(".alternates").evaluate(n=>n.scrollWidth<=n.clientWidth+1));
       await page.setViewportSize({width:1330,height:830});
     }
   }
   if(await id("keep").isVisible())await tap("keep");
   else if(await id("skip").isVisible()&&!await id("reopen").isVisible())absent++;
 }
 assert.equal(distinct,16);assert.equal(absent,8);
 assert.equal(await id("trackN").innerText(),"24");await save("each");
 console.log("32 department pairs, distinct same-page labels",distinct,"unselected",absent);
},{qa:false,width:1330,height:830});
