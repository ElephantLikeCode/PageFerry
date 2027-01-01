// Browser acceptance tests. Only generated pairs are opened, never user PDFs.
// From the project root: node tests/proof-site.mjs dist/index.html qa/first
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {proofPaper} from "./proof-files.mjs";
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const [site="dist/index.html",dir="qa/site",filter="all"]=process.argv.slice(2);
const live=/^https:\/\//.test(site),base=live?site:pathToFileURL(path.resolve(site)).href;
assert(!fs.existsSync(dir),"Use a new QA directory");
fs.mkdirSync(dir,{recursive:true});
const out=name=>path.join(dir,name);
const sha=b=>createHash("sha256").update(b).digest("hex");
const browser=await chromium.launch({channel:"chrome",headless:true});
const errors=[],cases=[];
let served;
async function run(label,width,height,fn,hash=""){
  if(filter!=="all"&&!new RegExp(filter).test(label))return;
  const p=await browser.newPage({offline:!live,locale:"zh-CN",viewport:{width,height},isMobile:width<600,hasTouch:width<600,acceptDownloads:true});
  const notes=[],requests=[],fail=[],stats={label,width,height,files:[],downloads:[]};
  p.on("pageerror",e=>fail.push(e.stack));p.on("crash",()=>fail.push("renderer crash"));
  p.on("request",r=>{if(/^https?:/i.test(r.url()))requests.push([r.url(),r.method(),r.resourceType()])});
  p.on("console",m=>{if(m.type()==="error")notes.push(m.text().slice(0,130))});
  p.setDefaultTimeout(live?60000:12000);
  const el=s=>p.locator(s),click=s=>el(s).first().click(),text=async s=>(await el(s).innerText()).trim();
  const snap=async tag=>{await p.waitForTimeout(140);await p.screenshot({path:out(label+"-"+tag+".png")})};
  const radio=(i,k)=>'input[name="leaf'+i+'"][value="'+k+'"]';
  const ready=async()=>{await p.waitForFunction(()=>document.querySelector("#leafWindow[open] .leafFrame[aria-busy=false]")&&document.getElementById("leafPage")?.width>2);assert(!await el(".proofError").count())};
  const count=async n=>assert.equal(+await el("#trackN").textContent(),n);
  async function size(){
    const readings=await p.evaluate(()=>{
      const root=document.querySelector("#leafWindow[open]")||document.querySelector("#focus");
      const nodes=[document.documentElement,root,...root.querySelectorAll(".leafTop,.leafBoard,.leafAside,.leafFrame,.leafCase,.proofRange,.leafLine,fieldset,.leafActions,.readingOverline,.papers,.editionDesk,.readerNotes")];
      return nodes.filter(n=>n.clientWidth>0&&n.scrollWidth-n.clientWidth>1).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]);
    });
    assert.deepEqual(readings,[]);
  }
  async function load(kind,n=1,auto=false,combined=false){
    const pair=await Promise.all([false,true].map(async revised=>{
      const data=await proofPaper(revised,kind,n);
      const name=(kind==="wide"?"中文文件名 ".repeat(24):"")+"Paper "+(revised?"B":"A")+".pdf";
      const file=label+"-"+(revised?"new":"old")+".pdf";
      fs.writeFileSync(out(file),data);
      stats.files[Number(revised)]={file,sha:sha(data)};
      return {name,buffer:data,mimeType:"application/pdf"};
    }));
    if(combined)await el("#pairInput").setInputFiles(pair);
    else{await el("#fileA").setInputFiles(pair[0]);await el("#fileB").setInputFiles(pair[1])}
    assert.equal(await el("#autoSafe").isChecked(),false);
    if(auto)await el("#autoSafe").check();
    await click("#start");await ready();
    assert.equal(await el("#leafWindow[data-personal]").count(),1);
    assert.equal(await el("#leafWindow [data-proof-view]").count(),3);
    stats.total=+await el("#total").textContent();
    stats.auto=+await el("#trackN").textContent();
    if(!auto)assert.equal(stats.auto,0);
    await size();
  }
  async function download(s,name,expected,kind="pdf"){
    const event=p.waitForEvent("download");
    await click(s);
    const file=label+"-"+name+"."+kind;
    const d=await event;assert.equal(await d.failure(),null);
    await d.saveAs(out(file));const data=fs.readFileSync(out(file));
    assert(data.length>20);stats.downloads.push({file,expected,sha:sha(data)});
    return out(file);
  }
  try{
    const nav=await p.goto(base+hash,{waitUntil:"load",timeout:105000});
    if(live){assert.equal(nav.status(),200);served=sha(await nav.body())}
    assert(["proof-1","proof-2","proof-3"].includes(await el('meta[name=pageferry-reader]').getAttribute("content")));
    await fn({p,stats,el,click,text,ready,count,snap,radio,size,load,download});
    assert.deepEqual(fail,[]);
    stats.requests=requests;
    assert.deepEqual(requests.filter(v=>v[2]!=="document"||v[1]!=="GET"),[]);
    if(live)assert.equal(requests.length,1);else assert.equal(requests.length,0);
    stats.ok=true;
    console.log("PASS",label,stats.total??"-",stats.auto??"-",stats.downloads.length);
  }catch(e){
    const message=String(e.stack||e).slice(0,650);
    stats.ok=false;errors.push(label);
    console.log("FAIL",label,message,fail[0]||"");
    try{
      stats.screen=(await text("body")).slice(-1200);
      stats.screenProof=await el("#leafWindow").count()?await text("#leafWindow"):"";
      stats.faults=fail;stats.error=message;stats.console=notes;
      await snap("failure");
    }catch{}
  }finally{
    cases.push(stats);fs.writeFileSync(out("runs.json"),JSON.stringify({served,cases,errors},null,2));
    await p.close();
  }
}
try{
for(const [width,height,scope]of [[1440,900,"desktop"],[390,844,"phone"],[320,693,"small"]]){
 await run("reader-"+scope,width,height,async({p,stats,el,click,text,ready,count,snap,radio,size,load,download})=>{
  const edit="核对单位后保留 14.8 km。 <正文> & 备注";
  await load("user",5,false,scope==="phone");assert.equal(stats.total,5);
  await click("#proofNext");await ready();
  assert.match(await text("#proofRows"),/14\.8 km/);assert.match(await text("#proofRows"),/连同 not 标黄/);
  await click("#proofName");assert.match(await text("#modalContent"),/Paper A\.pdf/);assert.match(await text("#modalContent"),/Paper B\.pdf/);await click("#modalX");
  await click("#leafBefore");await ready();assert.match(await text("#leafCaption"),/旧稿第 2 页/);
  await click("#leafZoom");await size();assert(await el("#leafDetails").isVisible());await click("#leafZoom");
  await click("#leafAfter");await ready();assert.match(await text("#leafCaption"),/新稿第 3 页/);
  await click(radio(2,0));await click(radio(3,1));await ready();await count(2);await size();
  await el("#leafWindow").evaluate(leaf=>leaf.scrollTop=0);await snap("selected");
  await click('[data-proof-view="pair"]');assert.equal(await el("#leafWindow").count(),0);
  await size();assert.equal(await el(".readingLayouts [data-layout=pair]").getAttribute("aria-pressed"),"true");
  assert.equal(await text(".new .excerpt u"),"not available before noon");
  await click('.readingLayouts [data-layout="margin"]');assert.equal(await el(".editionDesk").getAttribute("data-setting"),"margin");
  await size();await count(2);await snap("margin");
  await click("#leafReopen");await ready();
  assert(await el(radio(2,0)).isChecked());assert(await el(radio(3,1)).isChecked());
  await click(radio(3,-1));await count(1);
  await click("#proofUndo");await ready();await count(2);
  assert(await el(radio(3,1)).isChecked());
  await click('[data-proof-row="2"] .proofEdit');await el("#noteBody").fill(edit);
  await click("#modalActions .primary");await ready();assert.equal(await text('[data-proof-row="2"] .leafMemo q'),edit);
  await download("#leafDownload","two",2);
  await el("#modalHeading").getByText("副本已生成").waitFor();await click("#modalX");
  // Last change wins, even when a writer and a new render are pending.
  await p.evaluate(()=>{for(const k of ["0","1","-1","0","1","0"])document.querySelector('input[name=leaf3][value="'+k+'"]').click()});
  await ready();await count(2);assert(await el(radio(3,0)).isChecked());
  await download("#leafDownload","short",2);await click("#modalX");
  await click("#proofNext");await ready();await click(radio(4,-1));await count(2);
  await click("#proofPending");await ready();assert(await el('[data-proof-row="0"]').isVisible());
  await click("#proofExport");const state=await download("#save","progress",null,"json");
  if(await el("#modal").isVisible())await click("#modalX");
  await click(radio(0,0));await ready();await count(3);
  await click("#proofExport");await el("#sessionFile").setInputFiles(state);
  await click("#restoreOK");await ready();await count(2);
  await click("#proofNext");await ready();assert(await el(radio(3,0)).isChecked());
  await click(radio(3,-1));await click("#leafOwn");assert.match(await text("#modalHeading"),/更换文件/);await click("#modalActions .danger");await el("#home").waitFor();assert.equal(await el("#leafWindow").count(),0);
 });
}
for(const kind of ["turn","wide","empty","duplicate","mixed","retained","issue-erase","issue-repeat","issue-doi-conflict","issue-same"]){
 await run(kind,kind==="wide"?320:1180,kind==="wide"?700:800,async({p,stats,el,click,text,ready,count,snap,radio,size,load,download})=>{
   await load(kind,kind==="mixed"?5:1,kind.startsWith("issue-"));await snap("open");
   if(kind.startsWith("issue-")){
     if(kind==="issue-doi-conflict"||kind==="issue-erase")await count(0);
     if(kind==="issue-erase")assert.equal(await el('#proofRows input[value="0"]').count(),0);
     await click('[data-proof-view=margin]');await size();await click("#leafReopen");await ready();return;
   }
   if(kind==="wide"){await click(".proofExpand");await size();await click(".proofExpand")}
   if(kind==="empty"){assert.equal(await el(".leafMemo").count(),0)}
   if(kind==="mixed"){
     assert.equal(stats.total,5);await click("#proofNext");await ready();await size();await click("#proofNext");await ready();await size();await snap("pin");
     await click('[data-proof-view=pair]');await click("#leafReopen");await ready();await click("#proofPrev");await ready();await click("#proofPrev");await ready();
   }
   await click(radio(0,0));
   if(kind==="duplicate"){
     assert.match(await text("#modalHeading"),/重复/);await click("#modalX");await count(0);
     assert(!await el(radio(0,0)).isChecked());await click(radio(0,0));await click("#modalActions .primary");
   }
   await ready();await count(1);await snap("chosen");
   await download("#leafDownload","selected",kind==="duplicate"||kind==="retained"?2:1);
 });
}
for(const auto of [true,false]){
 await run(auto?"automatic":"batch",1280,810,async({stats,el,click,text,count,ready,snap,radio,size,load,download})=>{
  await load("volume",132,auto);assert.equal(stats.total,132);
  if(auto){assert(stats.auto>60);await click("#proofAuto");await click("#retractAuto");await click("#confirmRetract");await count(0);await click("#undo");await count(stats.auto);await click("#leafReopen")}
  else{await click("#proofBatch");await click("#applyBatch");assert(+await el("#trackN").textContent()>60)}
  await ready();const n=+await el("#trackN").textContent();await snap("large");await size();
  await click("#proofExact");await ready();assert.match(await text("#leafAfter"),/副本/);
  await click("#proofNext");await ready();await count(n);await snap("large-saved");
  await download("#leafDownload","volume",n);
 });
}
for(const hash of ["#leaf","#study","#margin"]){
 await run(hash.slice(1),375,812,async({p,el,click,text,count,ready,snap,radio,size,download})=>{
  if(hash!=="#leaf"){
    await el(".editionDesk").waitFor();assert.equal(await el(".editionDesk").getAttribute("data-setting"),hash==="#study"?"pair":"margin");
    await click("#leafReopen");
  }
  await ready();await click(radio(1,1));await ready();await count(1);
  await click("[data-proof-view=margin]");await size();assert.equal(await el(".editionDesk").getAttribute("data-setting"),"margin");
  await click("#leafReopen");await ready();assert(await el(radio(1,1)).isChecked());await snap("return");
  await download("#leafDownload","demo",1);
 },hash)
}
}finally{await browser.close()}
assert.deepEqual(errors,[]);
console.log("OK",cases.length,served||sha(fs.readFileSync(site)));
