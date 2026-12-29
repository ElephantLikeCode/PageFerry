// Independent first-party file input timing. No matcher hooks or base64 payload.
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {performance} from "node:perf_hooks";
const [app,inputA,inputB,folder]=process.argv.slice(2);
const browser=await chromium.launch({headless:true,channel:"chrome"});
const flow=[],fault=[];
let start=performance.now();
const record=(what,step=0)=>{
  const elapsed=Math.round((performance.now()-start)/10)*.01;
  const last=flow.at(-1);
  if(what==="bar"&&last?.what==="bar"&&last.step===step)return;
  flow.push({elapsed:+elapsed.toFixed(2),what,step});
  fs.writeFileSync(path.join(folder,"stages.json"),JSON.stringify(flow));
};
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN",acceptDownloads:true,serviceWorkers:"block"});
 const p=await ctx.newPage();
 p.setDefaultTimeout(1190000);
 ctx.on("request",r=>{if(/^https?:/i.test(r.url()))fault.push("network")});
 p.on("pageerror",()=>fault.push("js-error"));
 p.on("crash",()=>fault.push("crash"));
 const ui=s=>p.locator("#"+s);
 await p.goto(pathToFileURL(app).href);
 record("open");
 await ui("fileA").setInputFiles(inputA);
 await ui("fileB").setInputFiles(inputB);
 await ui("autoOption").waitFor();await ui("autoSafe").check();
 await ui("start").click();
 record("start");
 const mark=setInterval(async()=>{
   try{const progress=await ui("stageBar").evaluate(q=>parseFloat(q.style.width)||0);record("bar",Math.round(progress*10)/10)}catch{}
 },4500);
 try{await ui("work").waitFor()}finally{clearInterval(mark)}
 const count=Number(await ui("trackN").textContent());
 assert(Number.isInteger(count)&&count>=0);record("selected",count);
 if(count){
   await ui("exportBtn").click();
   const pending=p.waitForEvent("download");
   await ui("savePDF").click();
   const copy=await pending;
   await copy.saveAs(path.join(folder,"raw.pdf"));await ui("again").waitFor();
 }
 assert.deepEqual(fault,[]);
 record("done",count);
}finally{await browser.close()}
