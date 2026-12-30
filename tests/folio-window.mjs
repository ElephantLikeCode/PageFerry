import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {PDFDocument,PDFName} from "pdf-lib";
import {chromium} from "playwright";
import {equation} from "../tools/folio-equation.mjs";

const root=new URL("../",import.meta.url);
const reader=new URL("dist/reader/PageFerry-Folio.html",root);
const path=fileURLToPath(new URL("qa/folio-window/",root));
fs.mkdirSync(path,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const pdf=async name=>({name:name+".pdf",mimeType:"application/pdf",buffer:await equation(name)});
const errors=[];
try{
 for(const [width,version] of [[375,"same"],[320,"sign"],[768,"digit"],[1360,"pixels"],
     [375,"moved"],[375,"existing"],[1360,"same"],[320,"same"],[768,"same"]]){
  const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:843}});
  const page=await context.newPage(),$=id=>page.locator("#"+id);
  context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  page.on("pageerror",err=>{console.log(err.message);errors.push(err.message)});
  page.setDefaultTimeout(8500);
  const openPair=async()=>{
    await page.goto(reader.href+"?run="+version);
    await $("fileA").setInputFiles(await pdf("source"));
    await $("fileB").setInputFiles(await pdf(version));
    await $("start").click();
    await $("work").waitFor({timeout:30000});
  };
  const retrieve=async(key,name)=>{
    const ready=page.waitForEvent("download");
    await $(key).click();
    const output=path+name;
    await(await ready).saveAs(output);
    return output;
  };
  const check=async name=>{
    const file=await retrieve("savePDF",name);
    const doc=await PDFDocument.load(fs.readFileSync(file));
    const annots=doc.getPages()[0].node.Annots();
    assert.equal(annots.size(),1);
    const note=doc.context.lookup(annots.get(0));
    assert.match(note.get(PDFName.of("Contents")).decodeText(),/东栈桥/);
    assert.deepEqual(note.get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber()),
      [161,330,195,330,161,311,195,311]);
  };
  await openPair();
  const find=page.locator("#findEmpty:visible,#findAnother:visible").first();
  await find.click();
  console.log(width,version,"control",await $("lookupWindow").count());
  if(version==="existing"){
    assert.equal(await $("lookupWindow").count(),0);
    await context.close();
    continue;
  }
  await $("lookupWindow").click();
  await page.waitForFunction(()=>!document.querySelector("#lookupWindow").disabled);
  console.log(width,version,await $("positionText").innerText());
  assert(await $("usePick").isDisabled());
  if(version!=="same"){
    assert.match(await $("positionText").innerText(),/未能对齐/);
    assert.equal(await $("tryWindow").count(),0);
    await context.close();
    continue;
  }
  assert.equal(await $("windowPair").locator("canvas").count(),2);
  assert.match(await $("windowPair").innerText(),/东栈桥/);
  assert.equal(await page.evaluate(()=>document.activeElement?.id),"tryWindow");
  const overflow=()=>page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    "#modal,#modalContent,#windowPair,.quoteTools,figure,#lookupWindow,#tryWindow"
  )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className));
  assert.deepEqual(await overflow(),[]);
  await page.screenshot({path:path+"compare-"+width+".png"});
  if(width===375)await page.keyboard.press("Enter");else await $("tryWindow").click();
  await $("positionText").filter({hasText:"预览原框"}).waitFor();
  assert(await $("nextPart").isHidden());
  assert.deepEqual(await overflow(),[]);
  await $("usePick").click();
  assert.match(await $("exportBtn").innerText(),/0/);
  await $("keep").click();
  assert.match(await $("exportBtn").innerText(),/1/);
  await $("undo").click();
  assert.match(await $("exportBtn").innerText(),/0/);
  await $("keep").click();
  await $("exportBtn").click();
  const session=await retrieve("save","test-"+width+".json");
  const saved=JSON.parse(fs.readFileSync(session,"utf8"));
  assert.equal(saved.format,"pageferry/4");
  assert.equal(saved.rows[0].originalBox,true);
  assert.equal(saved.rows[0].byRule,false);
  assert.deepEqual(Object.keys(saved.rows[0].to).sort(),["end","page","start"]);
  await $("exportBtn").click();
  await check("checked-"+width+".pdf");
  await page.reload();
  await openPair();
  await $("exportBtn").click();
  const importRecord=async record=>$("sessionFile").setInputFiles({name:"reading.json",
    mimeType:"application/json",buffer:Buffer.from(JSON.stringify(record))});
  const incomplete=structuredClone(saved);
  incomplete.rows[0].to.start++;
  await importRecord(incomplete);
  await $("restoreOK").waitFor();
  assert.match(await $("modalContent").innerText(),/重新核对/);
  await $("restoreOK").click();
  assert.match(await $("exportBtn").innerText(),/0/);
  await $("exportBtn").click();
  await importRecord(saved);
  await $("restoreOK").click();
  assert.match(await $("exportBtn").innerText(),/1/);
  await $("exportBtn").click();
  await check("restored-"+width+".pdf");
  await context.close();
 }
 const demoPage=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:375,height:812}});
 demoPage.on("pageerror",err=>errors.push(err.message));
 demoPage.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
 await demoPage.goto(reader.href+"#formula");
 await demoPage.locator("#tryWindow").waitFor();
 assert(await demoPage.locator("#usePick").isDisabled());
 assert.match(await demoPage.locator("#exportBtn").innerText(),/0/);
 await demoPage.screenshot({path:path+"formula.png"});
 await demoPage.close();
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
