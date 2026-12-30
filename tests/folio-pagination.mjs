// The opening number is a clue for the reader, never consent to move a note.
import {chromium} from "playwright";
import {PDFDocument,PDFHexString,PDFName,StandardFonts} from "pdf-lib";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const app=new URL("../dist/PageFerry-Folio.html",import.meta.url);
const out=fileURLToPath(new URL("../qa/folio-pagination/",import.meta.url));
fs.mkdirSync(out,{recursive:true});

async function article(later,broken=false){
  const doc=await PDFDocument.create({updateMetadata:false});
  const font=await doc.embedFont(StandardFonts.TimesRoman);
  const places=["Northport","Southpoint","Oakland","Upland","Bayview","Eastbank"];
  const size=12;
  for(let i=later?0:1;i<=5;i++){
    const num=i+Number(later),page=doc.addPage([612,792]),town=places[i];
    const put=(text,x,y)=>page.drawText(text,{font,x,y,size});
    put(String(broken&&num===3?77:num),300,752);
    put(town+" field transect",66,693);
    put("We visited the tidal basin before sunset and again after midnight.",66,650);
    put("The following measurements were made in the shallow channel near "+town+".",66,626);
    put("At fixed intervals two teams independently measured the salinity of the water.",66,602);
    const line="Readings from the "+town+" landing stage confirm this change in water quality.";
    put(line,66,578);
    put("The records for the preceding month were collected under similar conditions.",66,554);
    put("At daybreak we recovered the instruments and returned to the station.",66,530);
    put("The vertical datum is a bronze stud beside the "+town+" railway depot.",66,506);
    put(later?"Additional station records are available on request.":"Station records are kept at the laboratory.",66,400);
    if(later||i!==3)continue;
    const start=66+font.widthOfTextAtSize("Readings from the ",size);
    const end=start+font.widthOfTextAtSize(town+" landing stage",size);
    const mark=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
      Rect:[start,576,end,588],QuadPoints:[start,588,end,588,start,576,end,576],
      F:4,C:[1,.8,.2],Contents:PDFHexString.fromText("Check the pier.")});
    page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(mark)]));
  }
  return Buffer.from(await doc.save());
}
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
try{
  for(const broken of [false,true]){
    const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1280,height:846}});
    context.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("external request")});
    const page=await context.newPage(), $=id=>page.locator("#"+id);
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>errors.push(e.message.slice(0,120)));
    await page.goto(app.href);
    for(const [id,buffer] of [["fileA",await article(false)],["fileB",await article(true,broken)]]){
      await $(id).setInputFiles({name:id+".pdf",mimeType:"application/pdf",buffer});
    }
    await $("autoSafe").check();await $("start").click();
    await $("work").waitFor();
    await $("overview").waitFor();
    await $("overview").click();await $("indexRows").waitFor();
    const filter=page.locator("[data-slice=pagination]");
    assert.equal(await filter.count(),broken?0:1,await $("indexRows").innerText());
    if(!broken){
      await filter.click();
      const pick=page.locator("#indexRows [data-jump]");
      assert.equal(await pick.count(),1);
      assert.equal(await pick.locator(".indexCue").innerText(),"页首数字　3 → 4");
      await pick.click();
      assert.match(await page.locator(".folioNote").innerText(),/连续三页/);
      assert.match(await page.locator(".changedCue").first().innerText(),/3 → 4/);
      for(const [width,height] of [[1360,840],[375,812],[320,740]]){
        await page.setViewportSize({width,height});
        const spill=await page.evaluate(()=>[document.documentElement,
          ...document.querySelectorAll(".folioNote,.changedCue,.readLabel")].map(x=>x.scrollWidth-x.clientWidth));
        assert(spill.every(v=>v<=2),width+" "+spill.join(","));
        await page.screenshot({path:out+"clue-"+width+".png"});
      }
    }else{
      await page.locator("#indexRows [data-jump]").first().click();
      assert.equal(await page.locator(".changedCue").count(),0);
    }
    await $("exportBtn").click();
    const download=page.waitForEvent("download");
    await $("save").click();
    const file=out+(broken?"interrupted":"numbered")+".json";
    await (await download).saveAs(file);
    const rows=JSON.parse(fs.readFileSync(file,"utf8")).rows;
    assert.equal(rows.length,1);
    assert(!rows[0].action&&!rows[0].byRule);
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log("Verified numbered and interrupted headers, retained review decisions.");
}finally{await browser.close()}
