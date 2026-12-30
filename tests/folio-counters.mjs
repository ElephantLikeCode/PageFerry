// Use both actual output PDFs and the plain shipping HTML. None of the
// fixture pairs, annotations or public papers is requested over a network.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import {sheets,fieldNote} from "../tools/folio-counters.mjs";

const root=new URL("../",import.meta.url);
const saved=fileURLToPath(new URL("qa/folio-counters/",root));
fs.mkdirSync(saved,{recursive:true});
const positive=new Set(["foot","reverse","double","literal","literal-back"]);
const negative=["body","missing","echo","edit","title","slide","triple","offset",
  "renamed","joined","spaced","number","repeated","literal-negation","literal-solid",
  "literal-space","samefont","subheading","literal-title"];
const files=new Map(),errors=[];
async function pair(mode){
  if(!files.has(mode))files.set(mode,[await sheets(false,mode),await sheets(true,mode)]);
  return files.get(mode);
}
async function checkPDF(buf,mode){
  const copy=await PDFDocument.load(buf);
  assert.equal(copy.getPageCount(),mode.startsWith("literal")?4:5,mode);
  for(const [i,p]of copy.getPages().entries()){
    const notes=p.node.Annots()?.asArray().map(r=>copy.context.lookup(r))||[];
    assert.equal(notes.length,i===1?1:0,mode);
    if(i===1){
      const [mark]=notes;
      assert.equal(String(mark.get(PDFName.of("Subtype"))),"/Highlight",mode);
      assert.equal(mark.get(PDFName.of("Contents")).decodeText(),fieldNote);
      const coords=mark.get(PDFName.of("QuadPoints")).asArray().map(v=>v.asNumber());
      const split=mode==="reverse"||mode==="literal-back";
      assert.equal(coords.length,split?16:8,mode);
      assert(coords[1]>545&&coords[1]<564&&coords[5]>533&&coords[5]<545);
      if(split)assert(coords[9]>524&&coords[9]<543&&coords[13]>512&&coords[13]<524);
    }
  }
}
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function open(file,width){
  const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width<480?768:875}});
  ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("unexpected network")});
  const page=await ctx.newPage();
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(18000);
  await page.goto(new URL(file,root).href);
  return [ctx,page,id=>page.locator("#"+id)];
}
try{
  const [a,b]=await pair("foot");
  fs.writeFileSync(saved+"before.pdf",a);
  fs.writeFileSync(saved+"after.pdf",b);
  fs.writeFileSync(saved+"changed-title.pdf",(await pair("title"))[1]);
  const log=await pair("logbook");
  fs.writeFileSync(saved+"log-old.pdf",log[0]);
  fs.writeFileSync(saved+"log-new.pdf",log[1]);
  for(const width of [375,1360,320,768]){
    const direct=width===375||width===768;
    const [ctx,page,$]=await open("dist/index.html"+(direct?"#logbook":""),width);
    if(!direct){
      await $("moreSamples").click();
      await page.locator("#otherSamples button").filter({hasText:"值班日志"}).click();
    }
    await $("work").waitFor();
    await page.locator(".frontCounter").waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:saved+"log-"+width+".png"});
    console.log("logbook",width,await $("autoCount").innerText());
    assert.equal(await $("trackN").textContent(),"1");
    assert.match(await page.locator(".folioChange").innerText(),/Checking the dates/);
    assert.match(await page.locator(".folioChange").innerText(),/Checking the readings/);
    assert.match(await page.locator(".frontCounter").innerText(),/3 of 4.*3 of 5/);
    const note=page.locator(".underTitle .noteMain p");
    assert.equal(await note.innerText(),"只核对日期，不要改动原始读数。");
    const bottom=await note.evaluate(node=>node.getBoundingClientRect().bottom);
    assert(bottom<(await $("decision").boundingBox()).y);
    assert.equal(await page.locator("#editNote").count(),1);
    if(width===375){
      await $("editNote").click();
      await $("modal").waitFor();
      await page.keyboard.press("Escape");
      await $("modal").waitFor({state:"hidden"});
      assert.equal(await $("trackN").textContent(),"1");
    }
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,
      ...document.querySelectorAll(".folioChange,.frontCounter,.readLabel,#autoStatus,#focus")
    ].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
    await $("reviewAuto").click();
    await page.locator(".folioNote").filter({hasText:"连字符"}).first().waitFor();
    assert.equal(await page.locator(".frontCounter").count(),0);
    await page.screenshot({path:saved+"log-good-"+width+".png"});
    assert.equal(await $("trackN").textContent(),"1");
    await $("reviewAuto").click();
    await page.locator(".frontCounter").waitFor();
    await $("exportBtn").click();
    const offer=page.waitForEvent("download");
    await $("savePDF").click();
    const path=saved+"log-"+width+".pdf";
    await(await offer).saveAs(path);
    await checkPDF(fs.readFileSync(path),"logbook");
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
  for(const [mode,width,auto]of [
    ["foot",1360,true],["reverse",375,true],["double",320,true],
    ["title",375,true],["literal",1360,true],["foot",1360,false]
  ]){
    const [ctx,page,$]=await open("dist/index.html",width);
    const [old,next]=await pair(mode);
    for(const [name,buffer]of [["fileA",old],["fileB",next]]){
      await $(name).setInputFiles({name:name+".pdf",mimeType:"application/pdf",buffer});
    }
    await $("autoSafe").setChecked(auto);
    await $("start").click();
    await $("work").waitFor();
    const accepted=auto&&positive.has(mode);
    await page.evaluate(()=>document.fonts.ready);
    const label=mode+"-"+width+(auto?"":"-manual");
    console.log(label,await $("trackN").textContent());
    await page.screenshot({path:saved+label+".png"});
    assert.equal(await $("trackN").textContent(),accepted?"1":"0",label);
    if(mode==="title"){
      assert(await $("toast").isHidden());
      assert(await $("manualStatus").isVisible());
      const diff=page.locator(".folioChange");
      const title=await diff.innerText();
      assert.match(title,/Copying the log/);
      assert.match(title,/Returning the log/);
      assert(title.indexOf("Returning")<title.indexOf("2 of 4"));
      assert.match(title,/2 of 4.*2 of 5/);
      await page.locator('button[data-alt="1"]').click();
      assert.equal(await page.locator(".frontCounter").count(),0);
      assert(await $("manualStatus").isHidden());
      assert.equal(await $("trackN").textContent(),"0");
      await page.locator('button[data-alt="0"]').click();
      await page.locator(".frontCounter").waitFor();
      assert.equal(await $("trackN").textContent(),"0");
    }
    if(accepted||!auto)assert(await $('manualStatus').isHidden());
    if(accepted){
      const message=await page.locator(".folioNote").first().innerText();
      assert.match(message,/连字符/);
      if(mode!=="literal"){
        assert.match(message,/连续三页/);
        assert.match(message,/2 of 4.*2 of 5/);
      }
      assert.deepEqual(await page.evaluate(()=>[document.documentElement,
        ...document.querySelectorAll(".readLabel,.folioNote,.breakReading,.breakReading bdi")
      ].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
      await $("exportBtn").click();
      const offer=page.waitForEvent("download");
      await $("savePDF").click();
      const path=saved+label+".pdf";
      await(await offer).saveAs(path);
      await checkPDF(fs.readFileSync(path),mode);
    }
    assert.deepEqual(errors,[]);
    await ctx.close();
  }
  const [ctx,reader]=await open("qa/PageFerry-Counters.html",1024);
  for(const mode of [...positive,...negative]){
    const inputs=(await pair(mode)).map(buf=>buf.toString("base64"));
    await reader.waitForFunction(()=>!!window.testing);
    const {out,pdf}=await reader.evaluate(z=>window.testing.align(z),[...inputs,true,true]);
    assert.equal(out.length,1,mode);
    assert.equal(!!pdf,positive.has(mode),mode);
    if(pdf){
      assert.equal(out[0].reason,"retained_hyphen");
      await checkPDF(Buffer.from(pdf,"base64"),mode);
    }
    assert.deepEqual(errors,[]);
  }
  await ctx.close();
  console.log("Verified",positive.size,"preserved words,",negative.length,"holds and ten screen checks.");
}finally{await browser.close()}
