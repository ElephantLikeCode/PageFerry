// Offline acceptance test. Exercise the real user controls with no location oracle.
// node tests/note-review.mjs dist/PageFerry.html qa/cases qa/downloads
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {pathToFileURL,fileURLToPath} from "node:url";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [file,pairs,out,...sets]=process.argv.slice(2);
const read=f=>JSON.parse(fs.readFileSync(f)),sha=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const base=pathToFileURL(path.resolve(file)).href,stamp=sha(file);
const driver=sha(fileURLToPath(import.meta.url));
const browser=await chromium.launch({channel:"chrome",headless:true});
const plan=read(path.join(pairs,"ready.json"));
try{
 for(const variant of ["verbatim","amended"])for(const [key,rec] of Object.entries(plan.records)){
  if(sets.length&&!sets.includes(key))continue;
  const d=path.join(out,variant,key),receipt=path.join(d,"run.json");
  if(fs.existsSync(receipt)){
   const past=read(receipt);
   assert.equal(past.driver,driver);assert.equal(past.stamp,stamp);assert.equal(past.lock,rec.lock);
   assert.equal(past.pdf,sha(path.join(d,"copy.pdf")));continue;
  }
  const dir=path.join(pairs,"pairs",key),files=["old.pdf","new.pdf"].map(f=>path.join(dir,f));
  assert.deepEqual(files.map(sha),rec.input);assert.equal(rec.n,24);
  const p=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1330,height:905},acceptDownloads:true});
  const problems=[];
  p.setDefaultTimeout(35000);
  p.on("pageerror",e=>problems.push(e.message));
  p.on("request",r=>{if(/^https?:/i.test(r.url()))problems.push("Unexpected network access")});
  const $=s=>p.locator(s),click=s=>$(s).first().click();
  const ready=()=>p.waitForFunction(()=>document.querySelector('#leafWindow[open][data-personal] .leafFrame[aria-busy=false]'));
  const changed=[],kept=[];
  async function download(selector,name){
   const done=p.waitForEvent("download");await click(selector);
   const f=await done;assert.equal(await f.failure(),null);const target=path.join(d,name);await f.saveAs(target);
   return sha(target);
  }
  try{
   await p.goto(base);
   await $("#fileA").setInputFiles(files[0]);await $("#fileB").setInputFiles(files[1]);
   assert(!await $("#autoSafe").isChecked());
   await click("#start");await ready();assert.equal(+await $("#trackN").textContent(),0);
   const n=+await $("#total").textContent();assert.equal(n,rec.n);
   await click("#proofRisks");assert.equal(await $("#citeLedger .citeItem").count(),12);
   const prompts=await $("#citeLedger .citeItemPage").evaluateAll(list=>list.map(e=>+e.innerText.match(/[0-9]+/)[0]));
   await click("#modalX");
   while(kept.length<n){
    // Same policy for every case. Resolve all offered, unambiguous
    // targets. The alternative run accepts a preview exactly as shown.
    const first=$('#proofRows .leafCase:not(:has(input:checked))').first();
    if(!await first.count()){
     await click("#proofPending");
     assert(await first.count());
    }
    const radio=first.locator('input[value="0"]');
    assert.equal(await radio.count(),1);const order=1+Number((await radio.getAttribute("name")).slice(4));
    assert(!kept.includes(order));
    if(variant==="amended"&&await first.locator(".citeRevise").isVisible()){
     assert(prompts.includes(order));
     await first.locator(".citeRevise").click();
     assert(await $("#noteBody").inputValue());await click("#citeApply");
     changed.push(order);
    }else await radio.click();
    kept.push(order);
    assert.equal(+await $("#trackN").textContent(),kept.length);
   }
   await ready();
   await click("#proofRisks");assert.equal(await $("#citeLedger .citeItem").count(),12);
   fs.mkdirSync(d,{recursive:true});
   const log=await download("#citeSave","check.txt");await click("#modalX");
   const pdf=await download("#leafDownload","copy.pdf");
   assert.deepEqual(files.map(sha),rec.input);assert.deepEqual(problems,[]);
   const data={key,lock:rec.lock,stamp,driver,prompts,changed,kept,pdf,log};
   fs.writeFileSync(receipt,JSON.stringify(data),{flag:"wx"});
   console.log(variant,key,n,changed.length,prompts.length);
  }catch(e){console.log(key,variant,problems,kept,changed,(await $("#proofRows").innerText().catch(()=>"")).slice(0,190));throw e}
  finally{await p.close()}
 }
}finally{await browser.close()}
