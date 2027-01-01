// Offline end-to-end tests. Only visible controls and public sample files.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";
import {pathToFileURL} from "node:url";

const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [directory,outputs,mode="core"]=process.argv.slice(2);
const root=path.resolve(directory);
mkdirSync(outputs,{recursive:true});
const browser=await chromium.launch({channel:process.env.PF_BROWSER||"chrome",headless:true});
const errors=[];
try{
 for(const lang of ["zh","en"]){
  const html=path.join(root,lang==="zh"?"":"en","index.html");
  const origin=pathToFileURL(html).href;
  const source=readFileSync(html,"utf8");
  assert(!source.includes("\uFFFD"));
  assert(source.includes('<meta charset="utf-8">'));
  const issue=err=>{errors.push(String(err));console.log("Problem",String(err).slice(0,128))};
  const run=async(width,task)=>{
   const page=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width,height:width<500?690:860}});
   page.setDefaultTimeout(30000);
   page.on("pageerror",issue);
   page.on("request",r=>{if(/^https?:/i.test(r.url()))issue("External request while processing "+r.url())});
   const pick=id=>page.locator("#"+id);
   const load=async hash=>{
    await page.goto("about:blank");
    await page.goto(origin+(hash||""));
   };
   const transfer=async(id,file)=>{
    const pending=page.waitForEvent("download");await pick(id).click();
    const down=await pending;
    assert.equal(await down.failure(),null);
    await down.saveAs(path.join(outputs,lang+"-"+file));
    return readFileSync(path.join(outputs,lang+"-"+file));
   };
   const fit=async name=>{
    const extra=await page.evaluate(()=>{
     const box=document.querySelector("dialog[open]");
     return Math.max(document.documentElement.scrollWidth-window.innerWidth,box?box.scrollWidth-box.clientWidth:0);
    });
    if(extra>1)issue([lang,width,name,"extra width",extra]);
   };
   try{await task({page,pick,load,transfer,fit})}finally{await page.close()}
  };
  if(mode!=="all-samples")for(const width of [320,1280]){
   await run(width,async({page,pick,load,transfer,fit})=>{
    await load();
    assert.equal(await page.locator("html").getAttribute("lang"),lang==="en"?"en":"zh-CN");
    await fit("home");
    await pick("readingMode").click();await pick("browse").click();await pick("shelfNav").waitFor();
    await page.keyboard.press("Escape");await pick("modal").waitFor({state:"hidden"});
    assert.equal(await pick("readingMode").getAttribute("aria-pressed"),"true");
    await pick("transferMode").click();await pick("lessonButton").focus();await page.keyboard.press("Enter");
    await pick("lessonNext").waitFor();await page.keyboard.press("Escape");await pick("home").waitFor();
    assert.equal(await pick("primer").isVisible(),false);
    await load("#guide");await pick("lessonNext").waitFor();await fit("step1");
    assert.equal(await page.locator("#primer blockquote mark").count(),1);
    await pick("lessonNext").click();await fit("step2");
    assert.match(await pick("primer").innerText(),/18/);assert.match(await pick("primer").innerText(),/12/);
    await pick("lessonUpdate").click();await page.locator("#lessonSave:enabled").waitFor();
    await pick("lessonBack").click();await pick(width===320?"lessonKeep":"lessonUpdate").click();
    await page.locator("#lessonSave:enabled").waitFor();await fit("step3");
    const pdf=await transfer("lessonSave",(width===320?"keep":"edit")+".pdf");
    assert(pdf.toString("ascii",0,5)==="%PDF-");
    await pick("lessonDone").click();await pick("home").waitFor();
    assert(!page.url().endsWith("#guide"));
    if(width===1280){
     await pick("licenseLink").click();await pick("noticeText").waitFor();await fit("notices");
     const notice=await transfer("saveNotice","notices.txt");
     assert.equal(notice.toString("hex",0,3),"efbbbf");
     assert.deepEqual(notice,readFileSync(path.join(root,"PageFerry-LICENSES.txt")));
     const text=new TextDecoder("utf-8",{fatal:true}).decode(notice);
     assert.equal(text.split("\r\n")[0],"PageFerry 0.13.0 - Third-party notices");
     assert(text.includes("Clément Vasseur")&&text.includes("Timo Teräs"));
     assert.equal(await pick("noticeText").textContent(),text);
     await pick("noticeExit").click();
     await pick("help").click();await transfer("exampleOld","draft.pdf");await transfer("exampleNew","revision.pdf");
     await page.keyboard.press("Escape");await pick("readingMode").click();
     await pick("fileA").setInputFiles(path.join(outputs,lang+"-draft.pdf"));await pick("start").click();
     await pick("scanList").waitFor();await fit("inventory");
     const md=await transfer("scanSave","excerpts.md");
     assert.equal(md.toString("hex",0,3),"efbbbf");
     const notes=new TextDecoder("utf-8",{fatal:true}).decode(md);
     assert(notes.includes("18")&&!notes.includes("\uFFFD"));
     assert(notes.includes(lang==="zh"?"林澄":"C. Lin"));
     assert(notes.startsWith(lang==="zh"?"# 阅读摘录":"# Reading notes"));
     assert(notes.includes(lang==="zh"?"## 第 1 页":"## Page 1"));
    }
    console.log(lang,width,"lesson, files and navigation verified");
   });
  }
  if(mode==="all-samples"||mode==="full"){
   await run(390,async({page,pick,load,fit})=>{
    const seen=new Set();
    for(let k=0;k<5;k++){
     await load("#samples");const tabs=page.locator("#shelfNav button");
     await tabs.nth(k).click();
     const ids=await page.locator("#otherSamples button").evaluateAll(nodes=>nodes.map(b=>b.dataset.exercise));
     assert.equal(ids.length,[4,5,8,5,4][k]);
     for(const [i,id] of ids.entries()){
      assert(!seen.has(id));seen.add(id);
      if(i){await load("#samples");await tabs.nth(k).click()}
      console.log(lang,k+1,id);
      await page.locator("#otherSamples [data-exercise="+id+"]").click();
      const target=id==="lesson"?"lessonNext":id==="extract"?"scanList":"work";
      await pick(target).waitFor({timeout:75000});await fit(id);
      if(id==="lesson")await pick("lessonExit").click();
     }
    }
    assert.equal(seen.size,26);
   });
  }
 }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
