// A short alternative is on the same page and ends on the same glyph as
// the full word. The section heading has also changed. Exercise a manual
// decision in the shipped reader, without giving its matcher an answer.
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";
import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {sheets,fieldNote} from "../tools/folio-counters.mjs";

const root=new URL("../",import.meta.url);
const saved=fileURLToPath(new URL("qa/folio-prefix/",root));
fs.mkdirSync(saved,{recursive:true});
const note="确认重新开放的日期，别漏掉前缀。";
async function circular(after){
  const d=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  d.setCreationDate(date);d.setModificationDate(date);d.setAuthor("PageFerry examples");
  d.setTitle("The reading room");d.setProducer("PageFerry");d.setCreator("PageFerry");
  const body=await d.embedFont(StandardFonts.TimesRoman);
  const title=await d.embedFont(StandardFonts.TimesRomanBold);
  const small=await d.embedFont(StandardFonts.Helvetica);
  const width=s=>body.widthOfTextAtSize(s,14);
  const ink=rgb(.1,.16,.22),teal=rgb(.01,.32,.34),quiet=rgb(.32,.38,.41);
  for(let i=0;i<2;i++){
    const p=d.addPage([600,800]);
    const draw=(text,y,size=14,font=body,color=ink,x=58)=>{
      assert(x+font.widthOfTextAtSize(text,size)<=542,text);
      p.drawText(text,{x,y,size,font,color});
    };
    const rule=y=>p.drawLine({start:{x:58,y},end:{x:542,y},thickness:.5,color:quiet});
    draw("THE READING ROOM    /    HOUSE NOTES",747,10,small,teal);
    rule(731);
    draw(i===0?"Information desk":"The South Wing",685,23,title,teal);
    if(i===0){
      draw("The doors of the library now open onto the market square.",600);
      draw("During the repairs, visitors may return their books at the front desk.",579);
      draw("The coming month will have three additional opening days.",558);
      draw("Please check these dates before you arrange a visit.",537);
      for(const [j,item] of ["North desk","South desk","Post room","Concert hall"].entries()){
        draw(item+": opening times are posted by the gate.",480-24*j);
      }
    }else{
      draw("These notes were first circulated last year when our branch closed for repairs.",621);
      draw(after?"Dates for the choir":"Dates for the theatre",579,15,title,teal);
      const before="We await the ",word="re-opening";
      if(after){
        draw(before+"re-",558);
        draw("opening of the children's reading room on the first floor.",537);
      }else{
        draw(before+word+" of the children's",558);
        draw("reading room on the first floor.",537);
        const x=58+width(before),u=x+width(word);
        const mark=d.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,C:[1,.8,.14],F:4,
          Rect:[x,556,u,570],QuadPoints:[x,570,u,570,x,556,u,556],Contents:PDFHexString.fromText(note)});
        p.node.set(PDFName.of("Annots"),d.context.obj([d.context.register(mark)]));
      }
      draw("Before your visit, check the timetable on the notice board by the main entrance.",516);
      draw("It will also be available in the next issue of our newsletter.",495);
    }
    rule(82);
    draw("Fictional circular     /     PageFerry",60,10,small,quiet);
    draw(String(i+1),60,10,small,quiet,532);
  }
  return Buffer.from(await d.save({useObjectStreams:false,updateFieldAppearances:false}));
}
const errors=[];
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function launch(buffers,width){
  const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:815}});
  const page=await ctx.newPage(),$=id=>page.locator("#"+id);
  ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(18000);
  await page.goto(new URL("dist/index.html",root).href);
  for(const [i,id] of ["fileA","fileB"].entries()){
    await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer:buffers[i]});
  }
  await $("autoSafe").check();await $("start").click();
  await $("work").waitFor();await page.evaluate(()=>document.fonts.ready);
  return {ctx,page,$};
}
async function verify(page,width){
  await page.evaluate(()=>document.fonts.ready);
  const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    ".readLabel,.prefixChoice,.prefixChoice bdi,.slipQuote,.slipItem,.slipBody,.slipCopy,.slipList,.slipDesk,#modalContent,#modalActions"
  )].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth]));
  assert.deepEqual(overflow,[],width+" px");
  assert.deepEqual(errors,[]);
}
async function checkDownload(page,$,id,circular){
  await $("exportBtn").click();
  const offer=page.waitForEvent("download");
  await $("savePDF").click();
  const path=saved+id+".pdf";
  await(await offer).saveAs(path);
  const pdf=await PDFDocument.load(fs.readFileSync(path));
  assert.equal(pdf.getPageCount(),circular?2:4);
  for(const [i,p]of pdf.getPages().entries()){
    const notes=p.node.Annots()?.asArray().map(r=>pdf.context.lookup(r))||[];
    assert.equal(notes.length,i===1?1:0);
    if(i!==1)continue;
    const [mark]=notes;
    assert.equal(String(mark.get(PDFName.of("Subtype"))),"/Highlight");
    assert.equal(mark.get(PDFName.of("Contents")).decodeText(),circular?note:fieldNote);
    const coords=mark.get(PDFName.of("QuadPoints")).asArray().map(x=>x.asNumber());
    if(circular){
      // The first line contains exactly "re-" and the second "opening".
      assert.equal(coords.length,16);
      for(const [i,x] of [[0,135.364],[2,150.904],[8,58],[10,103.108]])assert(Math.abs(coords[i]-x)<0.3);
      assert(coords[1]>565&&coords[5]<558&&coords[9]>544&&coords[13]<537);
    }else{
      assert.equal(coords.length,8);assert(coords[1]>545&&coords[1]<564&&coords[5]<545);
    }
  }
}
try{
  const inputs=await Promise.all([false,true].map(circular));
  fs.writeFileSync(saved+"draft.pdf",inputs[0]);fs.writeFileSync(saved+"reprint.pdf",inputs[1]);
  for(const width of [1360,375,320,768]){
    const {ctx,page,$}=await launch(inputs,width);
    const line=page.locator(".prefixChoice"),flip=line.locator("button");
    await flip.waitFor();
    const pending=async()=>{
      assert.equal(await $("trackN").textContent(),"0");
      await verify(page,width);
    };
    await pending();assert.match(await line.innerText(),/只圈到 opening/);
    await page.screenshot({path:saved+"short-"+width+".png"});
    await flip.click();await pending();
    assert.match(await line.innerText(),/少了 re-/);
    assert.equal(await flip.innerText(),"查看短选区");
    assert(await flip.evaluate(el=>el===document.activeElement));
    await page.screenshot({path:saved+"full-"+width+".png"});
    await page.keyboard.press("Enter");await pending();
    assert.equal(await flip.innerText(),"查看完整词");
    await flip.click();await pending();await $("keep").click();
    assert.equal(await $("trackN").textContent(),"1");
    assert.equal(await line.count(),0);
    await checkDownload(page,$,"whole-"+width,true);
    assert.deepEqual(errors,[]);await ctx.close();
    console.log("Restored both quads only on confirmation at",width);
  }
  for(const [mode,width,why]of [
    ["literal-space",375,""],["literal-solid",1360,""],["literal-solid",320,""],["literal-space",768,""],
    ["literal-negation",375,"前文有改动"],["literal-quantity",320,"后文有改动"],
    ["literal-title",1360,"标题不同"],["offset",768,"多个候选位置"],
  ]){
    const inputs=await Promise.all([false,true].map(side=>sheets(side,mode)));
    const {ctx,page,$}=await launch(inputs,width);
    const open=async()=>{
      await $("overview").click();
      await page.locator('#indexFilters [data-slice="wrap"]').click();
      await $("openCutDesk").click();
      await $("slipExit").waitFor();
      assert.equal(await $("trackN").textContent(),"0");
      assert.equal(await page.locator(".slipList input:checked").count(),0);
      await verify(page,width);
    };
    assert.equal(await page.locator(".prefixChoice").count(),0);
    await open();
    const id=mode+"-"+width;
    const list=page.locator(".slipList");
    assert((await list.innerText()).includes(fieldNote));
    assert.match(await list.innerText(),/field-↵survey → field-survey/);
    await page.screenshot({path:saved+id+".png"});
    if(why){
      assert((await list.innerText()).includes(why),id);
      assert.equal(await page.locator(".slipPick").count(),0);
      assert.equal(await $("slipSave").count(),0);
      await $("slipExit").click();
      assert.equal(await $("trackN").textContent(),"0");
    }else{
      assert.equal(await list.locator("strong").innerText(),"field-survey");
      assert.match(await list.locator(".slipQuote").innerText(),/include a signed field-survey form/);
      assert(await $("slipSave").isDisabled());
      await $("slipAll").check();
      await $("slipExit").click();await open();
      await page.locator(".slipPick").check();await $("slipSave").click();
      assert.equal(await $("trackN").textContent(),"1");
      await $("undo").click();await open();
      await $("slipAll").check();await $("slipSave").click();
      await checkDownload(page,$,id,false);
    }
    assert.deepEqual(errors,[]);
    await ctx.close();console.log("Sheet",id,why||"confirmed by hand");
  }
}finally{await browser.close()}
