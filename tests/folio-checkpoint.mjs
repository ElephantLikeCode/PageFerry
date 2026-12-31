// Use only public reader controls, a generated document, and the exported PDF.
import {chromium} from "playwright";
import {gallery,notes} from "../tools/folio-gallery.mjs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import fs from "node:fs";
const url=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry-Check.html")).href;
const label=process.argv[3]||"maps";
assert(/^[a-zA-Z0-9-]{1,55}$/.test(label));
const q=path.resolve("qa",label);
fs.mkdirSync("qa",{recursive:true});fs.mkdirSync(q);
const pair=[await gallery(false),await gallery(true)];
for(const [i,n]of ["old","new"].entries())fs.writeFileSync(path.join(q,n+".pdf"),pair[i],{flag:"wx"});
const app=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const frames=[],errors=[],variants=[];
async function check(width,area){
 const mobile=width<650;
 const p=await app.newPage({offline:true,locale:"zh-CN",viewport:{width,height:mobile?736:898},
   hasTouch:mobile,isMobile:mobile,colorScheme:area==="night"?"dark":"light"});
 p.setDefaultTimeout(28000);
 p.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("Remote request")});
 p.on("pageerror",e=>errors.push(e.message));
 const $=id=>p.locator("#"+id);
 // Deliberate taps. The reader ignores the second tap of a double click.
 const hit=async id=>{
   if(mobile){await p.waitForTimeout(575);await $(id).tap()}else await $(id).click()
 };
 const count=async n=>assert.equal(+await $("trackN").textContent(),n);
 const exit=async()=>{await p.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"})};
 async function frame(view){
   await p.evaluate(()=>document.fonts.ready);
   const problems=await p.evaluate(()=>{
     const nodes=[document.documentElement,...document.querySelectorAll("#modal,#modalContent,#modalActions,.proofText,.proofDelta,.proofReceipt li,.proofSpread,#slipLaunch,.splitProofs,#modalActions button")];
     return nodes.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]);
   });
   assert.deepEqual(problems,[],view+" "+width+" "+JSON.stringify(problems));
   frames.push([width,area,view]);
   if([375,1360,320].includes(width))await p.screenshot({path:path.join(q,width+"-"+view+".png")});
 }
 async function save(name,n){
   await count(n);
   const pending=p.waitForEvent("download");
   await hit("exportBtn");await hit("savePDF");await(await pending).saveAs(path.join(q,width+"-"+name+".pdf"));
   await $("again").waitFor();await exit();await hit("undo");await count(0);
 }
 async function current(i){
   await $("modalHeading").waitFor();await p.locator(".proofDelta").waitFor();
   assert.equal(+await p.locator(".proofDelta").getAttribute("data-delta"),i);
   assert.equal(await p.locator(".proofMemo bdi").innerText(),notes[i]);
   await count(0);
 }
 try{
   if(area==="menu"){
    await p.goto(url);await hit("moreSamples");
    const item=p.locator("#otherSamples button").filter({hasText:"地图抽屉"});
    assert.equal(await item.count(),1);await item.click();
   }else await p.goto(url+"#maps");
   await current(0);assert.match(await p.locator(".proofLead").innerText(),/新版前文的 not/);
   assert.equal(await p.locator(".proofSpread u mark").count(),0);
   assert.equal(await p.locator(".proofSpread mark").filter({hasText:/^not$/}).count(),1);
   await frame("negation");await hit("proofLater");await current(1);await frame("join");
   await hit("proofChoose");await current(2);await frame("number");
   assert.equal(await $("proofChoose").count(),0);
   await $("proofReview").dispatchEvent("click",{detail:2});
   assert.equal(await $("proofChoose").count(),0);
   await hit("proofReview");await $("proofBackToText").waitFor();await frame("compare");
   assert.match(await p.locator(".proofFull article").first().innerText(),/18 paper/);
   assert.match(await p.locator(".proofFull article").last().innerText(),/81 paper/);
   await hit("proofBackToText");await current(2);await hit("proofReview");await hit("proofLater");
   await frame("receipt");assert.match(await $("proofApply").innerText(),/确认这 1 条/);
   await hit("proofApply");await save("only-second",1);
   await hit("overview");await $("openProofSheets").waitFor();
   assert.equal(await $("openProofSheets").getAttribute("data-counts"),"1,1,1");
   await frame("groups");await hit("proofKind2");await current(2);await hit("proofReview");await exit();await count(0);
   await hit("overview");await hit("proofKind2");await current(2);await hit("proofReview");await hit("proofChoose");
   assert.equal(await p.locator(".proofReceipt em").innerText(),"已复核差异");
   await frame("manual");await hit("proofBack");await current(2);
   assert.equal(await $("proofChoose").count(),0);
   await hit("proofReview");await hit("proofChoose");await hit("proofApply");await save("only-third",1);
   await hit("overview");await hit("proofKind0");await current(0);await hit("proofLater");await hit("proofApply");await count(0);
   await hit("overview");await hit("proofKind1");await current(1);await hit("proofChoose");
   await p.evaluate(()=>{location.hash="shore";});await count(0);
   assert.equal(+await $("total").textContent(),3);
   await hit("proofApply");await save("one-group",1);
   assert.deepEqual(errors,[]);console.log(width,area,"3 exports, grouping, changed text, undo, cancel, back");
 }catch(e){await p.screenshot({path:path.join(q,width+"-error.png")});throw e}
 finally{await p.close()}
}
async function altered(name){
 const p=await app.newPage({offline:true,locale:"zh-CN"});p.setDefaultTimeout(32000);
 p.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("Remote request")});
 p.on("pageerror",e=>errors.push(e.message));
 const $=id=>p.locator("#"+id);
 try{
   await p.goto(url);
   await $("fileA").setInputFiles({name:"a.pdf",mimeType:"application/pdf",buffer:pair[0]});
   await p.evaluate(()=>{location.hash="maps"});assert.equal(await $("nameA").textContent(),"a.pdf");
   await $("fileB").setInputFiles({name:"b.pdf",mimeType:"application/pdf",buffer:await gallery(true,name)});
   await $("autoSafe").check();await $("start").click();await $("work").waitFor();
   assert.equal(+await $("trackN").textContent(),0,name);
   await $("overview").click();await $("openProofSheets").click();
   let risk="excluded";
   while(await $("modal").isVisible()){
     if(await $("proofApply").count()){await $("proofApply").click();continue}
     const id=+(await p.locator(".proofLead strong").innerText()).match(/\d+/)[0];
     if(id===3){
       assert.equal(await p.locator(".proofDelta").getAttribute("data-delta"),"2",name);
       assert.equal(await $("proofChoose").count(),0);
       await $("proofReview").click();risk="extra-review";
       assert.equal(await p.locator(".proofFull bdi b").count(),0);
     }
     await $("proofLater").click();
   }
   assert.equal(+await $("trackN").textContent(),0);
   variants.push([name,risk]);console.log(name,risk);
 }finally{await p.close()}
}
try{
 for(const [width,mode] of [[1360,"large"],[375,"touch"],[320,"small"],[768,"menu"],[414,"night"],[1024,"night"]])await check(width,mode);
 for(const name of ["number","denial","noun","zero","unit","reverse","case","word","absent","extra","literal","zeroes"])await altered(name);
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(q,"checks.json"),JSON.stringify({frames,variants,errors}),{flag:"wx"});
}finally{await app.close()}
