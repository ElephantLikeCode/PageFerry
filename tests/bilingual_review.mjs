// Use real file pickers, controls, read-back and downloads. No answer keys.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [reader,root,out,mode="save"]=process.argv.slice(2);
const read=f=>JSON.parse(fs.readFileSync(f));
const sha=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const browser=await chromium.launch({channel:process.env.PF_BROWSER||"chrome",headless:true});
const stamp=sha(reader);
try{
 for(const [key,hashes] of Object.entries(read(path.join(root,"manifest.json")))){
  const folder=path.join(root,key),dest=path.join(out,key),policies=[];
  if(fs.existsSync(path.join(dest,"run.json"))){
   const prev=read(path.join(dest,"run.json"));assert.equal(prev.stamp,stamp);
   assert.deepEqual(hashes,prev.hashes);assert.equal(prev.mode,mode);continue;
  }
  fs.mkdirSync(dest,{recursive:true});
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:840},acceptDownloads:true});
  const errors=[],issued=[],edited=[],kept=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",req=>{if(/^https?:/.test(req.url()))errors.push("network")});
  p.setDefaultTimeout(18000);
  const s=selector=>p.locator(selector),click=sel=>s(sel).first().click();
  try{
   await p.goto(pathToFileURL(path.resolve(reader)).href);
   const input=["old.pdf","new.pdf"];
   for(let i=0;i<2;i++){
    const f=path.join(folder,input[i]);
    assert.equal(sha(f),hashes[input[i]]);
    await s(i?"#fileB":"#fileA").setInputFiles({
     name:i?"论文修订稿 — Zoë ②.pdf":"研究笔记 — C. Renée ①.pdf",
     mimeType:"application/pdf",buffer:fs.readFileSync(f)
    });
   }
   assert(!await s("#autoSafe").isChecked());
   await click("#start");await s("#leafWindow[open] #proofRows .leafCase").first().waitFor();
   const total=Number(await s("#total").textContent());
   assert.equal(total,24);assert.equal(+await s("#trackN").textContent(),0);
   const lang=await p.locator("html").getAttribute("lang");
   if(await s("#proofRisks").isVisible()){
    await click("#proofRisks");
    issued.push(...await s("#citeLedger .citeItemPage").evaluateAll(list=>list.map(e=>+e.innerText.match(/[0-9]+/)[0])));
    await click("#modalX");
   }
   if(mode==="save"){
    for(let i=0;i<total;i++){
     const item=s('#proofRows .leafCase:not(:has(input:checked))').first();
     if(!await item.count())await click("#proofPending");
     const radio=item.locator('input[value="0"]');
     assert.equal(await radio.count(),1);
     const which=Number((await radio.getAttribute("name")).slice(4))+1;
     assert(!kept.includes(which));
     if(await item.locator(".citeRevise").isVisible()){
      assert(issued.includes(which));
      await item.locator(".citeRevise").click();
      assert(await s("#noteBody").inputValue());
      await click("#citeApply");
      edited.push(which);
     }else await radio.click();
     kept.push(which);
     assert.equal(+await s("#trackN").textContent(),kept.length);
    }
    const promise=p.waitForEvent("download");
    await click("#leafDownload");
    const f=await promise;
    assert.equal(await f.failure(),null);
    await f.saveAs(path.join(dest,"copy.pdf"));
   }
   assert.deepEqual(errors,[]);
   const pdf=kept.length?sha(path.join(dest,"copy.pdf")):null;
   fs.writeFileSync(path.join(dest,"run.json"),JSON.stringify({stamp,lang,hashes,mode,issued,edited,kept,pdf})+"\n",{flag:"wx"});
   console.log(key,lang,"alerts",issued.length,"confirmed edits",edited.length,"kept",kept.length);
  }catch(e){
   await p.screenshot({path:path.join(dest,"failure.png")});
   console.log(key,errors,kept.length,(await s("#proofRows").innerText({timeout:500}).catch(()=>"")).slice(0,180));
   throw e;
  }finally{await p.close()}
 }
}finally{await browser.close()}
