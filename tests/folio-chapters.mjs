// Exercise only the real offline UI, including an apparent jump to a
// repeated reviewer heading beyond an intervening reference list.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {PDFDocument,PDFName,PDFHexString,StandardFonts} from "pdf-lib";
import {chromium} from "playwright";
import {replyFootnotes,reviewMemo,answerMemo,cautionMemo} from "../tools/folio-chapter-sample.mjs";

const home=new URL("../",import.meta.url);
const site=new URL(process.argv[2]||"dist/index.html",home);
const dir=fileURLToPath(new URL("qa/folio-chapters/",home));
fs.mkdirSync(dir,{recursive:true});
const file=n=>path.join(dir,n);
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const errors=[];

async function tab(width){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width>=1000?880:748}});
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(18000);
  return page;
}
async function snap(page,key){
  await page.evaluate(()=>document.fonts.ready);
  const wide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    "#modalContent,#modalActions,.chapterItem,.chapterDetail section,.chapterLine,#chapterRows,.deskPage"
  )].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth]));
  assert.deepEqual(wide,[],key);
  await page.screenshot({path:file(key+".png")});
}
async function paper(bytes){
  const book=await PDFDocument.load(bytes),notes=[];
  for(const [i,page]of book.getPages().entries()){
    for(const ref of page.node.Annots()?.asArray()||[]){
      const a=book.context.lookup(ref);
      assert.equal(String(a.get(PDFName.of("Subtype"))),"/Highlight");
      const p=a.get(PDFName.of("QuadPoints")).asArray().map(n=>n.asNumber());
      assert.equal(p.length,8);assert(p.every(Number.isFinite));
      notes.push([i+1,a.get(PDFName.of("Contents")).decodeText(),p]);
    }
  }
  return notes;
}
async function dismiss(page){
  await page.keyboard.press("Escape");await page.locator("#modal").waitFor({state:"hidden"});
}
async function output(page,name){
  const $=x=>page.locator("#"+x);
  await $("exportBtn").click();
  const download=page.waitForEvent("download");
  await $("savePDF").click();
  await (await download).saveAs(file(name));
  await $("again").waitFor();
  await dismiss(page);
  return paper(fs.readFileSync(file(name)));
}

async function trial(width){
  const page=await tab(width),$=id=>page.locator("#"+id);
  try{
    await page.goto(site.href+"#chapters");
    await $("chapterRows").waitFor();
    const boxes=$("chapterRows").locator("[data-select]");
    assert.equal(await boxes.count(),2);
    assert.equal(await $("trackN").textContent(),"0");
    assert(await $("chapterSave").isDisabled());
    assert.match(await $("modalContent").innerText(),/还有 1 条待办/);
    const slots=await $("chapterRows").locator("[data-open]").evaluateAll(a=>a.map(e=>e.dataset.open));
    assert.deepEqual(slots,["0","2"]);
    await snap(page,"pairs-"+width);
    await $("chapterRows").locator("[data-show]").last().click();
    const marks=$("chapterDetail2").locator("mark");
    assert.deepEqual(await marks.allTextContents(),Array(2).fill("the shadow of the old lighthouse"));
    assert.match(await $("chapterDetail2").textContent(),/作者回复|Author response:/);
    await snap(page,"text-"+width);
    await $("chapterRows").locator("[data-show]").last().click();
    await $("chapterToggle").click();assert.equal(await $("chapterSave").textContent(),"确认所选 2 条");
    await $("chapterToggle").click();assert(await $("chapterSave").isDisabled());
    await boxes.last().check();
    await $("chapterSave").click();await $("modal").waitFor({state:"hidden"});
    assert.equal(await $("trackN").textContent(),"1");
    const one=await output(page,"only-"+width+".pdf");
    assert.deepEqual(one.map(k=>k.slice(0,2)),[[2,answerMemo]]);
    await $("undo").click();assert.equal(await $("trackN").textContent(),"0");
    await $("overview").click();
    await $("chapterOpen").click();await $("chapterToggle").click();
    await $("chapterBack").click();
    await $("chapterOpen").click();
    assert(await $("chapterSave").isDisabled());
    await $("chapterToggle").click();await $("chapterSave").click();
    await $("modal").waitFor({state:"hidden"});
    assert.equal(await $("trackN").textContent(),"2");
    assert.match(await $("focus").innerText(),/作者回复|回复标题/);
    await $("focus").getByRole("button",{name:"对照标题原页"}).click();
    await page.locator(".letterSheets canvas[data-ready=yes]").nth(1).waitFor();
    assert.match(await page.locator(".letterSheets").textContent(),/Author response:/);
    await snap(page,"interruption-"+width);await dismiss(page);
    const final=await output(page,"both-"+width+".pdf");
    assert.deepEqual(final.map(k=>k.slice(0,2)),[[1,reviewMemo],[2,answerMemo]]);
    for(const [,,q]of final)assert(q[0]>120&&q[0]<173&&q[2]>275&&q[2]<390&&q[1]>305&&q[1]<324&&q[5]<309);
    await $("undo").click();assert.equal(await $("trackN").textContent(),"0");
    console.log(width,"checked one and two exports, interrupted headings and undo");
  }finally{await page.close()}
}

async function upload(page,pair){
  await page.goto(site.href);
  const $=id=>page.locator("#"+id);
  await $("fileA").setInputFiles(pair[0]);await $("fileB").setInputFiles(pair[1]);
  await $("autoSafe").setChecked(true);await $("start").click();
  await $("work").waitFor();await $("overview").click();
  await $("indexRows").waitFor();
}
async function variants(){
  for(const name of ["number","changed","duplicate"]){
    const paths=[];
    for(const v of [false,true]){
      const f=file(name+(v?"-new":"-old")+".pdf");
      fs.writeFileSync(f,await replyFootnotes(v,name));
      paths.push(f);
    }
    const page=await tab(375);
    try{
      await upload(page,paths);await page.locator("#chapterOpen").click();
      const offered=await page.locator("[data-select]").evaluateAll(a=>a.map(e=>e.dataset.select));
      assert.deepEqual(offered,name==="duplicate"?["3"]:["0"],name);
      await dismiss(page);
      assert.equal(await page.locator("#trackN").textContent(),"0");
      console.log(name,"only item index",offered[0],"can join the group");
    }finally{await page.close()}
  }
}

// A second set has two copies of each of eight distinct passages.
// Confirm selected pages in one transaction, then undo it after export.
async function ledger(revised,variant){
  const rename=variant==="heading";
  const doc=await PDFDocument.create({updateMetadata:false});
  const text=await doc.embedFont(StandardFonts.TimesRoman);
  const title=await doc.embedFont(StandardFonts.TimesRomanBold);
  const paths=["eastern channel","green lighthouse","western pier","harbour entrance",
    "northern harbour","covered walkway","stone embankment","turning basin"];
  for(const answer of [false,true]){
    for(const [i,field]of paths.entries()){
      // Swap the distant introductory and closing sentences between the
      // two quotations. The current reading must still guide placement.
      const drift=variant==="distant"||variant==="near";
      const old=drift&&(answer!==revised);
      const page=doc.addPage([530,570]);
      const role=answer?"Reply":"Report";
      const print=(s,y,font=text,size=14)=>page.drawText(s,{x:42,y,font,size});
      print("Survey of the quay     /     "+role+"     /     "+(rename&&revised?"Proof":"Draft"),514,title,12);
      if(!i)print(answer?"Author response:":"Public reviews:",462,title,21);
      print("Reviewer #"+(i+1)+" (Public review):",421,title,17);
      print(answer?"The first question is reproduced in full below.":"Question regarding the morning session.",382);
      print(old?"The entrance gates were opened shortly before the first observation.":"The ferry service paused for ten minutes on each of the two survey days.",340);
      print(variant==="near"&&old?"Three observers signed the record after checking the printed figures.":"The harbour office requested a final check on the printed observations.",320);
      const lead="We recorded ", selected="the condition of the "+field;
      print(lead+selected+" at first light",300);
      print("and returned to inspect the same location in the late afternoon.",280);
      print(variant==="near"&&old?"The printed sheet shows the water line at the time of the first survey.":"The field notes for this site are available at the office all year.",260);
      print(old?"We ask for a comparison with the original map kept by the harbour.":"Additional details are given in the appendix to the published chart.",240);
      print(answer?"Our reply. We have now checked that location.":"Please review the measurements.",165);
      if(!revised){
        const a=42+text.widthOfTextAtSize(lead,14),b=a+text.widthOfTextAtSize(selected,14);
        const ann=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
          C:[1,.85,.33],F:4,Rect:[a,298,b,312],QuadPoints:[a,312,b,312,a,298,b,298],
          Contents:PDFHexString.fromText(role+" "+(i+1))});
        page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(ann)]));
      }
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}

async function pages(kind){
  const pair=[file("listA.pdf"),file("listB.pdf")];
  for(const [i,f] of pair.entries())fs.writeFileSync(f,await ledger(i===1,kind));
  const page=await tab(375);
  const $=id=>page.locator("#"+id);
  try{
    await upload(page,pair);
    const prior=Number(await $("trackN").textContent());
    if(kind==="unchanged"){
      assert.equal(prior,16);
      assert.equal(await $("chapterOpen").count(),0);
      await dismiss(page);
      const automatic=await output(page,"auto-list.pdf");
      assert.equal(automatic.length,16);
      for(const [pos,note]of automatic)assert.equal(note,pos>8?"Reply "+(pos-8):"Report "+pos);
      console.log("unchanged pages automatically retain all 16 notes");
      return;
    }
    await $("chapterOpen").click();
    const n=await page.locator("[data-select]").count();
    if(kind!=="distant"){
      assert.equal(n,0);
      assert.equal(await page.locator("#chapterRows [data-open]").count(),12);
      await $("chapterNext").click();assert.equal(await page.locator("[data-select]").count(),0);
      assert.equal(await page.locator("#chapterRows [data-open]").count(),4);
      assert.equal(prior,0);assert(!await $("chapterSave").isVisible());
      console.log(kind,"kept all sixteen marks out of the group");
      return;
    }
    assert.equal(n,12);
    await $("chapterToggle").click();
    await $("chapterNext").click();
    const m=await page.locator("[data-select]").count();
    assert(m>=1);
    await $("chapterToggle").click();
    await $("chapterPrev").click();
    assert.equal(await page.locator("input[data-select]:checked").count(),n);
    assert.equal(await $("chapterSave").textContent(),"确认所选 "+(m+n)+" 条");
    await $("chapterSave").click();
    await $("modal").waitFor({state:"hidden"});
    assert.equal(Number(await $("trackN").textContent()),prior+n+m);
    const notes=await output(page,"multi.pdf");
    assert.equal(notes.length,prior+n+m);
    for(const [pos,note]of notes)assert.equal(note,pos>8?"Reply "+(pos-8):"Report "+pos);
    await $("undo").click();
    assert.equal(Number(await $("trackN").textContent()),prior);
    console.log("two pages",prior,n,m,"verified placements and undo");
  }finally{await page.close()}
}

try{
  const a=await replyFootnotes(false),b=await replyFootnotes(true);
  fs.writeFileSync(file("draft.pdf"),a);
  fs.writeFileSync(file("revision.pdf"),b);
  assert.deepEqual((await paper(a)).map(k=>k.slice(0,2)),[[1,reviewMemo],[2,cautionMemo],[3,answerMemo]]);
  assert.deepEqual(await paper(b),[]);
  for(const w of [1360,320,375,768])await trial(w);
  await variants();
  for(const kind of ["heading","unchanged","near","distant"])await pages(kind);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
