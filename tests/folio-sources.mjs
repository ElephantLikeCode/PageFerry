/* The PDF bytes are produced offline; this test never calls a matcher API. */
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath}from "node:url";
import path from "node:path";
import {chromium}from "playwright";
import {PDFDocument,PDFName}from "pdf-lib";
import {comments,citedMaterial}from "../tools/bibliography-sample.mjs";

const root=new URL("../",import.meta.url);
const dir=fileURLToPath(new URL("qa/reviewer-lists/",root));
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];let opened=0,copies=0;
const name=(variant,kind)=>path.join(dir,variant+"-"+kind+".pdf");
async function example(key){
 const files=[name(key,"old"),name(key,"new")];
 for(let i=0;i<2;i++){
  const data=await citedMaterial({source:!i,reply:key[i]==="Q"});
  fs.writeFileSync(files[i],data);
 }
 return files;
}
async function ui(page,key,expected){
 const count=await page.locator("#trackN").textContent();
 assert.equal(+count,expected,key);
 const tooWide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
   "#modalContent,#modalActions,.letterSheet,.letterPage,.letterContext,.letterLine,.deskPage,.letterDialog"
 )].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+3).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth]));
 assert.deepEqual(tooWide,[],key);
 assert.deepEqual(errors,[]);
}
async function save(page,file,want){
 const $=key=>page.locator("#"+key);
 await $("exportBtn").click();const job=page.waitForEvent("download");await $("savePDF").click();
 await(await job).saveAs(file);await $("again").waitFor();
 await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
 const pdf=await PDFDocument.load(fs.readFileSync(file)),notes=[];
 assert.equal(pdf.getPageCount(),2);
 for(const [idx,p]of pdf.getPages().entries())for(const ref of p.node.Annots()?.asArray()||[]){
  const a=pdf.context.lookup(ref);
  if(String(a.get(PDFName.of("Subtype")))==="/Popup")continue;
  assert.equal(String(a.get(PDFName.of("Subtype"))),"/Highlight");
  assert.equal(a.get(PDFName.of("QuadPoints")).asArray().length,8);
  notes.push([idx+1,a.get(PDFName.of("Contents")).decodeText()]);
 }
 assert.deepEqual(notes,comments.slice(0,want).map((s,i)=>[i+1,s]));
 copies++;
}
async function trial(key,files,build,width){
 const current=build==="Source",hold=current&&key[0]!==key[1],n=hold?1:2;
 const page=await browser.newPage({viewport:{width,height:width>900?876:808},offline:true,locale:"zh-CN"});
 const $=id=>page.locator("#"+id);
 const stem=[key,width,build].join("-");
 const snap=async which=>{await page.screenshot({path:path.join(dir,stem+"-"+which+".png")})};
 page.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("network")});
 page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(18000);
 try{
  await page.goto(new URL("dist/PageFerry-"+build+"-Preview.html",root).href);
  await $("fileA").setInputFiles(files[0]);await $("fileB").setInputFiles(files[1]);
  await $("autoSafe").check();await $("start").click();await $("work").waitFor();
  assert.equal(+await $("total").textContent(),2);
  await ui(page,stem,n);
  await save(page,name(stem,"auto"),n);
  if(hold){
   await snap("note");
   await $("focus").getByRole("button",{name:"对照标题原页"}).click();
   await page.waitForFunction(()=>document.querySelectorAll(".letterPage canvas").length===2);
   await ui(page,stem,1);
   const body=await $("modal").innerText();
   assert(body.includes("Reviewer #2")&&body.includes("Author response:"),body);
   await snap("heads");
   await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
   await page.getByRole("button",{name:"确认这条",exact:true}).click();
   await ui(page,stem,2);
   await save(page,name(stem,"manual"),2);
   await $("undo").click();await ui(page,stem,1);
  }
  opened++;console.log(stem,opened,copies);
 }catch(e){await snap("check");throw e}
 finally{await page.close()}
}
try{
 for(const key of ["RQ","QR","RR","QQ"]){
  const inputs=await example(key);
  for(const width of [1360,375,768,320]){
   if(key[0]===key[1]&&[768,320].includes(width))continue;
   await trial(key,inputs,"Source",width);
   if(width===1360||width===375)await trial(key,inputs,"Abstract",width);
  }
 }
 assert.equal(opened,20);assert.equal(copies,28);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
