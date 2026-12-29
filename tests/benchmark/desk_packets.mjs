// End-to-end public build, no internal evaluation functions.
// All six source files are generated locally. No hosted endpoints.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL}from "node:url";
import {chromium}from "playwright";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const base=path.dirname(fileURLToPath(import.meta.url)),root=path.join(base,"desk-notes-v2"),src=path.join(base,"plate-packets");
const sha=file=>createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const file=path.resolve("dist/PageFerry-Desk.html");
const roster=path.join(src,"roster.json"),signature="e0a1dac1c8455d83a5831156da41a8047c271530b806967c7fd2d13c611b4a3e";
assert.equal(sha(roster),signature);
const jobs=JSON.parse(fs.readFileSync(roster)).jobs;
const inputs={};
for(const id of Object.keys(jobs).filter(v=>v.startsWith('log-')).sort()){
  assert.match(id,/^log-0[012]$/);
  const dir=path.join(src,"inputs",id);
  const pair=["old","inset"].map(x=>path.join(dir,x+".pdf"));
  assert.deepEqual(pair.map(sha),jobs[id].inputs);
  inputs[id]=pair;
}
assert.equal(Object.keys(inputs).length,3);
const app=sha(file);assert.equal(app,"602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f");
const pin=(target,object)=>{
 const bytes=JSON.stringify(object);
 if(!fs.existsSync(target))fs.writeFileSync(target,bytes,{flag:"wx"});
 assert.equal(fs.readFileSync(target,"utf8"),bytes);
 return sha(target);
};
fs.mkdirSync(root,{recursive:true});
const sizes=[1376,375],flags=[false,true];
const plan=pin(path.join(root,"plan.json"),{signature,app,reader:sha(fileURLToPath(import.meta.url)),sizes,flags,sheets:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.map(sha)]))});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const failures=[];
try{
 for(const width of sizes){
   const ctx=await browser.newContext({locale:"zh-CN",offline:true,acceptDownloads:true,serviceWorkers:"block",viewport:{width,height:width===375?812:940}});
   ctx.on("request",r=>{if(/^https?:/i.test(r.url()))failures.push("remote")});
   for(const [id,v]of Object.entries(inputs))for(const flag of flags){
     const name=[id,width,flag?"on":"off"].join("-"),tf=path.join(root,name+".json"),out=path.join(root,name+".pdf");
     if(fs.existsSync(tf)){const row=JSON.parse(fs.readFileSync(tf));assert.equal(row.plan,plan);assert.equal(row.digest,sha(out));continue}
     assert(!fs.existsSync(out));
     const p=await ctx.newPage(),e=k=>p.locator("#"+k);
     p.setDefaultTimeout(100000);
     p.on("pageerror",err=>failures.push(err.message.slice(0,110)));
     p.on("dialog",dialog=>{failures.push("dialog");void dialog.dismiss()});
     await p.goto(pathToFileURL(file).href);
     await e("home").waitFor();
     assert.equal(await p.evaluate(()=>typeof window.testing),"undefined");
     await e("fileA").setInputFiles(v[0]);await e("fileB").setInputFiles(v[1]);
     await e("autoSafe").check();await e("start").click();await e("work").waitFor();
     await p.waitForFunction(()=>Number(document.querySelector("#total")?.textContent)>0);const total=Number(await e("total").textContent());assert.equal(total,96);
     await e("exportBtn").click();await e("savePDF").waitFor();await e("useZotero").waitFor();
     const state=await e("useZotero").isChecked();assert(!state);
     if(flag)await e("useZotero").check();
     if(id==="log-00")await p.screenshot({path:path.join(root,name+".png")});
     const spread=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert(spread<=1);assert.equal(await e("useZotero").isChecked(),flag);
     const event=p.waitForEvent("download");await e("savePDF").click();
     const dl=await event;await dl.saveAs(out);
     assert.equal(await dl.failure(),null);
     const storage=await p.evaluate(()=>localStorage.length+sessionStorage.length);assert.equal(storage,0);
     await p.close();assert.deepEqual(failures,[]);
     assert.deepEqual(v.map(sha),jobs[id].inputs);
     pin(tf,{plan,id,width,flag,state,total,spread,storage,digest:sha(out)});
     console.log(name,total,fs.statSync(out).size);
   }
   await ctx.close();
 }
 assert.deepEqual(failures,[]);assert.equal(sha(file),app);
}finally{await browser.close()}
