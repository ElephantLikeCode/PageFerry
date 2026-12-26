// Rehearse the compact challenge with real inspectable PDFs. No answer
// data is exposed to the application, which reads only the two files.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const cases=JSON.parse(fs.readFileSync("examples/desk.json"));
const results=[];
const simple=t=>t.normalize("NFKC").replace(/\s/g,"");
await run(async page=>{
 const loc=id=>page.locator('#'+id);
 await loc("fileA").setInputFiles(path.resolve("examples/desk-old.pdf"));
 await loc("fileB").setInputFiles(path.resolve("examples/desk-new.pdf"));
 await loc("start").click();
 await loc("work").waitFor();
 assert.equal(await page.locator(".listItem").count(),12);
 assert.equal(await loc("trackN").textContent(),"0");
 for(const [i,[topic,q,z]] of cases.entries()){
   const row=page.locator('[data-row="'+i+'"]');
   await row.click();
   const correct=simple(await page.locator(".new .excerpt").innerText())===simple(z);
   const proposed=await page.locator("[data-alt]").count();
   const blocked=await row.locator(".badge.changed,.badge.review").count()===1;
   await loc("contextInfo").click();
   assert.ok(await page.locator(".support .witness").isVisible());
   const block=await page.locator(".witness").innerText();
   assert.equal(await page.locator(".support summary").count(),0);
   await loc("modalX").click();
   const label=await page.locator(".explain p").innerText();
   results.push({topic,correct,proposed,blocked,label});
   if(!correct||proposed<2||!blocked)continue;
   if(i===7){
     await page.locator("#passageView").click();
     await page.waitForFunction(()=>document.querySelector("#canvasnew")?.width>300);
     await page.waitForTimeout(300);
     assert.equal(await page.locator("details").count(),0);
     await loc("textView").click();
     assert.ok(block.includes("申诉")&&block.includes("常设窗口"),block);
     assert.equal(await page.locator(".new .excerpt mark").first().textContent(),"无需");
     await page.screenshot({path:"qa/desk-change.png"});
     await page.setViewportSize({width:350,height:814});
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     await page.setViewportSize({width:1380,height:940});
     await page.locator('[data-alt="1"]').click();
     assert.equal(simple(await page.locator(".new .excerpt").innerText()),simple(q));
     await page.locator('[data-alt="0"]').click();
     assert.ok((await loc("focus").innerText()).includes(label));
   }
   // Simulate a human reviewer accepting the revised passage.
   await loc("keep").click();
 }
 fs.writeFileSync("qa/desk-cases.json",JSON.stringify(results,null,2));
 const failed=results.filter(r=>!r.correct||r.proposed<2||!r.blocked);
 assert.deepEqual(failed,[]);
 assert.equal(await loc("trackN").textContent(),"12");
 await loc("exportBtn").click();
 const report=page.waitForEvent("download");await loc("report").click();
 await (await report).saveAs(path.resolve("qa/desk-report.html"));
 assert.equal((fs.readFileSync("qa/desk-report.html","utf8").match(/class="witness"/g)||[]).length,12);
 const pending=page.waitForEvent("download");
 await loc("savePDF").click();await (await pending).saveAs(path.resolve("qa/desk-approved.pdf"));
 console.log("12/12 copied passages: all held for review, edited text first and unchanged decoy available.");
},{qa:false,width:1380,height:940});
