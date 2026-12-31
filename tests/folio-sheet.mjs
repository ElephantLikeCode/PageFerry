// Explicit votes on a current sheet, individual escape routes and the
// exported annotation set. All inputs are generated offline.
import {chromium} from "playwright";
import {PDFDocument,PDFName,PDFHexString} from "pdf-lib";
import {fieldNotes} from "../tools/folio-field-notes.mjs";
import assert from "node:assert/strict";
import {fileURLToPath,pathToFileURL} from "node:url";
import path from "node:path";
import fs from "node:fs";
const root=new URL("../",import.meta.url);
const tag=process.argv[3]||"folio-sheets";
assert(/^[a-zA-Z0-9-]{1,55}$/.test(tag));
const save=fileURLToPath(new URL("qa/"+tag+"/",root));
fs.mkdirSync(save,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
async function open(width,fragment){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width>800?835:735}});
  const $=id=>page.locator("#"+id);
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,48))});
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(22000);
  await page.goto(pathToFileURL(path.resolve(process.argv[2]||"dist/index.html")).href+fragment);
  const count=async n=>assert.equal(await $("trackN").textContent(),String(n));
  const frame=async id=>{
    await page.evaluate(()=>document.fonts.ready);
    const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#modal,#modalContent,#modalHeading,#modalActions,#slipLaunch,.proofSpread,.proofSpread article,.proofLead,.proofText,.proofMemo,.proofReceipt li"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className));
    assert.deepEqual(overflow,[],id+" at "+width);
    assert.deepEqual(errors,[]);
    if(id)await page.screenshot({path:save+id+"-"+width+".png"});
  };
  return {page,$,frame,count};
}
async function run(width){
  const {page,$,frame,count}=await open(width,"#proofs");
  const spread=page.locator(".proofSpread"),title=$("modalHeading"),picked=$("proofChoose");
  const again=async()=>{
    await $("overview").click();
    await $("openProofSheets").click();
    await picked.waitFor();
  };
  const skip=async()=>await $("proofLater").click();
  await picked.waitFor();await count(0);
  assert.equal(await spread.locator("u").count(),2);
  assert.equal(await spread.locator("mark").count(),0);
  assert.match(await spread.innerText(),/manu-↵script/);
  await frame("start");
  await picked.click();await count(0);
  await $("proofPage").click();
  await $("proofStay").click();
  await $("proofBack").click();await count(0);
  assert.match(await title.innerText(),/1 \/ 3/);
  await skip();await picked.click();
  const different=await spread.locator("mark").allTextContents();
  assert(different.join(" ").includes("example"));
  assert(!different.some(t=>/voyage|across|inlet/.test(t)));
  await frame("edit");await skip();
  assert.match(await $("proofApply").innerText(),/确认这 1 条/);
  await frame("selected");await count(0);
  await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});await count(0);
  await again();
  await skip();await skip();await skip();
  assert.equal(await $("proofApply").innerText(),"完成");
  await $("proofApply").click();await count(0);
  await again();
  await picked.click();await picked.click();await picked.click();
  await $("proofBack").click();await skip();
  assert.match(await $("proofApply").innerText(),/确认这 2 条/);
  await count(0);await $("proofApply").click();await count(2);
  await $("undo").click();await count(0);

  await $("overview").click();
  await page.locator('#indexFilters [data-slice="wrap"]').click();
  await frame("choices");
  await $("openCutDesk").click();
  await frame("cuts");
  await $("slipAll").check();
  assert(await $("readThese").isDisabled());
  await $("slipAll").uncheck();
  await $("readThese").click();
  await picked.click();await picked.click();await skip();
  await frame("receipt");
  await $("proofApply").click();await count(2);
  await $("exportBtn").click();
  const dl=page.waitForEvent("download");
  await $("savePDF").click();
  const file=save+"transfer-"+width+".pdf";
  await(await dl).saveAs(file);
  const pdf=await PDFDocument.load(fs.readFileSync(file));
  const marks=pdf.getPages()[0].node.Annots().asArray().map(ref=>pdf.context.lookup(ref));
  assert.equal(marks.length,2);
  assert.deepEqual(marks.map(m=>m.get(PDFName.of("Contents")).decodeText()).sort(),
    ["把水印和馆藏目录里的图样对照。","核对照片顺序，保留封套上的编号。"].sort());
  for(const m of marks){
    assert.equal(String(m.get(PDFName.of("Subtype"))),"/Highlight");
    assert.equal(m.get(PDFName.of("QuadPoints")).size(),8);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,"check, return, discard, skip, undo and verify the final two positions");
}
async function readUserFile(width,duplicate){
  const {page,$,frame,count}=await open(width,"");
  const files=await Promise.all([false,true].map(fieldNotes));
  const doc=await PDFDocument.load(files[0]);
  const notes=doc.getPages()[0].node.Annots();
  const first=doc.context.lookup(notes.get(0));
  const literal="<em>🌊</em> & first | "+"original".repeat(34);
  first.set(PDFName.of("Contents"),PDFHexString.fromText(literal));
  if(duplicate){
    const other=first.clone();
    other.set(PDFName.of("Contents"),PDFHexString.fromText("Second copy at the first location"));
    notes.push(doc.context.register(other));
  }
  files[0]=Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
  for(const [i,id] of ["fileA","fileB"].entries()){
    await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer:files[i]});
  }
  await $("autoSafe").check();await $("start").click();
  await $("work").waitFor();
  await count(0);
  await $("overview").click();await $("openProofSheets").click();
  const memo=page.locator(".proofMemo");
  if(duplicate){
    assert(!(await memo.innerText()).includes("🌊"));
    assert.match(await $("modalHeading").innerText(),/1 \/ 2/);
  }else{
    assert.equal(await memo.locator("bdi").innerText(),literal);
    assert.equal(await memo.locator("em").count(),0);
    await frame("long-note");
  }
  await $("proofChoose").click();
  await $("proofPage").click();
  await $("proofLeave").click();await count(0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,duplicate?"colliding positions held apart":"literal note preserved");
}
try{
  for(const width of [1360,375,320,768])await run(width);
  await readUserFile(320,false);
  await readUserFile(1360,true);
}finally{await browser.close()}
