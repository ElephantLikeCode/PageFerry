import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument:PDF,PDFName:N,PDFHexString:H,degrees}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
fs.mkdirSync("qa/notes",{recursive:true});
async function notes(){
 const doc=await PDF.create();
 const p=doc.addPage([448,610]);const ctx=doc.context;
 p.setCropBox(8,31,421,530);
 p.drawText("Add a note in the margin.",{x:44,y:320});
 const annotation=(type,contents,extra,rect=[48,410,68,430])=>{
   const ref=ctx.register(ctx.obj({Type:"Annot",Subtype:type,Contents:H.fromText(contents),T:H.fromText("小舟"),Rect:rect,P:p.ref,F:4,...extra}));
   p.node.addAnnot(ref);
   return ref
 };
 const note=annotation("Text","明天带泳镜。",{});
 const parent=annotation("Text","已经打包。",{IRT:note,RT:"R"});
 annotation("Text","谢谢！",{IRT:parent,RT:"R"});
 annotation("Square","保留在清单。",{},[100,210,300,250]);
 fs.writeFileSync("qa/notes/old.pdf",await doc.save());
 const target=await PDF.create();
 const page=target.addPage([570,680]);
 page.setRotation(degrees(90));page.setCropBox(24,30,490,610);
 page.drawRectangle({x:50,y:120,width:390,height:225,borderWidth:2});
 fs.writeFileSync("qa/notes/scan.pdf",await target.save());
 const stamp=target.context.register(target.context.obj({Type:"Sig",ByteRange:[0,12,34,56],Contents:H.fromText("test fixture only")}));
 target.catalog.set(N.of("SampleField"),stamp);
 fs.writeFileSync("qa/notes/signed-like.pdf",await target.save());
}
await notes();
await run(async page=>{
 const q=id=>page.locator("#"+id),tap=id=>q(id).click();
 const files=async b=>{
  await q("fileA").setInputFiles(path.resolve("qa/notes/old.pdf"));
  await q("fileB").setInputFiles(path.resolve("qa/notes/"+b));
  await tap("start");await q("work").waitFor();
 };
 const download=async (button,name)=>{
   const d=page.waitForEvent("download",{timeout:12000});await tap(button);
   await (await d).saveAs(path.resolve("qa/notes/"+name));
 };
 const apply=async()=>{
   assert.equal((await q("total").textContent()),"2");
   await page.locator("[data-row]").filter({hasText:"明天"}).click();
   await tap("findEmpty");
   await page.waitForFunction(()=>!!document.querySelector("#manualCanvas")?.onclick);
   const c=q("manualCanvas");
   const b=await c.boundingBox();
   await c.click({position:{x:b.width*.41,y:b.height*.34}});
   await tap("usePick");await tap("keep");
   assert.ok(await page.locator("#keep").count()===0);
   await tap("exportBtn");
 };
 await files("scan.pdf");await apply();
 await download("save","resume.json");await tap("restart");
 await files("scan.pdf");await tap("exportBtn");
 await q("sessionFile").setInputFiles(path.resolve("qa/notes/resume.json"));await tap("restoreOK");
 await tap("exportBtn");await download("savePDF","done.pdf");await q("again").waitFor();
 await tap("modalX");await tap("restart");await page.locator("#modalActions .danger").click();
 const doc=await PDF.load(fs.readFileSync("qa/notes/done.pdf"));
 const arr=doc.getPages()[0].node.Annots().asArray();
 const objs=arr.map(ref=>doc.context.lookup(ref));
 assert.equal(arr.length,3);
 assert.equal(objs[0].get(N.of("Contents")).decodeText(),"明天带泳镜。");
 assert.equal(objs[1].get(N.of("IRT")).toString(),arr[0].toString());
 assert.equal(objs[2].get(N.of("IRT")).toString(),arr[1].toString());
 const rect=objs[0].get(N.of("Rect")).asArray().map(f=>f.asNumber());
 assert.ok(Math.abs((rect[0]+rect[2])/2-(24+.34*490))<3,rect.join("/"));
 assert.ok(Math.abs((rect[1]+rect[3])/2-(30+.41*610))<3,rect.join("/"));
 await files("signed-like.pdf");await apply();
 assert.equal(await q("savePDF").count(),0);
 assert.match(await q("alerts").textContent(),/数字签名/);
 await page.waitForFunction(()=>document.querySelector("#modalContent")?.textContent.includes("数字签名"));
 assert.equal(await q("trackN").textContent(),"1");
 await download("saveXFDF","notes.xfdf");
 const xml=fs.readFileSync("qa/notes/notes.xfdf","utf8");
 assert.equal((xml.match(/<text /g)||[]).length,3);
 assert.equal((xml.match(/ inreplyto=/g)||[]).length,2);
 assert.ok(xml.includes("明天带泳镜。")&&xml.includes("谢谢！"));
 assert.equal(await page.locator("#proof").count(),0);
 console.log("Sticky point, nested replies, blank target, rotation, progress restore, unsupported shape and signature guard OK.");
},{qa:false,width:1120,height:853});
