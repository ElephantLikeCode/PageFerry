// Exercise public UI, offline. Usage: node tests/edition-ledger.mjs dist/PageFerry-Proof.html qa/ledger
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [book,out,...filter]=process.argv.slice(2);
const name=fileURLToPath(import.meta.url),demo=path.resolve(path.dirname(name),"../examples");
const base=pathToFileURL(path.resolve(book)).href;
const sha=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const browser=await chromium.launch({channel:"chrome",headless:true});
const suites=[
 ["harbour",1380,900,"link"],
 ["harbour",320,720,"home"],
 ["harbour",390,844,"files"],
 ["reviewers",1420,960,"link"],
 ["reviewers",375,812,"home"],
 ["reviewers",320,720,"files"]
];
try{
 for(const [kind,width,height,entry] of suites){
  const label=kind+"-"+width,team=kind==="reviewers";
  if(filter.length&&!filter.includes(label))continue;
  const dir=path.resolve(out,label);
  const entryUrl=entry==="link"?base+(team?"#reviewers":"#citations"):base;
  const inputs=["old","new"].map(s=>path.join(demo,kind+"-"+s+".pdf"));
  const log={label,entry,kind,stamp:sha(book),driver:sha(name),input:inputs.map(sha),files:{}};
  fs.mkdirSync(dir,{recursive:true});
  const p=await browser.newPage({acceptDownloads:true,offline:true,locale:"zh-CN",viewport:{width,height}});
  const issues=[];
  p.setDefaultTimeout(30000);
  p.on("pageerror",e=>issues.push(e.message));
  p.on("request",r=>{if(/^https?:/i.test(r.url()))issues.push("external connection")});
  const $=s=>p.locator(s).first(),click=s=>$(s).click(),text=s=>$(s).innerText({timeout:3000});
  const shot=s=>p.screenshot({path:path.join(dir,s+".png")});
  const selected=async n=>assert.equal(+await $("#trackN").textContent(),n);
  const fit=async()=>{
   const overflow=await p.evaluate(()=>{
    const active=document.querySelector("#modal[open]")||document.querySelector("#leafWindow[open]")||document.documentElement;
    return [document.documentElement,active,...active.querySelectorAll(".reviewText,.citeItem,#modalContent,.citeCheck,.leafCase,.proofLinks,.proofRange")].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]);
   });
   assert.deepEqual(overflow,[]);
  };
  const ready=async()=>{
   await p.waitForFunction(()=>document.querySelector('#leafWindow[open][data-personal] .leafFrame[aria-busy=false]')&&document.querySelector('#leafPage')?.width>2);
   assert.equal(await p.locator(".proofError").count(),0);
   await fit();
  };
  async function download(sel,file){
   const job=p.waitForEvent("download");await click(sel);
   const d=await job;assert.equal(await d.failure(),null);
   const f=path.join(dir,file);await d.saveAs(f);log.files[file]=sha(f);
   if(file.endsWith(".pdf")){
    await p.getByText("副本已生成",{exact:true}).first().waitFor();
    await fit();await shot(file+"-summary");
    assert(await $("#handoverShow").isVisible());
    await click("#handoverShow");await fit();
    assert(!await $("#handoverNames").isChecked());
    const total=file==="mixed.pdf"?2:file==="team.pdf"?6:file==="originals.pdf"?4:1;
    const summary=await text("#handoverSummary");
    assert(summary.includes("写入 "+total+" 条"),summary);
    assert.equal(await p.locator(".handoverLine").count(),team?6:3);
    assert.equal(await p.locator("#handoverWho option").count(),team?4:2);
    const edited=["mixed.pdf","team.pdf"].includes(file);
    assert.equal(await $("#handoverEdited").isVisible(),edited);
    assert.equal(await p.locator(".handoverLine .changed").count(),edited?1:0);
    if(file==="mixed.pdf"){
     assert.match(await text("#handoverBody"),/引用 12 分钟/);
     assert.match(await text("#handoverBody"),/引用 18 分钟/);
     assert.equal(await p.locator(".handoverFlag").count(),1);
    }
    const receipt=async(named)=>{
     if(named)await $("#handoverNames").check();
     const done=p.waitForEvent("download");await click("#handoverSave");
     const target=path.join(dir,file+(named?"-names":"-groups")+".txt");
     const download=await done;
     assert(download.suggestedFilename().endsWith(".txt"));await download.saveAs(target);
     log.files[path.basename(target)]=sha(target);
     const data=fs.readFileSync(target,"utf-8");
     assert(data.includes("写入 "+total+" 条"));
     for(const title of team?["徐叶","G. Ong","周苓"]:["林澄"])assert.equal(data.includes(title),named);
     for(const term of ["18 分钟","图注里","查一下","晚高峰","12 min",".pdf","12 分钟","ticket validation","weekday and weekend"])assert(!data.includes(term));
     assert(!data.includes(path.basename(inputs[0])));
     assert.equal(data.includes("已改笔记"),edited);
    };
    await shot(file+"-sheet");await receipt(false);
    if(team){
     const id=await p.locator('#handoverWho option').evaluateAll(a=>a.find(t=>t.textContent.includes("周苓")).value);
     await $("#handoverWho").selectOption(id);await fit();
     assert.equal(await p.locator(".handoverLine").count(),2);
     assert(!/徐叶|G\. Ong/.test(await text("#handoverBody")));
     if(file==="team.pdf"){
      assert.match(await text("#handoverBody"),/图注里写 12 min/);
      assert.match(await text("#handoverBody"),/图注里写 18 min/);
      await shot("filtered");
      await $("#handoverNames").check();
      const pending=p.waitForEvent("download");await click("#handoverSave");
      const dest=path.join(dir,"one-author.txt");await(await pending).saveAs(dest);
      log.files["one-author.txt"]=sha(dest);
      const excerpt=fs.readFileSync(dest,"utf-8");
      assert(excerpt.includes("周苓")&&excerpt.includes("写入 2 条"));
      assert(!/G\. Ong|徐叶|晚高峰|\.pdf/.test(excerpt));
     }
     await $("#handoverWho").selectOption("-1");
     assert(!await $("#handoverNames").isChecked());
    }
    await receipt(true);
    const another=[];
    const catchDownload=d=>another.push(d.suggestedFilename());
    p.on("download",catchDownload);
    await click("#modalActions button:first-child");await fit();
    await p.getByText("副本已生成",{exact:true}).first().waitFor();
    assert.deepEqual(another,[]);p.off("download",catchDownload);
   }
   if(await $("#modal").isVisible())await click("#modalX");
   return f;
  }
  async function restore(n,undo){
   await click("#proofExport");const state=await download("#save","progress.json");
   await click("#proofUndo");await ready();await selected(undo);
   await click("#proofExport");await $("#sessionFile").setInputFiles(state);await click("#restoreOK");await ready();await selected(n);
  }
  async function layouts(n){
   await click('[data-proof-view="pair"]');
   assert.equal(await p.locator('#leafWindow').count(),0);
   assert.equal(await $(".readingLayouts [data-layout=pair]").getAttribute("aria-pressed"),"true");
   await click('.readingLayouts [data-layout="margin"]');
   assert.equal(await $(".editionDesk").getAttribute("data-setting"),"margin");
   await click("#leafReopen");await ready();await selected(n);
  }
  try{
   await p.goto(entryUrl);
   if(entry==="home"){
    if(team)await click("#teamNotes");
    else await click("#citationDemo");
   }else if(entry==="files"){
    await $("#fileA").setInputFiles(inputs[0]);await $("#fileB").setInputFiles(inputs[1]);
    assert(!await $("#autoSafe").isChecked());await click("#start");
   }
   await ready();await selected(0);
   assert.equal(+await $("#total").textContent(),team?6:3);
   await shot("sheet");
   if(!team){
    await click("#proofRisks");await fit();await shot("marks");
    assert.equal(await p.locator("#citeLedger .citeItem").count(),2);
    assert.match(await text("#citeLedger"),/18\s*分钟\s*→\s*12\s*分钟/);
    assert.match(await text("#citeLedger"),/72\s*%\s*→\s*78\s*%/);
    await click("#citeLedger button");await ready();
    await click('.citeRevise');await fit();await shot("preview");
    assert.match(await $("#noteBody").inputValue(),/12\s*分钟/);
    await click("#modalX");await selected(0);
    await click(".citeRevise");await $("#noteBody").fill("星期五 < 20 分钟　待核对");await click("#citeApply");
    await ready();await selected(1);
    assert.match(await text("#proofRows"),/星期五 < 20 分钟/);
    await click("#proofUndo");await ready();await selected(0);
    await click(".citeRevise");await click("#citeApply");await ready();await selected(1);
    await restore(1,0);await layouts(1);
    await click("#proofRisks");
    assert.match(await text("#citeLedger"),/笔记已改/);
    await click("#citeLedger button");await ready();
    await click('input[name="leaf1"][value="0"]');await ready();await selected(2);
    await click('#proofRisks');const file=await download("#citeSave","ledger.txt");
    const memo=fs.readFileSync(file,"utf-8");
    for(const label of ["原笔记","引用 18 分钟","编辑后","图注中写 72%","保留当前笔记","林澄"])assert(memo.includes(label),label);
    assert.match(memo,/引用 12\s*分钟/);
    await download("#leafDownload","mixed.pdf");
   }else{
    const panel=async()=>{
     await click("#reviewHome");await fit();
     assert.equal(await p.locator("#reviewList input").count(),4);
     assert.equal(await p.locator("#reviewList input:checked").count(),0);
     assert(await $("#reviewApply").isDisabled());
    };
    const commit=async()=>{
     await click("#reviewApply");
     await $("#modal").waitFor({state:"hidden"});await ready();
    };
    await panel();await shot("review");
    await click("#reviewList input");
    assert(await $("#reviewEvery").evaluate(e=>e.indeterminate));
    await commit();await selected(1);await click("#proofUndo");await ready();await selected(0);
    await panel();await click("#reviewEvery");await commit();await selected(4);
    await click("#proofUndo");await ready();await selected(0);
    const options=p.locator(".reviewOptions input[type=radio]");
    assert.equal(await options.count(),3);
    await options.nth(1).click();await ready();await selected(1);
    assert.match(await text("#proofRows"),/已选作者回复/);
    await download("#leafDownload","quote.pdf");
    await click("#proofUndo");await ready();await selected(0);
    await panel();await click("#reviewEvery");await commit();await selected(4);
    await restore(4,0);await layouts(4);
    await download("#leafDownload","originals.pdf");
    await click("#proofRisks");await fit();
    assert.equal(await p.locator("#citeLedger button").count(),1);
    await click("#citeLedger button");await ready();
    const edit=$(".citeRevise");
    assert(await edit.isVisible());
    await edit.click();assert.match(await $("#noteBody").inputValue(),/12 min/);
    await click("#citeApply");await ready();await selected(5);
    if(!await $('input[name="leaf1"][value="0"]').isVisible()){await click("#proofPending");await ready()}
    await click('input[name="leaf1"][value="0"]');await ready();await selected(6);
    await shot("final");
    await download("#leafDownload","team.pdf");
   }
   assert.deepEqual(issues,[]);assert.deepEqual(inputs.map(sha),log.input);
   fs.writeFileSync(path.join(dir,"run.json"),JSON.stringify(log));
   console.log(label,entry,"verified",Object.keys(log.files).length);
  }catch(e){
   await shot("failed").catch(()=>{});
   console.log(label,issues,(await text("#modalContent").catch(()=>"")).slice(0,140),(await text("#proofRows").catch(()=>"")).slice(0,160));
   throw e;
  }finally{await p.close()}
 }
}finally{await browser.close()}
