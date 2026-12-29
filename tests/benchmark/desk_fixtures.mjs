// End-to-end public build, no internal evaluation functions.
// Local generated inputs and four upstream fixtures. No hosted endpoints.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL}from "node:url";
import {chromium}from "playwright";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const base=path.dirname(fileURLToPath(import.meta.url)),root=path.join(base,"desk-fixtures"),src=path.join(base,"zotero-study");
const sha=file=>createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const file=path.resolve("dist/PageFerry-Desk.html");
const roster=path.join(src,"inputs.json"),signature="b4966bf744adeb849e1d0f2e5e1e7a0b99c42eb0b72dd517830b6ee15bf53c5d";
assert.equal(sha(roster),signature);
const jobs=JSON.parse(fs.readFileSync(roster)).arms;
const inputs={};
for(const id of Object.keys(jobs).sort()){
  assert.match(id,/^(cover|reverse|inset|dual|evidence|z0[0456])$/);
  const pair=["source","target"].map(k=>path.join(src,'inputs',jobs[id][k]));
  assert.deepEqual(pair.map(sha),jobs[id].inputs);
  inputs[id]=pair;
}
assert.equal(Object.keys(inputs).length,9);
const app=sha(file);assert.equal(app,"602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f");
const pin=(target,object)=>{
 const bytes=JSON.stringify(object);
 if(!fs.existsSync(target))fs.writeFileSync(target,bytes,{flag:"wx"});
 assert.equal(fs.readFileSync(target,"utf8"),bytes);
 return sha(target);
};
fs.mkdirSync(root,{recursive:true});
const sizes=[1376],flags=[false,true];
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
     await p.waitForFunction(()=>Number(document.querySelector("#total")?.textContent)>0);const total=Number(await e("total").textContent());assert.equal(total,jobs[id].n);
     await e("exportBtn").click();await e("savePDF").waitFor();const enabled=await e("useZotero").isVisible();
     const state=enabled&&await e("useZotero").isChecked();assert(!state);
     if(flag&&enabled)await e("useZotero").check();
     const spread=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     assert(spread<=1);if(enabled)assert.equal(await e("useZotero").isChecked(),flag);
     const event=p.waitForEvent("download");await e("savePDF").click();
     const dl=await event;await dl.saveAs(out);
     assert.equal(await dl.failure(),null);
     const storage=await p.evaluate(()=>localStorage.length+sessionStorage.length);assert.equal(storage,0);
     await p.close();assert.deepEqual(failures,[]);
     assert.deepEqual(v.map(sha),jobs[id].inputs);
     pin(tf,{plan,id,width,flag,enabled,state,total,spread,storage,digest:sha(out)});
     console.log(name,total,enabled,fs.statSync(out).size);
   }
   await ctx.close();
 }
 assert.deepEqual(failures,[]);assert.equal(sha(file),app);
}finally{await browser.close()}
