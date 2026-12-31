// The heading can be two pages away from the quoted line. Exercise
// both the production UI and the instrumented replay in offline Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {PDFDocument,PDFName} from "pdf-lib";
import {chromium} from "playwright";
import {replies,authorNotes} from "../tools/folio-letters.mjs";
import {plates,plateNote} from "../tools/folio-plates.mjs";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/folio-reports/",root));
const save=name=>path.join(dir,name);
fs.mkdirSync(dir,{recursive:true});
const failures=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function open(width,which="dist/index.html"){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width<=400?762:860}});
  page.setDefaultTimeout(15000);
  page.on("pageerror",e=>failures.push(e.message));
  page.on("request",r=>{if(/^https?:/.test(r.url()))failures.push("unexpected network request")});
  await page.goto(new URL(which,root).href);
  return page;
}
async function checkPDF(buffer,expected,pages=4){
  const doc=await PDFDocument.load(buffer);
  assert.equal(doc.getPageCount(),pages);
  const marks=[];
  for(const [i,page]of doc.getPages().entries()){
    for(const x of page.node.Annots()?.asArray()||[]){
      const mark=doc.context.lookup(x);
      assert.equal(String(mark.get(PDFName.of("Subtype"))),"/Highlight");
      const note=mark.get(PDFName.of("Contents")).decodeText();
      const q=mark.get(PDFName.of("QuadPoints")).asArray().map(n=>n.asNumber());
      assert(q.length>0&&q.length%8===0&&q.every(Number.isFinite));
      if(authorNotes.includes(note)){
        assert.equal(q.length,8);
        const y=note===authorNotes[0]?329:305;
        assert(q[1]>y+5&&q[1]<y+18&&q[5]<y+3&&q[5]>y-6);
      }
      marks.push([i+1,note]);
    }
  }
  assert.deepEqual(marks,expected);
}
async function download(page,name,marks){
  const at=id=>page.locator("#"+id);
  await at("exportBtn").click();
  const offered=page.waitForEvent("download");
  await at("savePDF").click();
  const file=save(name+".pdf");
  await(await offered).saveAs(file);
  await checkPDF(fs.readFileSync(file),marks);
}
async function screens(width){
  const direct=width===320||width===1360;
  const page=await open(width,"dist/index.html"+(direct?"#letters":""));
  const $=id=>page.locator("#"+id);
  const shot=key=>page.screenshot({path:save(key+"-"+width+".png")});
  const fits=async()=>{
    const tooWide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#focus,.letterSource,.note.underTitle,.readLabel,.letterSheets,.letterSheets section,#modal,#modalContent,#decision"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className));
    assert.deepEqual(tooWide,[],String(width));
  };
  if(!direct){
    await $("moreSamples").click();
    await page.locator("#otherSamples button").filter({hasText:"灯塔来信"}).click();
  }
  const pair=page.locator(".letterSource");
  await pair.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await $("trackN").textContent(),"1");
  assert.match(await pair.innerText(),/旧版第 2 页.*Public reviews:/);
  assert.match(await pair.innerText(),/新版第 2 页.*Author response:/);
  assert.equal(await page.locator("#focus .underTitle .noteMain p").innerText(),authorNotes[1]);
  assert.equal(await page.locator("#editNote").count(),1);
  assert.equal((await $("focus").innerText()).match(/the second crossing/g)?.length,2);
  const bounds=await page.locator("#focus .underTitle .noteMain p").boundingBox();
  assert(bounds.y+bounds.height<(await $("decision").boundingBox()).y);
  await fits();await shot("letters");
  await pair.locator("button").focus();
  await page.keyboard.press("Enter");
  await page.locator(".letterSheets canvas[data-ready=yes]").nth(1).waitFor();
  const panel=page.locator(".letterSheets");
  assert.equal(await panel.locator("canvas[data-ready=yes]").count(),2);
  assert.equal(await panel.locator("canvas").first().getAttribute("aria-label"),"旧版第 2 页，Public reviews:");
  assert.match(await panel.innerText(),/第 4 页 Reviewer #2/);
  await fits();await shot("headings");
  const newSide=panel.locator("section").nth(1);
  const tabs=newSide.locator(".letterRoute button");
  assert.equal(await tabs.count(),2);
  await tabs.nth(1).focus();await page.keyboard.press("Enter");
  await newSide.locator("canvas[data-ready=yes][aria-label*='第 4 页']").waitFor();
  assert.equal(await tabs.nth(1).getAttribute("aria-pressed"),"true");
  await fits();
  await tabs.nth(0).click();
  await newSide.locator("canvas[data-ready=yes][aria-label*='第 2 页']").waitFor();
  assert.equal(await tabs.nth(1).getAttribute("aria-pressed"),"false");
  assert.equal(await $("trackN").textContent(),"1");
  const expand=newSide.locator("button.textLink");
  await expand.click();
  await expand.filter({hasText:"放大标题"}).waitFor();
  const size=await panel.locator("canvas").nth(1).evaluate(el=>[el.width,el.height]);
  assert(size[1]>size[0]);
  await fits();
  await expand.click();
  await expand.filter({hasText:"全页"}).waitFor();
  await page.keyboard.press("Escape");
  await $("modal").waitFor({state:"hidden"});
  assert.equal(await $("trackN").textContent(),"1");
  if(width===375){
    await $("editNote").click();await $("modal").waitFor();
    await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
    await $("keep").click();assert.equal(await $("trackN").textContent(),"2");
    await $("undo").click();await pair.waitFor();
    assert.equal(await $("trackN").textContent(),"1");
    await $("skip").click();await $("undo").click();await pair.waitFor();
    assert.equal(await $("trackN").textContent(),"1");
  }
  await download(page,"letters-"+width,[[1,authorNotes[0]]]);
  assert.deepEqual(failures,[]);
  console.log("Checked two title images and a single exported mark at",width);
  await page.close();
}

async function inspect(reader,files){
  const inputs=files.map(b=>b.toString("base64"));
  await reader.waitForFunction(()=>!!window.testing);
  const {out,pdf}=await reader.evaluate(z=>window.testing.align(z),[...inputs,true,true]);
  assert.deepEqual(failures,[]);
  return {out,buf:pdf?Buffer.from(pdf,"base64"):null};
}

async function controls(reader){
  const page=await open(1030,reader);
  const previous=await open(1030,"qa/PageFerry-Counters.html");
  const similar=["stable","letter","typography","sentence","before","reset"];
  const review=["into","back","reviewer","advice","repeat","plural","abbreviated"];
  for(const mode of [...similar,...review]){
    const files=await Promise.all([false,true].map(v=>replies(v,mode)));
    const {out,buf}=await inspect(page,files);
    assert.equal(out.length,2);
    const marks=[[1,authorNotes[0]]];
    const hold=review.includes(mode);
    if(!hold)marks.push([4,authorNotes[1]]);
    assert.equal(out[0].status,"same",mode);
    assert.equal(out[1].status,hold?"review":"same",mode);
    if(hold&&mode!=="reviewer")assert.equal(out[1].reason,"review_context",mode);
    await checkPDF(buf,marks);
    if(mode==="into"){
      fs.writeFileSync(save("draft.pdf"),files[0]);
      fs.writeFileSync(save("revision.pdf"),files[1]);
      const original=await inspect(previous,files);
      await checkPDF(original.buf,[[1,authorNotes[0]],[4,authorNotes[1]]]);
    }
  }
  await previous.close();
  const allow=["move","back","upper","intact","intact-parent"];
  const stop=["reword","parent","parent-small","previous","depot","reused","lower",
    "subhead","addition","again","variant","spaced","not","later","prior-sheet",
    "prior-small","two-back","new-parent","dropped"];
  for(const mode of [...allow,...stop]){
    const files=await Promise.all([false,true].map(v=>plates(v,mode)));
    const {out,buf}=await inspect(page,files);
    assert.equal(out.length,1);
    assert.equal(!!buf,allow.includes(mode),mode);
    if(buf){
      assert.equal(out[0].reason,"retained_hyphen",mode);
      await checkPDF(buf,[[2,plateNote]]);
    }
  }
  console.log("Checked",similar.length+review.length,"letters and",allow.length+stop.length,"section layouts");
  await page.close();
}

// The same numbered reviewer can appear on either side of a reply.
// A reference list in the reply is a valid reason to stop the ordinary
// section walk. Require an independent record of the later quotation.
async function interruptedLetter(revised,kind){
  const src=await replies(revised,"into");
  const doc=await PDFDocument.load(src,{updateMetadata:false});
  const font=await doc.embedFont("Times-Roman");
  const add=(index,text,y)=>doc.getPage(index).drawText(text,{x:40,y,size:14,font});
  if(kind.startsWith("plate")){
    add(2,"Appendix",268);
    add(2,"Author response table 1.",233);
    doc.insertPage(3,[494,580]);
    if(kind==="plate-single")add(3,"Figure 2.",491);
    if(kind==="plate")add(3,"Author response image 2.",491);
    if(kind==="plate-repeat")add(3,"Author response table 1.",491);
  }else{
    if(kind!=="untitled")add(0,"Reviewer #2 (Public review):",145);
    add(2,kind==="body"?"We updated our references.":"References:",240);
    if(kind==="reset")add(2,"Editors",188);
  }
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}

async function checkBoundaries(){
  const page=await open(1030,"qa/PageFerry-Print.html");
  const earlier=await open(1030,"qa/PageFerry-Reports.html");
  const modes=["references","untitled","reset","plate","plate-repeat","plate-single"];
  for(const mode of modes){
    const files=await Promise.all([false,true].map(revised=>interruptedLetter(revised,mode)));
    const old=await inspect(earlier,files);
    const {out,buf}=await inspect(page,files);
    assert.equal(out.length,2);
    const held=mode==="references"||mode==="plate";
    assert.equal(old.out[1].status,"same",mode);
    assert.equal(out[1].status,held?"review":"same",mode);
    const marks=[[1,authorNotes[0]]];
    if(held)assert.equal(out[1].reason,"review_context",mode);
    else marks.push([mode.startsWith("plate")?5:4,authorNotes[1]]);
    await checkPDF(buf,marks,mode.startsWith("plate")?5:4);
  }
  await earlier.close();
  await page.close();
  console.log("Checked",modes.length,"repeated headings and interrupted replies");
}

try{
  for(const w of [320,375,768,1360])await screens(w);
  await checkBoundaries();
  for(const name of ["Reports","Print"])await controls("qa/PageFerry-"+name+".html");
  assert.deepEqual(failures,[]);
}finally{await browser.close()}
