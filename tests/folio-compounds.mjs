// A compound and an unrelated discretionary break in one highlighted
// phrase. Compare the two uninstrumented pages, with an unhyphenated
// decoy and an optional literal hit elsewhere. No input leaves the machine.
import {chromium} from "playwright";
import {PDFDocument,PDFHexString,PDFName,StandardFonts} from "pdf-lib";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/folio-mixed/",root));
fs.mkdirSync(dir,{recursive:true});
const input=async(target,extra)=>{
  const doc=await PDFDocument.create({updateMetadata:false});
  const font=await doc.embedFont(StandardFonts.TimesRoman);
  const page=doc.addPage([425,605]),size=14;
  const put=(text,y)=>page.drawText(text,{x:42,y,font,size});
  put("Coastal observations",542);
  put("Study section A",491);
  if(target){
    put("long-",450);
    put("term calibra-",432);
    put("tion",414);
    put("Study section B",359);
    put("longterm calibration",341);
    if(extra){
      put("Appendix",299);
      put("long-term calibration",281);
    }
  }else{
    const label="long-term calibration";
    put(label,450);
    const right=42+font.widthOfTextAtSize(label,size);
    const mark=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
      Rect:[42,447,right,462],QuadPoints:[42,462,right,462,42,447,right,447],
      F:4,C:[1,.8,.2],Contents:PDFHexString.fromText("Use section A.")});
    page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(mark)]));
  }
  return Buffer.from(await doc.save());
};
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
  const original=await input(false,false);
  for(const width of [1360,375,320]){
    for(const extra of [false,true]){
      const next=await input(true,extra);
      let saved;
      for(const current of [false,true]){
        const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:865}});
        ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
        const page=await ctx.newPage(),$=id=>page.locator("#"+id);
        page.on("pageerror",e=>errors.push(e.message.slice(0,142)));
        page.setDefaultTimeout(18000);
        await page.goto(new URL(current?"dist/index.html":"dist/PageFerry-Paired.html",root).href);
        for(const [name,buffer] of [["fileA",original],["fileB",next]]){
          await $(name).setInputFiles({name:name+".pdf",mimeType:"application/pdf",buffer});
        }
        await $("start").click();
        await $("work").waitFor();
        assert.equal(await $("trackN").textContent(),"0");
        await $("findAnother").click();
        await $("findSource").click();
        const hits=page.locator("[data-quote-hit]");
        const list=await hits.allTextContents();
        console.log(width,extra,current,JSON.stringify(list));
        assert.equal(list.length,Number(extra)+Number(current));
        const spans=await hits.locator('mark').allTextContents();
        if(!current)saved=spans;
        else{
          assert.deepEqual(spans.slice(0,saved.length),saved);
          assert.match(list.at(-1),/保留 long-term.*拼回 calibration/);
          assert.match(list.at(-1),/断词和连字符/);
          assert(await $("usePick").isDisabled());
          assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
             "#modal,#modalContent,.quoteTools,#hits,[data-quote-hit],.manualTools"
          )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.id)),[]);
          await hits.last().click();
          await page.waitForFunction(()=>!document.getElementById("usePick").disabled);
          await page.screenshot({path:dir+width+"-"+Number(extra)+".png"});
          await $("usePick").click();
          assert.equal(await $("trackN").textContent(),"0");
          await $("keep").click();
          await $("exportBtn").click();
          const offered=page.waitForEvent("download");
          await $("savePDF").click();
          const pdf=await offered;
          const file=dir+width+"-"+Number(extra)+".pdf";
          await pdf.saveAs(file);
          const output=await PDFDocument.load(fs.readFileSync(file));
          const p=output.getPage(0);
          const marks=p.node.Annots().asArray().map(r=>output.context.lookup(r))
            .filter(m=>String(m.get(PDFName.of("Subtype")))==="/Highlight");
          assert.equal(marks.length,1);
          assert.equal(marks[0].get(PDFName.of("Contents")).decodeText(),"Use section A.");
          const v=marks[0].get(PDFName.of("QuadPoints")).asArray().map(t=>t.asNumber());
          assert.equal(v.length,24);
          for(let i=0;i<3;i++)assert(Math.abs(v[8*i+1]-(450-18*i))<16);
        }
        assert.deepEqual(errors,[]);
        await ctx.close();
      }
    }
  }
}finally{await browser.close()}
