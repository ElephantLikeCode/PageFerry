import {run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const sha=filename=>createHash("sha256").update(fs.readFileSync(filename)).digest("hex");
const old="examples/before.pdf", next="examples/after.pdf";
const before=[sha(old),sha(next)];
fs.mkdirSync("qa",{recursive:true});
await run(async page=>{
 const loc=id=>page.locator("#"+id);
 const tap=id=>loc(id).click();
 const set=(id,file)=>loc(id).setInputFiles(path.resolve(file));
 const ready=async()=>{await loc("work").waitFor({state:"visible"});await loc("passageView").click();await page.locator("#canvasnew[data-ready]").waitFor();await loc("textView").click();await page.locator(".new .excerpt").waitFor()};
 const loaded=async (a=old,b=next)=>{
   await set("fileA",a);await set("fileB",b);await tap("start");await ready();
 };
 async function save(id,file){
   const event=page.waitForEvent("download",{timeout:22000});
   await tap(id);const dl=await event;
   await dl.saveAs(path.resolve("qa",file));
   assert.ok(fs.statSync("qa/"+file).size);
   return dl.suggestedFilename();
 }
 async function selectRow(i){await page.locator('[data-row="'+i+'"]').click()}
 const tab=async f=>page.locator('[data-filter="'+f+'"]').click();
 // Reject wrong sources without losing file choices.
 await set("fileA",old);await set("fileB",old);await tap("start");
 await loc("formError").waitFor();assert.match(await loc("formError").textContent(),/内容完全相同/);
 await set("fileB",next);await tap("start");await ready();
 assert.equal(await loc("total").textContent(),"6");
 await tap("exportBtn");assert.equal(await loc("savePDF").isDisabled(),true);await tap("modalX");
 await tap("zoomold");await loc("fullCanvas").waitFor();await tap("enlarge");await tap("modalX");
 // Punctuation, emoji, markup and formulas are treated as plain note data.
 await tap("editNote");
 const body='核实时间 🚢 <img src=x onerror=alert(1)> & "备注"\n=SUM(A1:A3)';
 await loc("noteBody").fill(body);await page.locator("#modalActions .primary").click();
 assert.equal(await page.locator(".noteMain p").textContent(),body);
 assert.equal(await page.locator(".note img").count(),0);
 assert.match(await page.locator(".reply p").textContent(),/现场有时钟/);
 await tap("keep");assert.equal(await loc("trackN").textContent(),"1");
 assert.equal(await page.locator(".new .excerpt mark").textContent(),"五");
 await page.locator("[data-alt='1']").click();
 await tap("undo");
 await tap("keep");
 await tap("batch");await tap("applyBatch");
 assert.equal(await loc("trackN").textContent(),"5");
 await tap("undo");assert.equal(await loc("trackN").textContent(),"2");
 await selectRow(4);await tap("findEmpty");
 await loc("needle").fill("工具交给轮值同学");
 await tap("runSearch");
 await page.waitForFunction(()=>!document.querySelector("#usePick").disabled);
 await tap("usePick");
 assert.equal(await page.locator(".new .excerpt").textContent(),"工具交给轮值同学");
 await tap("keep");
 assert.equal(await loc("trackN").textContent(),"3");
 await tap("exportBtn");
 await save("report","report.html");
 assert.ok(fs.readFileSync("qa/report.html","utf8").includes("&lt;img"));
 await save("save","session.json");
 assert.equal(JSON.parse(fs.readFileSync("qa/session.json","utf8")).rows.length,6);
 await tap("restart");await loaded();
 await tap("exportBtn");
 await set("sessionFile","qa/session.json");
 await tap("restoreOK");
 assert.equal(await loc("trackN").textContent(),"3");
 await tab("done");assert.equal(await page.locator(".listItem").count(),3);
 await tap("exportBtn");const fn=await save("savePDF","manual-out.pdf");assert.ok(fn.endsWith(".pdf"));
 await loc("again").waitFor();
 await tap("modalX");
 await tap("restart");await page.locator("#modalActions .danger").click();
 await loc("home").waitFor();
 // Circular reimport: already migrated notes are held for duplicate review.
 await loaded(old,"qa/manual-out.pdf");
 const candidates=await page.locator(".listItem").allTextContents();
 assert.equal(candidates.length,6);
 await tap("exportBtn");await set("sessionFile","qa/session.json");
 await page.waitForFunction(()=>document.querySelector("#saveHint").textContent.includes("不匹配"));
 await tap("modalX");
 await tap("restart");await loc("home").waitFor();
 // Exercise the manual first/last click tool using rendered positions.
 await loaded();
 await selectRow(4);await tap("findEmpty");
 await page.waitForFunction(()=>document.querySelector("#manualCanvas")?.onclick);
 await loc("manualP").fill("3");await loc("manualP").press("Tab");
 await page.waitForFunction(()=>document.querySelector("#manualCanvas")?.onclick);
 const viewport=await loc("manualCanvas").boundingBox();
 const pickPt=async(x,y)=>loc("manualCanvas").click({position:{x:viewport.width*x/560,y:viewport.height*y/720}});
 await pickPt(60,227);await pickPt(232,227);
 assert.ok(await loc("usePick").isEnabled(),await loc("positionText").textContent());
 await tap("usePick");
 assert.ok((await page.locator(".new .excerpt").textContent()).includes("沿着标记"));
 await tap("keep");await tap("exportBtn");await save("savePDF","point-out.pdf");await loc("again").waitFor();
 assert.deepEqual([sha(old),sha(next)],before);
 console.log("Desktop flow OK: actual inputs, duplicate detection, edit, diff, undo, search, point selection, partial export, resume and report.");
},{qa:false,width:1366,height:768});
await run(async page=>{
 const overflow=async label=>{
   const info=await page.evaluate(()=>({width:innerWidth,actual:document.documentElement.scrollWidth}));
   assert.ok(info.width>=info.actual,JSON.stringify({label,info}));
 };
 for(const width of [320,360,390,430,768,910,1024,1440]){
   await page.setViewportSize({width,height:817});await overflow("home");
 }
 await page.setViewportSize({width:390,height:844});
 const tap=id=>page.locator("#"+id).click();
 await tap("demo");await page.locator(".new .excerpt").waitFor();await tap("passageView");await page.locator("#canvasnew[data-ready]").waitFor();
 for(const width of [320,360,390,430,768,910,1024,1440]){
   await page.setViewportSize({width,height:817});await overflow("work");
 }
 await page.setViewportSize({width:390,height:844});
 await tap("openSide");await page.locator("[data-row='1']").click();
 await tap("keep");await tap("openSide");await tap("batch");await tap("applyBatch");
 await tap("exportBtn");await overflow("export");
 const event=page.waitForEvent("download",{timeout:18000});
 await tap("savePDF");const dl=await event;
 await dl.saveAs(path.resolve("qa","mobile-out.pdf"));
 console.log("Compact layout flow and width stress OK: 320 to 1440.");
},{qa:false,width:390,height:844});
