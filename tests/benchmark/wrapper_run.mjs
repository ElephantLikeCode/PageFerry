// Run the frozen offline page-paint reader with a forced review of all
// offered pages. This tests geometry, appearance and export, not people.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=import.meta.dirname;
const base=path.join(root,"copies"),j=path.join;
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const hash=x=>createHash("sha256").update(x).digest("hex");
const pin=f=>hash(fs.readFileSync(f));
const app=j(root,"test90.html");
const lock=j(base,"canvas90.json"),plan=read(lock),key=process.argv[2],mode=process.argv[3];
assert.equal(plan.code["wrapper_run.mjs"],pin(import.meta.filename));
assert.equal(plan.reader,pin(app));
assert(/^rc[0-4][01]\d$/.test(key));
assert(["paper","new"].includes(mode));
const d=plan.jobs[key+"-"+mode];
const source=j(base,"raw",key);
assert.equal(d.id,key);assert.equal(d.mode,mode);assert.equal(d.native,false);
const expected=[d.source,d.target];
const paths=[j(source,"read.pdf"),j(source,mode+".pdf")],target=j(base,"ink90-"+mode);
assert.deepEqual(paths.map(pin),expected);
fs.mkdirSync(target,{recursive:true});
const file=j(target,key+".json"),result=j(target,key+".pdf");
if(fs.existsSync(file)||fs.existsSync(result))throw Error("already recorded");
const t=Date.now();
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
  const ctx=await browser.newContext({offline:true,serviceWorkers:"block"});
  let net=0;
  await ctx.route(/^https?:/i,r=>{net++;return r.abort()});
  const p=await ctx.newPage();
  await p.goto(pathToFileURL(app).href);
  await p.waitForFunction(()=>!!window.testing?.restoreLayer);
  await p.evaluate(()=>{window.bits=[[],[]]});
  for(let i=0;i<paths.length;i++){
    const s=fs.readFileSync(paths[i]).toString('base64'),size=4*1024*1024;
    for(let start=0;start<s.length;start+=size)
      await p.evaluate(([i,part])=>{window.bits[i].push(part)},[i,s.slice(start,start+size)]);
  }
  const data=await p.evaluate(async()=>{
    const [A,B]=window.bits.map(w=>w.join(""));
    delete window.bits;
    try{return await testing.restoreLayer(A,B,true)}
    catch(e){return {err:String(e.message||e.name).slice(0,105)}}
  });
  const {pdf,...obs}=data;
  assert.equal(net,0);assert.equal(pin(app),plan.reader);
  assert.deepEqual(paths.map(pin),expected);
  if(pdf)fs.writeFileSync(result,Buffer.from(pdf,"base64"),{flag:"wx"});
  const record={...obs,inputs:expected,ms:Date.now()-t,net,app:plan.reader,output:pdf?pin(result):null};
  fs.writeFileSync(file,JSON.stringify(record),{flag:"wx"});
  console.log(key,mode,obs.err?"error":"read",obs.rows?.length||0,!!pdf,record.ms);
}finally{await browser.close()}
