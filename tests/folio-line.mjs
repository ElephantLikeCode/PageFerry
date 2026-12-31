// A single line of prose with a short subscript. A pair of letters is
// represented by one PDF glyph and a one-to-many Unicode mapping.
import {PDFDocument,PDFHexString,PDFName,StandardFonts,
  beginText,setFontAndSize,setTextMatrix,showText,endText} from "pdf-lib";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/folio-line/",root));
fs.mkdirSync(dir,{recursive:true});
import {ligature} from "./folio-typeface.mjs";
const note="下标表示有效读数，别把它当作测次。";
async function ledger(after,mode){
  const d=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  d.setCreationDate(date);d.setModificationDate(date);
  d.setAuthor("PageFerry examples");d.setTitle("Lamp readings");
  d.setProducer("PageFerry");d.setCreator("PageFerry");
  const p=d.addPage([612,792]),font=await d.embedFont(StandardFonts.TimesRoman);
  const sz=13,sub=9.6,dx=after?8:0,dy=after?-23:0;
  const width=(s,n=sz)=>Array.from(s).reduce((w,c)=>w+font.widthOfTextAtSize(c,n),0);
  const text=(s,y,x=68,size=sz)=>p.drawText(s,{x:x+dx,y:y+dy,size,font});
  text("Appendix C. Field measurements",725);
  text("Light meters are checked on shore each day before dawn.",680);
  text("Our volunteers note a reading for every visit to the lamp room.",657);
  text("Let the lower index stand for the effective reading at each position.",634);
  const left="At every stop we record T",right=" and the date from the original chart.";
  const x=68+width(left),y=610-(mode==="drift"&&after?2.4:1.8);
  text(left,610);
  text("e",y,x,sub);
  ligature(d,p);
  p.pushOperators(beginText(),setFontAndSize(PDFName.of("Ff"),sub),
    setTextMatrix(1,0,0,1,x+width("e",sub)+dx,y+dy),
    showText(PDFHexString.of("41")),endText());
  const last=x+width("e",sub)+sub*.63,limit=last+width(right);
  text(right,610,last);
  text("The assignment of a number to a place is made at the end of a survey.",586);
  text("The next field book is stored in the library at the base of the old tower.",562);
  text("The paper log is maintained as a separate record.",538);
  text(after?"Printed in July by the navigators.":"Original copy. Printed in April.",259);
  const x1=mode==="narrow"?68.4:68;
  if(!after){
    const mark=d.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,F:4,C:[1,.84,.2],
      Rect:[x1,606,limit,620],QuadPoints:[x1,620,limit,620,x1,606,limit,606],
      Contents:PDFHexString.fromText(note)});
    p.node.set(PDFName.of("Annots"),d.context.obj([d.context.register(mark)]));
  }
  return Buffer.from(await d.save({useObjectStreams:false,updateFieldAppearances:false}));
}
async function inspect(bytes){
  const d=await PDFDocument.load(bytes);
  assert.equal(d.getPageCount(),1);
  const list=d.getPages()[0].node.Annots().asArray();
  assert.equal(list.length,1);
  const a=d.context.lookup(list[0]);
  assert.equal(String(a.get(PDFName.of("Subtype"))),"/Highlight");
  assert.equal(a.get(PDFName.of("Contents")).decodeText(),note);
  return a.get(PDFName.of("QuadPoints")).asArray().map(x=>x.asNumber());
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
  const pages=await Promise.all(["Print","Line"].map(name=>open("qa/PageFerry-"+name+".html")));
  const pairs=mode=>Promise.all([false,true].map(after=>ledger(after,mode)));
  for(const mode of ["stable","drift","narrow"]){
    const files=await pairs(mode);
    const points=await inspect(files[0]);
    const translated=points.map((v,i)=>v+(i%2?-23:8));
    let before;
    if(mode==="stable"){
      fs.writeFileSync(dir+"draft.pdf",files[0]);fs.writeFileSync(dir+"revision.pdf",files[1]);
    }
    for(const [i,page]of pages.entries()){
      await page.waitForFunction(()=>!!window.testing);
      const params=[...files.map(b=>b.toString("base64")),true,true];
      const {out,pdf,pdfAll}=await page.evaluate(z=>window.testing.align(z),params);
      assert.equal(out.length,1);assert.equal(out[0].status,"same");
      assert.equal(out[0].reason,"aligned");assert.match(out[0].quote,/Teff and/);
      const buf=Buffer.from(pdf,"base64"),actual=await inspect(buf);
      assert.deepEqual(actual,await inspect(Buffer.from(pdfAll,"base64")));
      if(!i){
        assert.equal(actual.length,24);before=actual;
      }else if(mode==="stable"){
        assert.equal(actual.length,8);
        for(const [index,value]of actual.entries())assert(Math.abs(translated[index]-value)<.0001);
      }else{
        // A moved subscript or an inset edge must keep the reconstructed runs.
        assert.deepEqual(actual,before);
      }
      if(mode==="stable")fs.writeFileSync(dir+(i?"kept":"rebuilt")+".pdf",buf);
    }
  }
  for(const p of pages)await p.close();

  const page=await open("dist/index.html"),$=id=>page.locator("#"+id);
  const files=await pairs("stable");
  for(const [i,id]of ["fileA","fileB"].entries()){
    await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer:files[i]});
  }
  await $("autoSafe").check();await $("start").click();await $("work").waitFor();
  assert.equal(await $("trackN").innerText(),"1");
  await $("exportBtn").click();
  const offer=page.waitForEvent("download");
  await $("savePDF").click();
  const copy=dir+"reader.pdf";
  await(await offer).saveAs(copy);
  assert.deepEqual(await inspect(fs.readFileSync(copy)),await inspect(fs.readFileSync(dir+"kept.pdf")));
  await page.close();assert.deepEqual(errors,[]);
  console.log("Checked a mixed-size line, two refusals and a public export.");
}finally{await browser.close()}
