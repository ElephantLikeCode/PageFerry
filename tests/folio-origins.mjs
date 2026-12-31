// Run through the shipped offline UI. Selection, export and the trial
// document are checked independently from what the summary labels say.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {PDFDocument,PDFName} from "pdf-lib";
import {chromium} from "playwright";
import {tideLog,tideNote} from "../tools/folio-tidelog.mjs";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/folio-origins/",root));
const save=file=>path.join(dir,file);
const app=new URL(process.argv[2]||"dist/index.html",root);
fs.mkdirSync(dir,{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function open(width,example=""){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width<400?740:865}});
  page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(String(e)));
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("unexpected network request")});
  await page.goto(app.href+example);
  return page;
}
const button=(view,name)=>view.getByRole("button",{name,exact:true});
async function dismiss(page){
  await page.keyboard.press("Escape");await page.locator("#modal").waitFor({state:"hidden"});
}
async function snap(page,key){
  await page.evaluate(()=>document.fonts.ready);
  const wide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    "#modalContent,#modalActions,.originTexts,.originTexts section,.sourceLinks,#focus,#indexRows,.deskPage"
  )].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth]));
  assert.deepEqual(wide,[],key+" overflow "+JSON.stringify(wide));
  await page.screenshot({path:save(key+".png")});
}
async function verifyPDF(bytes,places){
  const pdf=await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(),places);
  const notes=[];
  for(const [number,page] of pdf.getPages().entries()){
    for(const ref of page.node.Annots()?.asArray()||[]){
      const a=pdf.context.lookup(ref);
      assert.equal(String(a.get(PDFName.of("Subtype"))),"/Highlight");
      const body=a.get(PDFName.of("Contents")).decodeText();
      const q=a.get(PDFName.of("QuadPoints")).asArray().map(n=>n.asNumber());
      assert.equal(q.length,16);
      assert(q.every(Number.isFinite));
      // "north-" is the last token on its line. "facing" starts the next.
      assert(q[0]>250&&q[0]<345&&q[2]>q[0]+30&&q[2]<390);
      assert(q[8]>42&&q[8]<45&&q[10]>69&&q[10]<86);
      assert(q[1]>291&&q[1]<305&&q[5]<290);
      assert(q[9]>270&&q[9]<283&&q[13]<269);
      notes.push([number,body]);
    }
  }
  assert.deepEqual(notes,[[0,tideNote]]);
}
async function choose(page,item){
  const filter=page.locator("[data-slice=origins]");
  await page.locator("#overview").click();
  await filter.click();
  const row=page.locator('#indexRows [data-jump="'+item+'"]');
  await row.waitFor();
  assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
  return row;
}
async function back(page,row,total){
  await button(page,"回到出处清单").click();
  await row.waitFor();
  assert.equal(await row.evaluate(e=>e===document.activeElement),true);
  assert.equal(await page.locator("#trackN").textContent(),String(total));
  await dismiss(page);
}
async function tide(width){
  const page=await open(width,width===375?"":"#tidelog");
  const $=id=>page.locator("#"+id);
  if(width===375){
    await $("moreSamples").click();
    const samples=page.locator("#otherSamples button");
    assert.equal(await samples.count(),11);
    assert.equal(await samples.filter({hasText:"港湾来信"}).count(),1);
    await page.locator("#otherSamples button").filter({hasText:"潮位校样"}).click();
  }
  const scope=page.locator(".originTexts");
  const three=scope.locator("section");
  await three.nth(2).waitFor();
  assert.equal(await $("modalHeading").innerText(),"三处对读");
  assert.equal(await $("trackN").textContent(),"1");
  assert((await scope.locator(".originNote").innerText()).includes(tideNote));
  assert.deepEqual(await three.locator("mark").allTextContents(),["north-↵facing","north-↵facing","north-facing"]);
  const captions=await three.locator("h3").allTextContents();
  assert.match(captions[1],/自动迁移位置.*第 1 页/);
  assert.match(captions[2],/第 2 页.*作者回复/);
  assert((await three.nth(0).locator("u").allTextContents()).includes("12"));
  assert((await three.nth(1).locator("u").allTextContents()).includes("18"));
  assert.equal(await three.nth(2).getByText("18",{exact:true}).count(),0);
  await snap(page,"trio-"+width);
  await button(page,"查看新版标题").click();
  await page.locator(".letterSheets canvas[data-ready=yes]").first().waitFor();
  assert.match(await page.locator(".letterSheets").textContent(),/Author response:/);
  await snap(page,"source-"+width);
  await dismiss(page);
  assert.equal(await $("trackN").textContent(),"1");
  assert.match(await $("focus").innerText(),/后一句.*12 cm → 18 cm/);
  assert(!/前后文都吻合/.test(await $("focus").textContent()));
  await snap(page,"reading-"+width);
  await button($("focus"),"看后一句").click();
  await scope.waitFor();
  assert.deepEqual(await three.locator("mark").allTextContents(),["12 cm","18 cm"]);
  await snap(page,"number-"+width);
  await button($("modal"),"三处对读").click();
  await three.nth(2).waitFor();
  await dismiss(page);
  const item=await choose(page,0);
  await page.locator("[data-slice=number]").click();
  assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
  assert.match(await item.textContent(),/12 cm → 18 cm/);
  await page.locator("[data-slice=origins]").click();
  await item.click();
  await back(page,item,1);
  // Inspecting the original choice is harmless. Withdrawal is explicit
  // and must stay undoable even after opening the source list.
  const check=button($("focus"),"核对自动选择");
  await check.click();
  await $("returnPlace").waitFor();
  assert.equal(await $("trackN").textContent(),"1");
  await $("returnPlace").click();
  await $("modal").waitFor({state:"hidden"});
  assert.equal(await $("trackN").textContent(),"0");
  await $("undo").click();
  await check.waitFor();
  assert.equal(await $("trackN").textContent(),"1");
  await $("exportBtn").click();
  const offered=page.waitForEvent("download");
  await $("savePDF").click();
  const file=save("copy-"+width+".pdf");
  await(await offered).saveAs(file);
  await verifyPDF(fs.readFileSync(file),2);
  await page.close();
  console.log(width,"two lines, two destinations, one unchanged note on page one");
}
async function checkOrigin(width,example){
  const page=await open(width,"#"+example);
  const $=id=>page.locator("#"+id);
  const pending=example==="reviews";
  await $("work").waitFor();
  if(pending){await $("modal").waitFor();await dismiss(page)}
  const n=pending?0:1;
  assert.equal(await $("trackN").textContent(),String(n));
  const item=await choose(page,n);
  assert.match(await item.locator(".indexOrigin").textContent(),pending?/核对/:/作者回复/);
  await snap(page,example+"-list-"+width);
  await item.click();
  if(pending){
    const link=button($("focus"),"对读候选段落");
    if(await link.count())await link.click();
    else await $("seePlaces").click();
    await $("backPlaces").waitFor();
    assert.equal(await page.locator(".placeEntry").count(),3);
    assert.equal(await page.locator("#returnPlace").count(),0);
  }else{
    await button($("focus"),"对照标题原页").click();
    await page.locator(".letterSheets canvas[data-ready=yes]").nth(1).waitFor();
    assert.match(await page.locator(".letterSheets").innerText(),/第 4 页/);
  }
  await dismiss(page);
  await back(page,item,n);
  await page.close();
  console.log(width,example,"returned to the same row without confirming it");
}
try{
  const a=await tideLog(false),b=await tideLog(true);
  fs.writeFileSync(save("draft.pdf"),a);
  fs.writeFileSync(save("revision.pdf"),b);
  await verifyPDF(a,1);
  for(const p of (await PDFDocument.load(b)).getPages())assert.equal(p.node.Annots()?.size()||0,0);
  for(const w of [1360,375,320,768])await tide(w);
  for(const w of [375,1360])for(const tag of ["letters","reviews"])await checkOrigin(w,tag);
  const page=await open(375);
  await page.locator("#fileA").setInputFiles(save("draft.pdf"));
  await page.goto(app.href+"#tidelog");
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await page.locator("#nameA").innerText(),"draft.pdf");
  assert(!await page.locator("#work").isVisible());
  await page.close();
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
