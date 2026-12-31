// Browser controls for the compound preview. All example marks come from
// the local generator. No answer key or private test hook in the reader.
import fs from "node:fs";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import {register,blueNote,bottleNote} from "../tools/folio-jar.mjs";
const root=new URL("../",import.meta.url);
const output=fileURLToPath(new URL("qa/anchors/",root));
fs.mkdirSync(output,{recursive:true});
const preview="dist/PageFerry-Compound-Preview.html";
const html=fs.readFileSync(new URL(preview,root),"utf8");
for(const sig of ["window.testing","evidence52","paperSnapshot49"])assert(!html.includes(sig));
const engine=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
async function fresh(width,fragment="",colorScheme="light",file=preview){
  const page=await engine.newPage({offline:true,locale:"zh-CN",colorScheme,
    viewport:{width,height:width>=1200?912:width>=700?900:width>=375?820:715}});
  page.on("request",req=>{if(/^https?:/.test(req.url()))errors.push("network")});
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(23000);
  await page.goto(new URL(file+fragment,root).href);
  const $=id=>page.locator("#"+id);
  const click=async id=>await $(id).click();
  async function frame(name){
    await page.evaluate(()=>document.fonts.ready);
    const wide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#home,.specimen,.specimenEnd,.variant,#paperDemo,#folioExamples,#modal,#modalContent,#modalActions,#modalHeading,#slipLaunch,.slipList,.slipItem,.slipBody,.slipHead,.slipQuote,.slipCopy,.slipNote,.slipCue,.slipSelect,.proofSpread,.proofSpread article,.proofLead,.proofText,.proofMemo,.anchorConflict,.anchorTitle,.anchorPlace,.proofReceipt li"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth]));
    assert.deepEqual(wide,[],name+"/"+width);
    assert.deepEqual(errors,[]);
    if(name)await page.screenshot({path:output+name+"-"+width+".png"});
  }
  const count=async n=>assert.equal(await $("trackN").innerText(),String(n));
  const close=async()=>{await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"})};
  const offer=async()=>{
    await click("overview");await $("indexRows").waitFor();
    const group=page.locator('#indexFilters [data-slice="wrap"]');
    if(!await group.isVisible()||!await group.isEnabled())return false;
    await group.click();return true;
  };
  const open=async()=>{
    assert(await offer());await click("openCutDesk");await $("slipExit").waitFor();
  };
  async function exportOne(name,reverse=false){
    await click("exportBtn");const saved=page.waitForEvent("download");await click("savePDF");
    const path=output+name+"-"+width+".pdf";
    await(await saved).saveAs(path);await $("again").waitFor();await close();
    const doc=await PDFDocument.load(fs.readFileSync(path));assert.equal(doc.getPageCount(),3);
    for(const [i,p]of doc.getPages().entries()){
      const items=(p.node.Annots()?.asArray()||[]).map(ref=>doc.context.lookup(ref));
      assert.equal(items.length,i===1?1:0);
      if(i!==1)continue;
      const first=items[0],get=n=>first.get(PDFName.of(n));
      assert.equal(String(get("Subtype")),"/Highlight");
      assert.equal(get("Contents").decodeText(),blueNote);
      const q=get("QuadPoints").asArray().map(x=>x.asNumber());
      assert.equal(q.length,reverse?16:8);
      assert(q[0]>190&&q[0]<260&&q[1]>552&&q[1]<571&&q[5]<552&&q[5]>540);
      if(reverse)assert(Math.abs(q[8]-55)<2&&q[9]>531&&q[9]<550);
    }
  }
  return {page,$,click,open,offer,count,close,frame,exportOne};
}
async function inspect(width,fragment,dark){
  const {page,$,click,open,count,close,frame,exportOne}=await fresh(width,fragment,dark?"dark":"light");
  try{
    if(!fragment){
      await $("paperDemo").waitFor();await frame("cover");
      if(width===768){
        await click("moreSamples");
        await page.locator("#otherSamples button").filter({hasText:"蓝罐"}).click();
      }else await click("paperDemo");
    }
    await $("slipExit").waitFor();await count(0);
    const list=page.locator(".slipItem");
    assert.equal(await list.count(),2);
    assert.equal(await list.nth(0).locator(".slipPick").count(),1);
    assert.equal(await list.nth(1).locator(".slipPick").count(),0);
    assert.match(await list.first().innerText(),/第 1 个候选，共 3 个/);
    assert.match(await list.first().innerText(),/第 1、3 页/);
    assert((await list.nth(1).innerText()).includes(bottleNote));
    assert.match(await list.nth(1).innerText(),/not/);
    assert.match(await list.nth(1).innerText(),/前文有改动/);
    await frame("desk");assert(!await $("slipAll").isChecked());
    assert(await $("slipSave").isDisabled());
    await click("slipAll");assert(await $("readThese").isDisabled());
    await close();await count(0);await open();
    assert(!await $("slipAll").isChecked());
    await click("readThese");await $("proofChoose").waitFor();
    await frame("pair");
    assert.match(await $("proofChoose").innerText(),/第 2 页/);
    assert.equal(await page.locator(".anchorTitle").count(),2);
    assert.match(await page.locator(".proofSpread").innerText(),/Bristol-↵glazed/);
    await click("proofLater");await click("proofApply");await count(0);
    await open();await click("readThese");await click("proofChoose");await count(0);
    await frame("receipt");await click("proofBack");await click("proofChoose");await click("proofApply");
    await count(1);await exportOne("read");await click("undo");await count(0);
    await open();await click("slipAll");await click("slipSave");await count(1);
    await exportOne("group");await click("undo");await count(0);
    assert.deepEqual(errors,[]);
    console.log("demo",width,dark?"dark":"light","OK");
  }finally{await page.close()}
}
async function tryFile(mode,width,file=preview){
  const {page,$,click,open,offer,count,exportOne,frame}=await fresh(width,"","light",file);
  try{
    for(const [side,id]of ["fileA","fileB"].entries()){
      const buf=await register(!!side,mode);
      if(mode==="normal"||mode==="reverse")fs.writeFileSync(output+mode+"-"+side+".pdf",buf);
      await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer:buf});
    }
    await $("autoSafe").check();await click("start");await $("work").waitFor();
    await count(0);
    const positive=file===preview&&["normal","reverse"].includes(mode);
    if(positive){
      await open();await frame("input-"+mode);assert.equal(await page.locator(".slipPick").count(),1);
      await click("slipAll");await click("slipSave");await count(1);
      await exportOne("file-"+mode,mode==="reverse");await click("undo");await count(0);
    }else if(await offer()){
      assert(!await $("openProofSheets").isVisible(),mode);
      if(await $("openCutDesk").isVisible()){
        await click("openCutDesk");assert.equal(await page.locator(".slipPick").count(),0,mode);
        if(mode==="section"||mode==="overlap")await frame("hold-"+mode);
      }
    }
    assert.deepEqual(errors,[]);
    console.log("upload",file===preview?"trial":"control",mode,width,"OK");
  }finally{await page.close()}
}
try{
  for(const [width,link,dark]of [[1360,"",false],[375,"",false],[768,"",false],[320,"#jar",true]])await inspect(width,link,dark);
  await tryFile("normal",1360,"dist/index.html");
  for(const [i,mode]of ["normal","reverse","section","left","right","direction","overlap","spaced","joined","solid","occupied"].entries()){
    await tryFile(mode,[1360,375,320,768][i%4]);
  }
}finally{await engine.close()}
