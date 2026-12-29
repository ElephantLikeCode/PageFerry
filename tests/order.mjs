// The decision must stay explicit with or without automatic transfer.
// Test a full round trip through the actual UI and independently read the PDF.
import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const folder=path.resolve("qa/order");
fs.mkdirSync(folder,{recursive:true});
const file=n=>path.join(folder,n+".pdf");
async function generate(name,pattern,old=false){
  const doc=await Doc.create(),ctx=doc.context;
  for(const [i,k] of [...pattern].entries()){
    const p=doc.addPage([540,700]);
    if(k!=="_"){
      const s={a:"First entry. A visit to the harbour.",b:"Final checklist. Five observations.",c:"Changes to the field journal.",z:"This is a different field journal."}[k];
      for(let j=0;j<5;j++)p.drawText(s,{x:30,y:626-j*60,size:19});
    }
    if(!old)continue;
    for(let j=0;j<3;j++){
      const x=45+75*j,y=200+30*i;
      const d=ctx.obj({Type:"Annot",P:p.ref,Subtype:"Ink",F:4,C:[.84,.21,.06],Rect:[x-2,y-2,x+52,y+42],
        BS:{W:2,S:"S"},InkList:[[x,y,x+25,y+40,x+50,y]],T:Hex.fromText("Field journal"),
        Contents:Hex.fromText("sheet-"+i+"-"+j),NM:Hex.fromText("line"+i+"-"+j)});
      p.node.addAnnot(ctx.register(d));
    }
  }
  fs.writeFileSync(file(name),await doc.save({useObjectStreams:false}));
}
await generate("old","a__b",true);
await generate("oldpad","___",true);
await generate("pad","c___");
await generate("spacer","c__a_");
await generate("empty","____");
await generate("short","__");
for(const [k,s]of Object.entries({new:"ca__b",middle:"a_c_b",ambiguous:"ca___b",deleted:"ca_b",reordered:"cb__a",changed:"cz__b"}))await generate(k,s);
await run(async page=>{
  const q=s=>page.locator(s),id=k=>q("#"+k),tap=k=>id(k).click();
  page.setDefaultTimeout(35000);
  const size=async(width,height)=>page.setViewportSize({width,height});
  const stage=async (k,auto=true,source="old")=>{
    await id("pairInput").setInputFiles([file(source),file(k)]);
    await id("autoSafe").setChecked(auto);
    await tap("start");await id("work").waitFor();
    await q("#list [data-row='1']").click();
    await q("#canvasold[data-ready]").waitFor();
  };
  const shot=async (name,w,h)=>{
    await size(w,h);
    await page.mouse.move(w-8,h-8);await page.evaluate(()=>document.fonts.ready);
    const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll(".orderTable,#modalContent,#modalActions")].map(x=>x.scrollWidth-x.clientWidth)));
    assert.ok(overflow<=1,name+" overflow "+overflow);
    await page.screenshot({path:path.join(folder,name+".png"),animations:"disabled"});
  };
  const download=async (button,name)=>{
    const pending=page.waitForEvent("download");
    await tap(button);await (await pending).saveAs(path.join(folder,name));
  };
  const restart=async()=>{
    await size(1366,880);
    await tap("restart");
    if(await q("#modal[open]").count())await q("#modalActions .danger").click();
    await id("home").waitFor();
  };
  const count=async n=>assert.equal(await id("trackN").textContent(),String(n));
  await stage("new");await count(2);
  assert.equal(await q("[data-alt]").count(),2);
  assert.equal(await q('[data-alt][aria-pressed="true"]').count(),0);
  await shot("choose",1366,880);
  await tap("inspectOrder");await count(2);
  assert.deepEqual(await q(".orderTable td").allTextContents(),["第 2 页","第 3 页","3 个","第 3 页","第 4 页","3 个"]);
  await shot("confirm",1366,880);await shot("small",375,750);await shot("narrow",320,640);
  await tap("modalX");await count(2);
  await tap("inspectOrder");await tap("acceptSheetOrder");await count(4);
  await tap("undo");await count(2);
  await size(1366,880);
  await tap("inspectOrder");await tap("acceptSheetOrder");await count(4);
  await tap("exportBtn");await download("save","sheet-order.json");
  const record=JSON.parse(fs.readFileSync(path.join(folder,"sheet-order.json"),"utf8"));
  assert.deepEqual(record.rows.map(r=>r.to.page),[1,2,3,4]);
  assert.deepEqual(record.rows.map(r=>[r.manual,r.byRule]),[[false,true],[true,false],[true,false],[false,true]]);
  await tap("exportBtn");await tap("proof");await q("#fullCanvas[data-ready]").waitFor();
  await download("proofSave","verified.pdf");await id("again").waitFor();
  const pdf=await Doc.load(fs.readFileSync(file("verified")));
  assert.equal(pdf.getPageCount(),5);
  for(const [i,p] of pdf.getPages().entries()){
    const names=(p.node.Annots()?.asArray()||[]).map(ref=>pdf.context.lookup(ref).get(Name.of("Contents")).decodeText());
    assert.deepEqual(names,i?[0,1,2].map(j=>"sheet-"+(i-1)+"-"+j):[]);
  }
  await tap("modalX");await restart();
  await stage("new");await tap("exportBtn");
  await id("sessionFile").setInputFiles(path.join(folder,"sheet-order.json"));
  await tap("restoreOK");await count(4);await restart();
  await stage("middle",false);await count(0);await tap("inspectOrder");
  assert.deepEqual(await q(".orderTable td:nth-child(2)").allTextContents(),["第 2 页","第 4 页"]);
  await tap("acceptSheetOrder");await count(2);await tap("undo");await count(0);await restart();
  for(const mode of ["ambiguous","deleted","reordered","changed"]){
    await stage(mode);assert.equal(await id("inspectOrder").count(),0,mode);
    await restart();
  }
  await stage("new");
  await q('[data-alt="1"]').click();await tap("keep");
  await count(3);assert.equal(await id("inspectOrder").count(),0);
  await restart();
  await stage("pad",true,"oldpad");await count(0);
  assert.equal(await id("inspectOrder").count(),0);
  await q('[data-alt="0"]').click();
  assert.equal(await id("inspectOrder").count(),0,"anchor would align the first sheet with a cover");
  await q('[data-alt="1"]').click();
  await tap("inspectOrder");await count(0);
  assert.ok((await id("modalContent").innerText()).includes("程序无法验证顺序"));
  assert.deepEqual(await q(".orderTable td:nth-child(2)").allTextContents(),["第 2 页","第 3 页","第 4 页"]);
  await shot("anchor",1280,820);await shot("anchor-small",360,741);
  await tap("acceptSheetOrder");await count(3);await tap("undo");await count(0);
  assert.equal(await q('[data-alt="1"][aria-pressed="true"]').count(),1);
  await tap("inspectOrder");await tap("acceptSheetOrder");await tap("exportBtn");
  await download("save","chosen-order.json");
  const chosen=JSON.parse(fs.readFileSync(path.join(folder,"chosen-order.json"),"utf8"));
  assert.deepEqual(chosen.rows.map(r=>[r.manual,r.byRule,r.to.page]),[[true,false,1],[true,false,2],[true,false,3]]);
  await restart();
  for(const mode of ["spacer","short"]){
    await stage(mode,true,"oldpad");await q('[data-alt="1"]').click();
    assert.equal(await id("inspectOrder").count(),0,mode);
    await restart();
  }
  // If all pages look exactly alike, no initial placement is justified.
  // Only the reader can say if the extra page is at the front or end.
  await stage("empty",true,"oldpad");await count(0);
  assert.equal(await id("inspectOrder").count(),0);
  await q('[data-alt="1"]').click();await tap("inspectOrder");
  assert.deepEqual(await q(".orderTable td:nth-child(2)").allTextContents(),["第 1 页","第 2 页","第 3 页"]);
  await tap("modalX");
  await q('[data-alt="2"]').click();await tap("inspectOrder");
  assert.deepEqual(await q(".orderTable td:nth-child(2)").allTextContents(),["第 2 页","第 3 页","第 4 页"]);
  await tap("modalX");await count(0);
  console.log("Pads: all-blank, cover ambiguity, deletion and interrupted sequence passed");
  console.log("Page order: two explicit decisions, shared undo, resume, export and all five vetoes passed");
},{qa:false,width:1366,height:880});
