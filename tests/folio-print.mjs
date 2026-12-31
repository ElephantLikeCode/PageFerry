// A short advance and a right overhang. The final pair of letters is
// represented by one PDF glyph and a one-to-many Unicode mapping.
import {PDFDocument,PDFHexString,PDFName,StandardFonts,
  beginText,setFontAndSize,setTextMatrix,showText,endText} from "pdf-lib";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/folio-print/",root));
fs.mkdirSync(dir,{recursive:true});
function ligature(d,p){
  const c=d.context;
  const map=c.register(c.stream([
    "/CIDInit /ProcSet findresource begin","12 dict begin","begincmap",
    "/CIDSystemInfo << /Registry (PageFerry) /Ordering (Unicode) /Supplement 0 >> def",
    "/CMapName /FinalDoubleF def","/CMapType 2 def",
    "1 begincodespacerange","<00> <FF>","endcodespacerange",
    "1 beginbfchar","<41> <00660066>","endbfchar",
    "endcmap","CMapName currentdict /CMap defineresource pop","end","end",
  ].join("\n")));
  const strokes=[
    "20 0 155 17 re f 54 0 65 520 re f",
    "54 516 m 54 720 293 755 293 624 c 232 550 242 745 144 650 c 118 624 119 565 119 505 c f",
    "12 413 239 35 re f",
  ].join("\n");
  const ff=c.register(c.stream("380 0 0 -10 580 740 d1\nq\n"+strokes+
    "\n1 0 0 1 261 0 cm\n"+strokes+"\nQ\n"));
  const face=c.register(c.obj({Type:"Font",Subtype:"Type3",Name:"Ff",
    FontBBox:[0,-10,580,740],FontMatrix:[.001,0,0,.001,0,0],FirstChar:65,LastChar:65,
    CharProcs:{ff},Encoding:{Type:"Encoding",Differences:[65,"ff"]},
    Resources:{},Widths:[380],ToUnicode:map}));
  p.node.setFontDictionary(PDFName.of("Ff"),face);
}
const note="截止日期只适用于观测记录。";
async function sample(after,mode){
  const d=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  d.setCreationDate(date);d.setModificationDate(date);
  d.setAuthor("PageFerry examples");d.setTitle("The summer register");
  d.setProducer("PageFerry");d.setCreator("PageFerry");
  const p=d.addPage([612,792]),font=await d.embedFont(StandardFonts.TimesRoman),size=14;
  const dx=after?11:0,dy=after?-7:0;
  // The stream below does not apply kerning pairs.
  const width=t=>Array.from(t).reduce((n,c)=>n+font.widthOfTextAtSize(c,size),0);
  const text=(s,y,x=58)=>p.drawText(s,{x:x+dx,y:y+dy,size,font});
  text(after&&mode==="title"?"Revised material":"Original material",707);
  text("The dates listed below are for the volunteers working on shore.",636);
  text("All observations should be entered in the official archive before the tide changes.",615);
  text("The local harbour office collects these records and dates each sheet separately.",594);
  const prefix="Please make sure the station can be reached before the ";
  text(prefix+"cut-",573);
  const offset=after&&mode==="spacing"?-3:0,y=552+offset;
  text("o",y);
  ligature(d,p);
  const x=58+width("o"),advance=.38*size;
  p.pushOperators(beginText(),setFontAndSize(PDFName.of("Ff"),size),
    setTextMatrix(1,0,0,1,x+dx,y+dy),showText(PDFHexString.of("41")),endText());
  text("date for the summer programme. Only the log from the main station is needed.",y,x+advance+5.8);
  text("If you cannot deliver these records in person you may send them by post.",531);
  text("Keep the attached instructions for future reference.",510);
  text(after?"This copy was issued in July.":"The old edition was printed in May.",248);
  if(!after){
    const a=58+width(prefix),b=a+width("cut-"),z=x+advance+(mode==="bare"?0:2.8);
    const quad=(l,r,k)=>[l,k+10,r,k+10,l,k-3,r,k-3];
    const mark=d.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,F:4,C:[1,.84,.2],
      Rect:[58,549,b,583],QuadPoints:[...quad(a,b,573),...quad(58,z,552)],
      Contents:PDFHexString.fromText(note)});
    p.node.set(PDFName.of("Annots"),d.context.obj([d.context.register(mark)]));
  }
  return Buffer.from(await d.save({useObjectStreams:false,updateFieldAppearances:false}));
}

async function checkCopy(bytes,expected){
  const d=await PDFDocument.load(bytes);
  assert.equal(d.getPageCount(),1);
  const list=d.getPages()[0].node.Annots().asArray();
  assert.equal(list.length,1);
  const a=d.context.lookup(list[0]);
  assert.equal(String(a.get(PDFName.of("Subtype"))),"/Highlight");
  assert.equal(a.get(PDFName.of("Contents")).decodeText(),note);
  const pts=a.get(PDFName.of("QuadPoints")).asArray().map(x=>x.asNumber());
  assert.equal(pts.length,16);
  // Saved boundaries translated by 11 pt horizontally and -7 pt vertically.
  for(const [i,x]of [[0,376.902],[2,398.672],[8,69],[10,expected],[14,expected]]){
    assert(Math.abs(pts[i]-x)<.01,"wrong boundary at "+i+" in "+pts);
  }
  return pts;
}
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function open(file){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1200,height:765}});
  page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  await page.goto(new URL(file,root).href);
  return page;
}
try{
  const pages=await Promise.all(["Chapters","Print"].map(name=>open("qa/PageFerry-"+name+".html")));
  const pair=mode=>Promise.all([false,true].map(s=>sample(s,mode)));
  for(const mode of ["full","bare","spacing","title"]){
    const files=await pair(mode);
    if(mode==="full"){
      fs.writeFileSync(dir+"draft.pdf",files[0]);fs.writeFileSync(dir+"revision.pdf",files[1]);
    }
    for(const [i,page] of pages.entries()){
      await page.waitForFunction(()=>!!window.testing);
      const params=[...files.map(b=>b.toString("base64")),true,true];
      const {out,pdf}=await page.evaluate(z=>window.testing.align(z),params);
      assert.equal(out.length,1);
      assert.equal(out[0].quote,"cut-\noff");
      if(mode==="title"){
        assert.equal(out[0].status,"review");assert(!pdf);continue;
      }
      assert.equal(out[0].status,"same",mode);
      const buf=Buffer.from(pdf,"base64"),restored=i===1&&mode==="full";
      const points=await checkCopy(buf,restored?84.12:81.32);
      assert(Math.abs(points[9]-(mode==="spacing"?551.8:restored?555:554.8))<.01);
      if(mode==="full")fs.writeFileSync(dir+(i?"corrected":"earlier")+".pdf",buf);
    }
  }
  for(const page of pages)await page.close();

  const page=await open("dist/index.html"),$=id=>page.locator("#"+id);
  const files=await pair("full");
  for(const [i,id] of ["fileA","fileB"].entries()){
    await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer:files[i]});
  }
  await $("autoSafe").check();await $("start").click();await $("work").waitFor();
  assert.equal(await $("trackN").innerText(),"1");
  await $("exportBtn").click();
  const offer=page.waitForEvent("download");
  await $("savePDF").click();
  const copy=dir+"reader.pdf";
  await(await offer).saveAs(copy);
  const actual=await checkCopy(fs.readFileSync(copy),84.12);
  const expected=await checkCopy(fs.readFileSync(dir+"corrected.pdf"),84.12);
  assert.deepEqual(actual,expected);
  await page.close();assert.deepEqual(errors,[]);
  console.log("Checked the final glyph in two replay programs and the public export.");
}finally{await browser.close()}
