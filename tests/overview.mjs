// Verify real desktop and narrow-window review. No test hooks in the page.
import {run} from "./browser.mjs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
const {PDFDocument,PDFHexString,StandardFonts,PDFName:N}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const folder="qa/projection";
fs.mkdirSync(folder,{recursive:true});
const bounds=[];
async function make(file,before){
  const doc=await PDFDocument.create();
  const f=await doc.embedFont(StandardFonts.Helvetica);
  const span=s=>f.widthOfTextAtSize(s,12);
  for(let i=0;i<24;i++){
    const pg=doc.addPage([780,620]);
    const left="At post "+(14+i)+", please record the ";
    const phrase=i===2?"instruction":"weather pattern "+(100+i);
    const right=" before opening gate "+(11+i)+" on Sunday.";
    const change=i===0?" in direct sunlight":i===1?"recently observed ":i===2?"aldescription":"";
    const next=i===1?change+phrase:phrase+change;
    pg.drawText("January log on platform "+(14+i),{font:f,size:15,x:32,y:560});
    pg.drawText(left+(before?phrase:next)+right,{font:f,size:12,x:32,y:498});
    pg.drawText("Thank you for visiting station "+(1000+i)+".",{font:f,size:11,x:32,y:440});
    if(!before)continue;
    const start=32+span(left),end=start+span(phrase);
    bounds.push([start+(i===1?span(change):0),end+(i===1?span(change):0)]);
    const text=t=>PDFHexString.fromText(t),ctx=doc.context;
    pg.node.addAnnot(ctx.register(ctx.obj({Type:"Annot",Subtype:"Highlight",P:pg.ref,
      Rect:[start,495,end,509],QuadPoints:[start,509,end,509,start,495,end,495],C:[1,.8,.15],F:4,
      NM:text("jan-"+i),T:text("M. Lee"),Contents:text("Check this reading "+i+".")})));
  }
  fs.writeFileSync(path.join(folder,file),await doc.save());
}
await make("a.pdf",true);await make("b.pdf",false);
await run(async page=>{
 const q=s=>page.locator(s),id=k=>q("#"+k),tap=k=>id(k).click();
 const row=n=>q('[data-row="'+n+'"]');
 const setSize=(width,height)=>page.setViewportSize({width,height});
 const chosen=async(n)=>assert.equal(await q('[data-alt="'+n+'"]').getAttribute('aria-pressed'),'true');
 const check=async()=>{
   const errors=await page.evaluate(()=>[...document.querySelectorAll("body,dialog,#modalContent,#indexFilters,#indexRows,#decision,#views,.navi,.alternates,#work")]
    .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.id||e.className,e.scrollWidth,e.clientWidth]));
   assert.deepEqual(errors,[]);
 };
 await tap("changes");assert.match(await id("modalContent").textContent(),/0\.1.*0\.2|0\.3.*0\.2.*0\.1/s);
 await tap("versionDemo");await q('[data-half="1"]').waitFor();
 assert.match(await q(".new .excerpt").innerText(),/盐度/);
 assert.match(await q(".old .excerpt").innerText(),/深度/);
 assert.match(await q(".new .sheetLink").innerText(),/1–2/);
 await tap("restart");await id("home").waitFor();
 await tap("deskDemo");await q('[data-row="7"].active').waitFor();
 assert.equal(await q("#focus canvas").count(),0);
 assert.equal(await q("#focus .excerpt").count(),2);
 assert.equal(await q(".old .excerpt mark").innerText(),"需要");
 assert.equal(await q(".new .excerpt mark").innerText(),"无需");
 assert.match(await q(".pickAlt").first().innerText(),/第 6 页/);
 await chosen(0);
 await tap("overview");
 assert.equal(await q("[data-jump]").count(),12);
 assert.equal(await q('[data-jump="5"] .beforeText mark').innerText(),"includes");
 assert.equal(await q('[data-jump="5"] .afterText mark').innerText(),"excludes");
 await q('[data-slice="edit"]').click();
 await q('[data-jump="5"]').click();
 assert.equal(await q(".new .excerpt mark").innerText(),"excludes");
 assert.equal(await id("trackN").innerText(),"0");
 await tap("restart");await tap("demo");await id("work").waitFor();
 await setSize(390,844);await tap("overview");
 assert.equal(await q("[data-jump]").count(),6);
 await q('[data-slice="move"]').click();assert.equal(await q("[data-jump]").count(),4);
 await q('[data-slice="check"]').click();assert.equal(await q("[data-jump]").count(),1);
 await q('[data-slice="edit"]').click();assert.equal(await q("[data-jump]").count(),1);
 await q('[data-jump="1"]').click();await chosen(0);
 await tap("contextInfo");await q(".contextInfo h3").first().waitFor();await tap("modalX");
 await tap("restart");await setSize(1280,800);
 await id("pairInput").setInputFiles(["a.pdf","b.pdf"].map(k=>path.resolve(folder,k)));
 await tap("start");await id("work").waitFor();
 assert.equal(await id("total").textContent(),"24");
 await tap("overview");
 assert.equal(await q("[data-jump]").count(),20);
 for(const w of [320,350,390,480,591,768,830,1280]){await setSize(w,760);await check()}
 await tap("nextSet");assert.equal(await q("[data-jump]").count(),4);
 await tap("prevSet");await q('[data-jump="0"]').click();await chosen(0);
 for(let k of [0,1]){
   await row(k).click();
   assert.equal(await q(".new .excerpt u").innerText(),"weather pattern "+(100+k));
   assert.ok((await q(".new .excerpt mark").allTextContents()).join("").includes(k?"observed":"sunlight"));
   assert.ok(!(await row(k).locator(".badge.same").count()));
   await q('[data-alt="1"]').click();await chosen(1);
   assert.ok((await q(".new .excerpt").innerText()).includes(k?"observed":"sunlight"));
   await tap("undo");await chosen(0);
   await tap("keep");
 }
 await row(2).click();
 assert.equal(await q(".new .excerpt").innerText(),"instructionaldescription");
 assert.equal(await id("trackN").textContent(),"2");
 await tap("exportBtn");const event=page.waitForEvent("download");await tap("savePDF");
 const dest=path.join(folder,"out.pdf");await (await event).saveAs(dest);
 const out=await PDFDocument.load(fs.readFileSync(dest));
 for(const [i,p] of out.getPages().entries()){
   assert.equal(p.node.Annots()?.size()||0,i<2?1:0);
   if(i>=2)continue;
   const numbers=p.node.Annots().lookup(0).lookup(N.of("QuadPoints"));
   for(const [n,ix] of [[0,0],[2,1]])assert.ok(Math.abs(numbers.get(n).asNumber()-bounds[i][ix])<.35);
 }
 console.log("Version notes, overview filters, natural-word highlighting, 24-page results, overlap guards, exported boundaries OK.");
},{qa:false,width:1280,height:820});
