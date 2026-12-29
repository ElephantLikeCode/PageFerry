// Offline acceptance checks for typed editorial marks. All inputs are generated.
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,degrees,rgb}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const dir=path.resolve("qa/editorial");
fs.mkdirSync(dir,{recursive:true});
const file=n=>path.join(dir,n+".pdf");
const note=s=>Hex.fromText(s);
async function make(before,mode="",many=0) {
  const doc=await Doc.create(),ctx=doc.context;
  if(!before)doc.addPage([600,800]).drawText("Cover",{x:50,y:700});
  const add=(p,kind,msg,rect,fields={})=>{
    const ref=ctx.register(ctx.obj({Type:"Annot",P:p.ref,Subtype:kind,Rect:rect,F:4,T:note("校阅者"),Contents:note(msg),
      CA:.92,C:[.9,.22,.12],NM:note("example-"+msg),...fields}));
    p.node.addAnnot(ref);
    return ref;
  };
  const pages=(before&&mode==="olddupe"||!before&&mode==="dupe")?2:1;
  for(let i=0;i<pages;i++){
    const p=doc.addPage([600,800]);
    const flags=[14,600,38,624];
    if(mode!=="sparse"){
      p.drawText("A lecture note on tidal flow. Station 304. Measurements of water levels.",{x:45,y:698,size:12});
      p.drawText("Only compare averages from the same tide cycle. Record the time and place.",{x:45,y:630,size:12});
      p.drawText("Wind is measured north of the bridge. The original values are in table 7.",{x:45,y:585,size:12});
    }
    if(!before){
      if(mode==="graphic")p.drawRectangle({x:400,y:515,width:4,height:4,color:rgb(0,0,0)});
      if(mode==="rotate")p.setRotation(degrees(90));
      if(mode==="trim")p.setCropBox(0,0,582,800);
      if(mode==="oldnote")add(p,"Text","不同批注",flags,{Name:"Note"});
      if(mode==="signed")doc.catalog.set(Name.of("Marker"),ctx.obj({Type:"Sig",ByteRange:[0,10,19,3],Contents:note("illustration")}));
      if(mode==="words")p.drawText("The rule was revoked.",{x:45,y:744});
    }else if(!i){
      if(many){
        for(let j=0;j<many;j++){
          const x=30+25*(j%19),y=30+24*Math.floor(j/19);
          add(p,"Text","第 "+j+" 条笔记",[x,y,x+18,y+18],{Name:"Comment",F:28});
        }
      }else{
        const n=add(p,"Text","检查风向",flags,{Name:"Comment",F:mode==="hidden"?2:28});
        const reply=add(p,"Text","已核对",[20,536,40,556],{IRT:n,RT:"R",Name:"Note",F:28});
        add(p,"Text","明天复查",[20,498,40,518],{IRT:reply,RT:"R",Name:"Note"});
        const anchor=add(p,"Caret","加入采样时刻",[112,673,122,684],{Sy:mode==="para"?"P":mode==="unknown"?"Unspecified":"None"});
        const root=add(p,"Caret","把周期改为日期",[124,616,136,626],{IT:"Replace",RD:[.1,.2,.1,.3]});
        const group={IRT:root,RT:"Group",IT:"Replace",QuadPoints:[75,640,124,640,75,628,124,628]};
        add(p,mode==="badgroup"?"Underline":"StrikeOut","修订范围",[74,627,126,642],group);
        add(p,"Text","同意调整",[510,600,532,622],{Name:"Key",IRT:root,RT:"R"});
      }
    }
  }
  const data=Buffer.from(await doc.save({useObjectStreams:false}));
  return data.toString("base64");
}
const old=await make(true),dest=await make(false);
fs.writeFileSync(file("old"),Buffer.from(old,"base64"));
fs.writeFileSync(file("new"),Buffer.from(dest,"base64"));
await run(async page=>{
  const check=async(a,b)=>page.evaluate(input=>testing.align(input),[a,b,true,false]);
  const sample=await check(old,dest);
  const reasons=sample.out.map(v=>[v.reason,v.status,v.count]);
  console.log(reasons);
  assert.equal(sample.out.length,3);
  assert.deepEqual(reasons.map(r=>r[0]).sort(),["caret_sheet","edit_sheet","note_sheet"]);
  assert.ok(sample.pdf);
  const para=await check(await make(true,"para"),dest);
  assert.ok(para.pdf&&para.out.some(x=>x.reason==="caret_sheet"));
  const withParagraph=await Doc.load(Buffer.from(para.pdf,"base64"));
  const pg=withParagraph.getPage(1);
  assert.equal(pg.node.Annots().asArray().map(r=>withParagraph.context.lookup(r))
    .filter(d=>d.get(Name.of("Sy"))?.toString()==="/P"&&d.has(Name.of("AP"))).length,1);
  const unknown=await check(await make(true,"unknown"),dest);
  assert.ok(!unknown.out.some(x=>x.reason==="caret_sheet"));
  fs.writeFileSync(file("result"),Buffer.from(sample.pdf,"base64"));
  for(const mode of ["dupe","olddupe","words","graphic","rotate","trim","sparse","signed"]){
    const a=["olddupe","sparse"].includes(mode)?await make(true,mode):old;
    const res=await check(a,await make(false,mode));
    assert.ok(!res.pdf&&!res.xfdf,mode);
    assert.equal(res.out.filter(x=>x.status==="same").length,0,mode);
  }
  const clash=await check(old,await make(false,"oldnote"));
  assert.equal(clash.out.find(x=>x.type==="Text").status,"missing");
  const hidden=await check(await make(true,"hidden"),dest);
  assert.ok(!hidden.out.some(x=>x.reason==="note_sheet"));
  const bad=await check(await make(true,"badgroup"),dest);
  assert.equal(bad.out.filter(x=>x.reason==="edit_link"&&x.status==="unsupported").length,2);
  const bulk=await check(await make(true,"bulk",350),dest);
  assert.equal(bulk.out.filter(x=>x.reason==="note_sheet").length,350);
  fs.writeFileSync(file("bulk"),Buffer.from(bulk.pdf,"base64"));
  console.log("verified geometry, ambiguity, signature, changed surfaces, invalid groups and 350 independent pins");
});
for(const width of [1280,390]){
  await run(async page=>{
    const q=s=>page.locator("#"+s);
    await q("fileA").setInputFiles(file("old"));await q("fileB").setInputFiles(file("new"));
    await q("autoSafe").check();await q("start").click();await q("work").waitFor();
    await page.waitForFunction(()=>document.getElementById("autoCount")?.innerText.includes("3"));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const choose=page.locator("[data-row]").filter({hasText:"替换"}).first();
    if(await choose.isVisible())await choose.click();
    await page.waitForFunction(()=>document.getElementById("canvasnew")?.dataset.ready==="yes");
    await page.screenshot({path:path.join(dir,"ui-"+width+".png")});
    await q("cropnew").click();await q("fullCanvas").waitFor();
    await page.waitForFunction(()=>document.getElementById("fullCanvas")?.dataset.ready==="yes");
    await q("modalX").click();
    await q("exportBtn").click();
    const [progress]=await Promise.all([page.waitForEvent("download"),q("save").click()]);
    const saved=path.join(dir,"session-"+width+".json");
    await progress.saveAs(saved);
    await page.reload();
    await q("fileA").setInputFiles(file("old"));await q("fileB").setInputFiles(file("new"));
    await q("start").click();await q("work").waitFor();
    await q("exportBtn").click();await q("sessionFile").setInputFiles(saved);await q("restoreOK").click();
    await page.waitForFunction(()=>document.getElementById("autoCount")?.innerText.includes("3"));
    await q("exportBtn").click();
    await q("savePDF").waitFor();
    assert.equal(await q("saveXFDF").count(),0);
    assert.match(await q("modalContent").innerText(),/1 条关联删除线/);
    const [result]=await Promise.all([page.waitForEvent("download"),q("savePDF").click()]);
    await result.saveAs(file("ui-"+width));
    assert.match(await q("modalContent").innerText(),/7 个标记/);
    console.log("UI offline and exported",width);
  },{qa:false,width,height:width<600?844:960})
}
