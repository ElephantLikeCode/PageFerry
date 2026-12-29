// Drive the public file protocol, without browser hooks in the test application.
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {PDFDocument,PDFName} from "pdf-lib";
const pages=process.argv.includes("--pages");
const annual=process.argv.includes("--annual");
const proof=pages||annual||process.argv.includes("--proof");
const verify=proof||process.argv.includes("--guard");
const home=path.resolve(pages?"qa/try-pages":annual?"qa/try-annual":proof?"qa/try-proof":verify?"qa/try-guard":"qa/trybook"),at=name=>path.join(home,name);
const item=pages?"PageFerry-Test.html":annual?"PageFerry-Lab.html":proof?"PageFerry-Practice.html":verify?"PageFerry-Verify.html":"PageFerry-Check.html";
if(verify){
 fs.mkdirSync(home,{recursive:true});
 for(const x of ["bare","cover","bundle","boxes","rotated"])
   fs.copyFileSync(path.resolve("qa/trybook",x+".pdf"),at(x+".pdf"));
}
const file=process.argv.includes("--preview")?path.resolve("qa/trybook",item):path.resolve("dist",item);
const feed=process.argv.includes("--external");
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const problems=[];
try{
 const c=await browser.newContext({locale:"zh-CN",viewport:{width:1370,height:900},offline:true});
 c.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())});
 const p=await c.newPage();
 p.setDefaultTimeout(verify?210000:80000);
 p.on("pageerror",e=>{problems.push(e.stack?.slice(0,400));console.error(problems.at(-1))});
 p.on("console",m=>{if(["error","warning"].includes(m.type()))console.log(m.text().slice(0,125))});
 await p.goto(pathToFileURL(file).href);
 assert.equal(await p.evaluate(()=>typeof window.testing),"undefined");
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 const by=id=>p.locator("#"+id);
 const out=async(accept=null)=>{
   await p.waitForFunction(()=>document.querySelector('#working').hidden);
   const text=await by("warning").innerText();
   if(accept)assert.match(text,accept);else assert.equal(text,"");
   assert.deepEqual(problems,[]);
 };
 const act=async(id,accept=null)=>{await by(id).click();await out(accept)};
 const upload=async(id,file,accept=null)=>{await by(id).setInputFiles(file);await out(accept)};
 const choose=key=>p.locator("#cases button[data-key="+key+"]").click();
 const score=()=>p.locator("#scores tbody tr").evaluateAll(rows=>rows.map(tr=>Array.from(tr.cells,td=>td.textContent)));
 const row=async(index,...values)=>assert.deepEqual((await score()).at(index).slice(1),values.map(String));
 const extract=async(id,name)=>{
   const [d]=await Promise.all([p.waitForEvent("download"),by(id).click()]);
   await d.saveAs(at(name||d.suggestedFilename()));
   return d.suggestedFilename();
 };
 const screen=async (key,widths=[320,360,390,600,768,1024,1370])=>{
   for(const width of widths){
     await p.setViewportSize({width,height:width<500?820:900});
     await p.evaluate(()=>document.fonts.ready);
     const bad=await p.evaluate(()=>{
        const w=document.documentElement.clientWidth;
        const bad=[...document.querySelectorAll("button,h1,h2,td,th,select,canvas,p,header,footer,nav")].filter(e=>{
          const r=e.getBoundingClientRect();
          return r.width>0&&(r.left<-.5||r.right>w+.5||(!e.matches("canvas,select")&&e.scrollWidth>e.clientWidth+2));
        }).map(e=>[e.id||e.nodeName,e.offsetWidth,e.scrollWidth,e.textContent.slice(0,13)]);
        if(document.documentElement.scrollWidth>w)bad.push(["body",w,document.documentElement.scrollWidth]);
        return bad;
     });
     if([320,390,1370].includes(width))await p.screenshot({path:at(key+"-"+width+".png"),fullPage:true});
     assert.deepEqual(bad,[],key+" "+width+" "+JSON.stringify(bad).slice(0,300));
   }
 };
 if(!feed){
   await screen("entrance");
   await upload("source",at("bare.pdf"),/没有读到/);
   await upload("source",at("cover.pdf"),/遮盖/);
   await upload("source",{name:"zero.pdf",mimeType:"application/pdf",buffer:Buffer.alloc(0)},/250/);
   await upload("source",{name:"bad.pdf",mimeType:"application/pdf",buffer:Buffer.from("not the format")},/文件头/);
 }
 await act("example");
 if(feed){
   await act("begin");
   for(const f of process.argv.slice(process.argv.indexOf("--external")+1)){
      await upload("foreign",f);
      console.log("External result",path.basename(f),(await score()).at(-1));
   }
   await extract("csv","external.csv");
 }else{
   await screen("plan");
   await act("replay");
   await p.waitForFunction(()=>!document.querySelector("#right").hidden);
   assert.equal(await p.locator("#runs tbody tr").count(),verify?12:10);
   await row(1,6,0,0,0,0,0);
   await extract("saveRuns");
   if(verify){
     await choose("inset");
     await row(1,0,6,0,0,0,0);
     console.log("inset",JSON.stringify(await score()));
     await extract("saveA","shrink-old.pdf");await extract("saveB","shrink-new.pdf");await extract("plain","shrink-control.pdf");
     if(await by("next").isEnabled()){
        await extract("next","shrink-output.pdf");
        await upload("foreign",at("shrink-output.pdf"));
        const t=await score();assert.deepEqual(t.at(-1).slice(1),t[0].slice(1));
     }
     await upload("foreign",at("shrink-control.pdf"));await row(-1,0,6,0,0,0,0);
   }
   await choose("mixed");
   await row(0,0,0,0,0,0,0);await row(1,0,0,0,6,0,0);
   await choose("order");await row(0,6,0,0,0,0,0);
   await p.locator("#runs tbody tr").nth(2).locator("button").click();
   await row(0,6,0,0,0,0,0);await row(1,0,6,0,0,0,0);
   for(const [id,part]of Object.entries({saveA:"old",saveB:"new",next:"pf",plain:"control"}))
      await extract(id,"demo-"+part+".pdf");
   await upload("foreign",at("demo-old.pdf"),/页数/);
   await upload("foreign",at("bare.pdf"),/底图/);
   assert.equal((await score()).length,2);
   await upload("foreign",at("demo-pf.pdf"));await row(-1,6,0,0,0,0,0);
   await upload("foreign",at("demo-new.pdf"));await row(-1,0,0,6,0,0,0);
   await extract("csv");
   await upload("foreign",at("demo-control.pdf"));await row(-1,0,6,0,0,0,0);
   await p.waitForFunction(()=>!document.querySelector("#left").hidden);
   await screen("practice");
   await by("which").selectOption("0");await by("filter").selectOption("all");
   await by("forward").click();assert.equal(await by("one").inputValue(),"1");
   await by("prev").click();assert.equal(await by("one").inputValue(),"0");
   // Imported annotations can lose their IDs or be duplicated.
   const mod=async (source,fn)=>{
     const book=await PDFDocument.load(fs.readFileSync(at(source)));
     const ann=book.getPages().map(p=>p.node.lookup(PDFName.of("Annots"))).filter(a=>a?.size());
     await fn(ann);
     return {name:"alternate.pdf",mimeType:"application/pdf",buffer:Buffer.from(await book.save())};
   };
   const strip=arrays=>arrays.forEach(list=>list.asArray().forEach((v,i)=>{
     const a=list.lookup(i);a.delete(PDFName.of("Contents"));a.delete(PDFName.of("NM"));
   }));
   await upload("foreign",await mod("demo-pf.pdf",strip));await row(-1,6,0,0,0,0,0);
   await upload("foreign",await mod("demo-control.pdf",strip));await row(-1,0,0,0,0,6,6);
   await upload("foreign",await mod("demo-pf.pdf",lists=>lists[0].push(lists[0].get(0))));
   await row(-1,5,1,0,0,0,0);
   await act("again");
   assert.equal(await by("name").textContent(),"");
   await act("penexample");await act("replay");
   if(verify){
     await choose("inset");await row(1,0,12,0,0,0,0);
     console.log("inset ink",JSON.stringify(await score()));
     await extract("saveA","pen-old.pdf");await extract("saveB","pen-new.pdf");
     if(await by("next").isEnabled())await extract("next","pen-write.pdf");
   }
   await choose("mixed");await row(0,4,0,0,0,0,0);await row(1,0,4,0,8,0,0);
   await choose("order");await row(0,12,0,0,0,0,0);await row(1,4,8,0,0,0,0);
   await choose("insert");
   await extract("saveA","ink-old.pdf");await extract("saveB","ink-new.pdf");await extract("next","ink-pf.pdf");
   await act("again");
   await upload("source",at("bundle.pdf"));await act("begin");
   console.log("bundle",JSON.stringify(await score()));
   await row(1,0,19,0,0,0,0);
   await extract("saveA","bundle-old.pdf");await extract("saveB","bundle-new.pdf");await extract("plain","bundle-control.pdf");
   await choose("same");await act("begin");await row(1,19,0,0,0,0,0);
   await act("again");
   await upload("source",at("boxes.pdf"));await choose("insert");await act("begin");
   console.log("typed",JSON.stringify(await score()));
   await row(0,24,0,0,0,0,0);await row(1,0,24,0,0,0,0);
   await extract("saveA","boxes-old.pdf");await extract("next","boxes-result.pdf");
   await choose("mixed");await act("begin");
   await row(0,8,0,0,0,0,0);await row(1,0,8,0,16,0,0);
   await act("again");
   await upload("source",at("rotated.pdf"));await choose("raster");await act("begin",/无旋转/);
   assert.match(await by("runs").innerText(),/未完成/);await act("again");
   const large=fs.readFileSync("examples/inbox-old.pdf");
   await upload("source",{name:"一本非常非常长的资料名称".repeat(6)+"<b>12</b>.pdf",mimeType:"application/pdf",buffer:large});
   assert.equal(await p.locator("#name b").count(),0);
   await screen("long",[320,390,768,1370]);
   await by("replay").click();
   await by("cancel").click();
   await out(/已停止/);
   await choose("insert");await act("begin");
   console.log("360-mark example",JSON.stringify(await score()));
   await row(1,0,360,0,0,0,0);
   assert.equal(await by("next").isEnabled(),true);
   await extract("saveA","large-old.pdf");await extract("saveB","large-new.pdf");await extract("next","large-pf.pdf");
   await act("again");
 }
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 assert.deepEqual(problems,[]);
 console.log("Offline practice UI · OK");
}finally{await browser.close()}
