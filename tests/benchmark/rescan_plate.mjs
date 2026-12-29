// Separate follow-up on a failed paper. Both versions see the same
// production input controls. Accept every page proposed in printed order.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import fs from "node:fs";
import {createHash} from "node:crypto";
const root=import.meta.dirname,j=path.join,base=j(root,"posted");
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const sha=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const [name,key,code,mode]=process.argv.slice(2);
assert(/^\d{2}$/.test(code));
const pin=read(j(base,"repeat"+code+"-"+mode+".json"));
const test=pin.jobs[name];
assert.equal(sha(import.meta.filename),pin.code['rescan_plate.mjs']);
assert(test.pairs.includes(key));
const app=j(root,test.build);
assert.equal(sha(app),test.version);
const meta=read(j(base,"catalogue.json")).files[key];
assert(!meta.native&&["ready","missingReference"].includes(meta.status));assert.equal(test.kind,mode);
const folder=j(base,"sources",key);
const paths=[j(folder,"annotated.pdf"),test.kind==="direct"?j(folder,meta.file+".pdf"):j(base,"controls",key,mode+".pdf")];
const expected=pin.files[key];
assert.deepEqual(paths.map(sha),expected);
const dest=j(base,name);
fs.mkdirSync(dest,{recursive:true});
const json=j(dest,key+".json"),file=j(dest,key+".pdf");
assert(!fs.existsSync(file)&&!fs.existsSync(json));
const started=Date.now();
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
  const ctx=await browser.newContext({serviceWorkers:"block",offline:true,locale:"zh-CN",
    acceptDownloads:true,viewport:{width:1366,height:820}});
  const p=await ctx.newPage();
  let net=0,bad=0;
  await ctx.route(/^https?:/i,r=>{net++;return r.abort()});
  p.on("pageerror",()=>bad++);
  p.setDefaultTimeout(310000);
  await p.goto(pathToFileURL(app).href);
  const state={rows:[],err:null};
  if(!test.ui){
    await p.waitForFunction(()=>!!window.testing?.restoreLayer);
    await p.evaluate(()=>{window.bits=[[],[]]});
    for(let i=0;i<paths.length;i++){
      const body=fs.readFileSync(paths[i]).toString("base64"),size=4194304;
      for(let k=0;k<body.length;k+=size)await p.evaluate(([i,v])=>{window.bits[i].push(v)},[i,body.slice(k,k+size)]);
    }
    const {pdf,...other}=await p.evaluate(async()=>{
      const [A,B]=window.bits.map(v=>v.join(""));
      delete window.bits;
      try{return await testing.restoreLayer(A,B,true)}
      catch(e){return {err:String(e.message||e.name).slice(0,108)}}
    });
    if(pdf)fs.writeFileSync(file,Buffer.from(pdf,"base64"),{flag:"wx"});
    Object.assign(state,other);
  }else{
    assert.equal(await p.evaluate(()=>!!window.testing),false);
    const id=n=>p.locator("#"+n),tap=n=>id(n).click();
    await id("fileA").setInputFiles(paths[0]);await id("fileB").setInputFiles(paths[1]);
    await tap("start");
    await id("liftEntry").waitFor();
    await tap("liftEntry");
    await p.waitForFunction(()=>!document.querySelector("#liftState").classList.contains("workNote"));
    const choices=await p.locator("#liftSelect option").count();
    assert(choices<=meta.pages);
    if(!choices)state.err="No candidates";
    for(let i=0;i<choices;i++){
      await p.waitForFunction(index=>document.querySelector("#liftSelect").selectedIndex===index&&
           !document.querySelector("#liftFrame").classList.contains("wait")&&
           !document.querySelector("#liftChoose").disabled,i);
      const text=await p.locator("#liftSelect option:checked").textContent();
      const m=text.match(/旧\s+(\d+)\s+→\s+新\s+(\d+)/u);
      assert(m);
      assert.equal(await id("liftChoose").textContent(),"保留这页");
      state.rows.push({old:+m[1],page:+m[2]});
      await tap("liftChoose");
    }
    if(choices){
      let done=null;p.on("download",d=>{done=d});
      assert((await id("liftSave").textContent()).includes("("+choices+")"));
      await tap("liftSave");
      await p.waitForFunction(()=>!document.getElementById("liftSave").disabled);
      const msg=await id("liftMessage").textContent();
      if(msg.includes("已请求下载")){
        done??=await p.waitForEvent("download",{timeout:25000});
        await done.saveAs(file);
      }else state.err=msg.slice(0,122);
    }
  }
  Object.assign(state,{app:sha(app),inputs:paths.map(sha),ms:Date.now()-started,net,bad,output:fs.existsSync(file)?sha(file):null});
  assert.equal(net,0);assert.equal(state.app,test.version);assert.deepEqual(state.inputs,expected);
  fs.writeFileSync(json,JSON.stringify(state),{flag:"wx"});
  console.log(name,key,state.rows.length,state.ms,state.err||"ok",!!state.output);
}finally{await browser.close()}
