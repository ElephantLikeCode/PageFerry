// Isolated fixtures for two checks on the unselected candidates.
// No publisher text, user files or answer keys are in these documents.
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";

const app=new URL("../dist/index.html",import.meta.url);
const dir=fileURLToPath(new URL("../qa/folio-choices/",import.meta.url));
fs.mkdirSync(dir,{recursive:true});

async function make(kind,revised){
  const pdf=await PDFDocument.create({updateMetadata:false});
  const [text,title,number]=await Promise.all([StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(f=>pdf.embedFont(f)));
  const when=new Date("2026-01-01T00:00:00Z");
  pdf.setCreationDate(when);pdf.setModificationDate(when);
  pdf.setAuthor("PageFerry examples");pdf.setTitle("The basin record");
  const reply=kind==="reply";
  const pages=revised?(reply?["reviewed","reply"]:["15, 24","0, 4","25, 34"]):["0, 4"];
  for(const [i,label] of pages.entries()){
    const page=pdf.addPage([510,545]);
    const ink=rgb(.09,.19,.23),sea=rgb(.02,.33,.30);
    function line(y,s,size=14,font=text,color=ink){
      assert(font.widthOfTextAtSize(s,size)<430,s);
      page.drawText(s,{x:41,y,size,font,color});
    }
    line(504,"HARBOUR RECORDS      /      TIDAL LEVELS",10,number,sea);
    page.drawLine({start:{x:41,y:491},end:{x:468,y:491},color:sea,thickness:.65});
    if(reply){
      line(451,label==="reply"?"Author response:":"Public reviews:",23,title,sea);
      line(421,label==="reply"?"We quote a passage from the first draft of the report.":"Report on the field observations");
      line(377,label==="reply"?"Reviewer 2:":"Reviewer #2 (Public review):",17,title);
    }else{
      line(451,"The basin record",23,title,sea);
      line(415,"Supplementary note on experimental design and label conventions.");
      line(377,"Sampling times",17,title);
    }
    line(344,"The stations along the northern embankment are shown in blue.");
    line(319,"We used the time of the first observation as a common starting point.");
    line(294,"This convention was applied to every panel in the present series.");
    const prefix="Read the ",subject="mean level at the entrance",y=256;
    const visible=label==="reviewed"?"mean water level at the entrance":subject;
    line(y,prefix+visible+" for measurements taken");
    line(235,reply?"after the change in the wind direction recorded at the lighthouse.":
         "over the next ["+label+"] minutes from the beginning of the test.");
    line(214,"Please use the horizontal scale for comparison with the other panels.");
    line(174,reply&&label==="reply"?"Our reply. We have checked the two readings.":
         "Compare the survey sheets in the appendix for further details.");
    line(43,"Fictional field record      /      PageFerry",10,number,sea);
    if(!revised){
      const x=41+text.widthOfTextAtSize(prefix,14),z=x+text.widthOfTextAtSize(subject,14);
      const b=y-2,t=y+12;
      const mark=pdf.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
        C:[1,.83,.3],F:4,Rect:[x,b,z,t],QuadPoints:[x,t,z,t,x,b,z,b],
        Contents:PDFHexString.fromText(reply?"请留在审稿意见里。":"原笔记是头四分钟的测量。")});
      page.node.set(PDFName.of("Annots"),pdf.context.obj([pdf.context.register(mark)]));
    }
  }
  return Buffer.from(await pdf.save({useObjectStreams:false,updateFieldAppearances:false}));
}
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});

async function show(width,kind,inputs,keep=false){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width<=400?762:914}});
  page.setDefaultTimeout(16000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("unexpected request")});
  const $=name=>page.locator("#"+name);
  try{
    await page.goto(app.href);
    await $("fileA").setInputFiles(inputs[0]);
    await $("fileB").setInputFiles(inputs[1]);
    await $("autoSafe").setChecked(kind==="reply"||keep);
    await $("start").click();
    await $("work").waitFor();
    assert.equal(await $("trackN").textContent(),keep?"1":"0");
    if(keep){
      assert.equal(kind,"plot");
      const out=path.join(dir,kind+"-kept-"+width+".pdf");
      await $("exportBtn").click();
      const download=page.waitForEvent("download");
      await $("savePDF").click();
      await (await download).saveAs(out);
      const pdf=await PDFDocument.load(fs.readFileSync(out));
      assert.deepEqual(pdf.getPages().map(p=>p.node.Annots()?.size()||0),[0,1,0]);
      const note=pdf.context.lookup(pdf.getPage(1).node.Annots().get(0));
      assert.equal(String(note.get(PDFName.of("Subtype"))),"/Highlight");
      assert.equal(note.get(PDFName.of("Contents")).decodeText(),"原笔记是头四分钟的测量。");
      assert.deepEqual(errors,[]);
      console.log(kind,width,"one note on page 2 in the exported PDF");
      return;
    }
    await $("overview").click();
    await $("indexRows").waitFor();
    const filter=kind==="reply"?"origins":"number";
    await page.locator('[data-slice="'+filter+'"]').click();
    const line=page.locator('#indexRows [data-jump="0"]');
    assert.match(await line.textContent(),kind==="reply"?/审稿意见.*作者回复.*候选 1，第 2 页/:/\[0, 4\].*位置 1/);
    await line.click();
    if(kind==="reply"){
      const view=page.getByRole("button",{name:"核对候选标题",exact:true});
      await view.click();
      await page.locator(".letterSheets canvas[data-ready=yes]").nth(1).waitFor();
      assert.match(await page.locator(".letterSheets").textContent(),/Author response:/);
    }else{
      await $("seePlaces").click();
      await $("backPlaces").waitFor();
      const values=await page.locator(".excerptPair bdi").allTextContents();
      assert.deepEqual(values.slice(0,2),["[0, 4]","[0, 4]"]);
      assert.deepEqual(values.slice(1).sort(),["[0, 4]","[15, 24]","[25, 34]"]);
    }
    assert(await page.evaluate(()=>[...document.querySelectorAll(
      "#modal,#modalContent,.placeEntry,.letterSheets,.excerptPair"
    )].every(el=>el.scrollWidth<=el.clientWidth+2)));
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(dir,kind+"-"+width+".png")});
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    assert.equal(await $("trackN").textContent(),"0");
    console.log(kind,width,"compared without accepting");
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}

try{
  for(const kind of ["plot","reply"]){
    const files=[];
    for(const edition of ["draft","revision"]){
      const f=path.join(dir,kind+"-"+edition+".pdf");
      fs.writeFileSync(f,await make(kind,edition==="revision"));
      files.push(f);
    }
    for(const width of [1360,320]){
      await show(width,kind,files);
      if(kind==="plot")await show(width,kind,files,true);
    }
  }
}finally{await browser.close()}
