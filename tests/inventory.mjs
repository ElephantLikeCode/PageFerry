import {run} from "./browser.mjs";
import path from "node:path";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
const {PDFDocument:PDF,PDFHexString:H}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const demo=await PDF.create();const paper=demo.addPage([320,480]);
for(let i=0;i<34;i++){
 const ctx=demo.context;
 const ref=ctx.register(ctx.obj({Type:"Annot",Subtype:"Text",P:paper.ref,Rect:[15+i*5,60,33+i*5,78],
    Contents:H.fromText("备忘 "+i+" · <svg> ![a](image.jpg)"),T:H.fromText("阅读者"),F:4}));
 paper.node.addAnnot(ref);
}
fs.mkdirSync("qa",{recursive:true});
fs.writeFileSync("qa/scan-blank.pdf",await demo.save());
const empty=await PDF.create();empty.addPage([300,340]);
fs.writeFileSync("qa/scan-no-annots.pdf",await empty.save());
await run(async page=>{
 const id=x=>page.locator("#"+x),tap=x=>id(x).click();
 async function read(filename){
   await id("fileA").setInputFiles(path.resolve(filename));
   await tap("scan");await page.locator("dialog.inventory[open]").waitFor();
 }
 async function saveTo(file){
   const ev=page.waitForEvent("download");await tap("scanSave");
   const d=await ev;await d.saveAs(path.resolve("qa",file));
   return fs.readFileSync("qa/"+file,"utf8");
 }
 await read("examples/before.pdf");
 assert.equal(await page.locator(".scanItem").count(),6);
 assert.match(await id("modalContent").innerText(),/6 条批注/);
 await page.screenshot({path:"qa/inventory.png"});
 await id("scanQuery").fill("现场有时钟");
 assert.equal(await page.locator(".scanItem").count(),1);
 const md=await saveTo("notes-demo.md");
 for(const expected of ["### 6","现场有时钟","旧木箱","阿乔","第 2 页","请在出发前两天提交名单。"])assert.ok(md.includes(expected),expected);
 assert.ok(!md.includes("大卫")&&!md.includes("%PDF"));
 await tap("modalX");
 assert.ok((await id("nameA").textContent()).endsWith("before.pdf"));
 await id("fileB").setInputFiles(path.resolve("examples/after.pdf"));await tap("start");await id("work").waitFor();
 await tap("restart");await id("home").waitFor();
 await tap("removeB");await tap("removeA");
 await page.setViewportSize({width:340,height:830});
 await read("qa/scan-no-annots.pdf");
 assert.match(await id("modalHeading").innerText(),/没有读到/);
 assert.match(await id("modalContent").innerText(),/文字识别/);
 assert.equal(await id("scanSave").count(),0);await tap("modalX");
 await read("qa/scan-blank.pdf");
 assert.equal(await page.locator(".scanItem").count(),25);
 assert.equal(await page.locator(".scanItem svg").count(),0);
 await page.screenshot({path:"qa/inventory-mobile.png"});
 await tap("scanMore");assert.equal(await page.locator(".scanItem").count(),34);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector("#modalContent").scrollWidth<=document.querySelector("#modalContent").clientWidth));
 const safe=await saveTo("notes-escaped.md");
 assert.ok(safe.includes("&lt;svg&gt;")&&!safe.includes("<svg>")&&!safe.includes("![a]"));
 await tap("modalX");await tap("removeA");
 await tap("deskDemo");await id("work").waitFor();
 await page.waitForFunction(()=>document.querySelector(".listItem.active")?.dataset.row==="7");
 await tap("contextInfo");assert.ok(await page.locator(".witness").isVisible());assert.match(await page.locator(".witness").innerText(),/常设窗口/);
 assert.equal(await id("trackN").textContent(),"0");
 console.log("Single-file inventory, search within replies, Markdown export, non-text sources, pagination, literal HTML, mobile and advanced demo verified.");
},{qa:false,width:1200,height:890});
