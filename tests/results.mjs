import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import path from "node:path";
import fs from "node:fs";
const demo=process.argv.includes("--preview");
const dir="qa/results";
const source=demo?dir+"/demo.html":"dist/PageFerry-results.html";
fs.mkdirSync(dir,{recursive:true});
const url=pathToFileURL(path.resolve(source)).href;
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1360,height:980}});
 const page=await ctx.newPage();
 page.setDefaultTimeout(110000);
 const errors=[];
 ctx.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
 page.on("pageerror",e=>{console.log(e.message,String(e.stack).slice(0,400));errors.push(e.message)});
 await page.goto(url);
 if(errors.length)throw Error(errors[0]);
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
 assert.equal(await page.locator(".sheet").count(),149);
 if(!demo){
  const sums=await page.locator("#summary table").nth(1).locator("tbody tr").evaluateAll(rows=>rows.map(tr=>[...tr.cells].slice(1).map(el=>Number(el.textContent.replaceAll(",","")))));
  assert.deepEqual(sums,[[543,297,55,100,10,3,0,0],[1429,101,38,3,22,4,6,0],[529,12,157,243,3,6,31,0],[20,0,5,0,0,8,4,3]]);
 }
 const ids=await page.locator("[id]").evaluateAll(xs=>xs.map(x=>x.id));
 assert.deepEqual(ids.filter((id,i)=>ids.indexOf(id)!==i),[],"document fragment ids must be unique");
 const groups=page.locator("#group"),options=await groups.locator("option").evaluateAll(l=>l.map(x=>x.value)),def=await groups.inputValue();
 if(!demo){assert.equal(def,"horizon");assert.equal(options.length,31)}
 assert.equal(await page.locator("img").count(),3);
 const check=async slot=>{
   let stat=await page.evaluate(slot=>{
     const bad=[...document.querySelectorAll(slot)].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3);
     return [document.documentElement.scrollWidth-innerWidth,bad.map(e=>[e.id||e.tagName,e.scrollWidth-e.clientWidth,e.textContent.slice(0,20)]).slice(0,8),document.body.innerText.match(/\b(?:undefined|NaN|Infinity)\b|@[A-Z]+@/g)]
   },slot);
   if(stat[0]>1||stat[1].length||stat[2]){console.log('overflow',page.viewportSize().width,stat);errors.push("overflow")}
 };
 const shake=async ()=>{
  await page.locator("#expand").click();
  for(const id of options){
    await groups.selectOption(id);
    for(const v of ["near","tight"]){
       await page.locator('input[value="'+v+'"]').check();
       await check("#slot, #slot th,#slot td,#outcome,#aboutSet,select");
       const mismatches=await page.evaluate(({id,v,demo})=>{
         const rows=[...document.querySelectorAll("#slot tbody tr:not(.modeRow)")],cols=activeRows(id);
         const errors=[];
         if(rows.length!==cols.length)errors.push("rows");
         rows.forEach((row,i)=>{
           const nums=[...row.querySelectorAll("td:not(.barCell)")].slice(0,5).map(el=>Number(el.innerText.replaceAll(",","")));
           const z=cols[i][2];
           if(nums.reduce((a,b)=>a+b,0)!==z.n||nums[0]!==z[v==="near"?"near":"exact"])errors.push([id,i,nums])
         });
         return errors
       },{id,v,demo});
       assert.deepEqual(mismatches,[]);
    }
  }
  await groups.selectOption(def);await page.locator("#expand").click();
 };
 if(await page.locator("#howMany").count()){
    const seq=await page.evaluate(()=>{
      const x=document.getElementById("howMany");
      const row=k=>{x.value=k;x.dispatchEvent(new Event('input'));return document.getElementById("decisions").innerText};
      const stats=[row(0),row(100),row(788)];row(100);return stats;
    });
    assert(seq[0].includes("514")&&seq[1].includes("614")&&seq[2].includes("788"));
    assert(await page.evaluate(()=>[...document.querySelectorAll('a[href^="#"]')].every(a=>document.getElementById(a.hash.slice(1)))));
 }
 await shake();
 const download=page.waitForEvent("download");await page.locator("#saveGrid").click();
 const f=await download;assert.equal(f.suggestedFilename(),"PageFerry-"+def+".csv");
 await f.saveAs(path.resolve(dir,"grid.csv"));
 const lines=fs.readFileSync(dir+"/grid.csv","utf8").trim().split(/\r?\n/);
 assert.equal(lines.length,await page.evaluate(g=>activeRows(g).length+1,def));
 assert.ok(lines.every(t=>t.split('","').length===16));
 assert(!/\b(?:undefined|NaN|Infinity)\b/.test(lines.join("\n")));
 await page.locator('a[href="#compare"][data-group="short"]').first().click();
 assert.equal(await groups.inputValue(),"short");
 await groups.selectOption(def);
 if(!demo)for(const g of ["reviews","fresh","hanbook","references","shelf","omission","lectures"]){
   await groups.selectOption(g);
   const send=page.waitForEvent("download");await page.locator("#saveGrid").click();
   const file=await send;
   await file.saveAs(path.resolve(dir,g+".csv"));
   const raw=fs.readFileSync(dir+"/"+g+".csv","utf8").trim().split(/\r?\n/).slice(1).map(s=>s.slice(1,-1).split('","'));
   const values=await page.evaluate(key=>activeRows(key).map(([gr,k,z])=>[z.unknown,z.unverified]),g);
   assert.deepEqual(raw.map(x=>x.slice(-2).map(Number)),values);
 }
 await groups.selectOption(def);
 for(const [width,height]of [[1360,980],[972,900],[790,875],[768,920],[412,900],[375,824],[320,650]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>scrollTo({top:0,behavior:"instant"}));
    await check(".sheet,.paperBody,table,th,td,.folio,.end,figure,.rail,.trace,.choices,.lede,h1,h2");
    if([1360,375].includes(width)){
      await page.screenshot({path:dir+"/"+width+"-lead.png"});
      const clean=await page.addStyleTag({content:".menu{position:static!important}html,body{scroll-behavior:auto!important}"});
      for(const name of ["earlier-summary","type-grid","read-fresh","print-delta","read-check","proof-again","issue-first","issue-new","issue-pair","issue-scope","carry-read","carry-fresh","issue-key","issue-read","issue-test","edition-time","equal-work","guide-sight","print-notes","print-repeat","print-other","plates-pair","plates-clean","plates-hard","plates-worker","desk-worker","desk-origin","human-set","human-explicit","human-dated","human-extra","human-visual","gamma-recover","plates-simple","guard-new","guard-repeat","compare","break","shapes","controls","matrix","gcc","readers","audit","typed","typerisk","authentic"]){
        // Capture exactly one chapter at a time, without moving through every
        // intervening page of the report to stabilize a locator.
        const clip=await page.locator("#"+name).evaluate(e=>{
          const r=e.getBoundingClientRect();
          return {x:Math.max(0,Math.floor(r.left+scrollX)),y:Math.max(0,Math.floor(r.top+scrollY)),
                  width:Math.ceil(r.width),height:Math.ceil(r.height)};
        });
        assert(clip.width>250&&clip.height>120&&clip.height<14000);
        await page.screenshot({clip,fullPage:true,path:dir+"/"+width+"-"+name+".png"});
      }
      await clean.evaluate(e=>e.remove());
    }
    if(width<766){
      const jump=page.locator("#jump");
      assert(await jump.isVisible());
      for(const id of ["earlier-summary","type-grid","read-fresh","print-delta","read-check","proof-again","issue-first","issue-new","issue-pair","issue-scope","carry-read","carry-fresh","issue-key","issue-read","issue-test","edition-time","equal-work","print-notes","print-repeat","print-other","plates-pair","plates-clean","plates-hard","plates-worker","desk-worker","desk-origin","human-set","human-explicit","human-dated","human-extra","human-visual","gamma-recover","plates-simple","guard-new","guard-repeat","guide-sight","proceedings","proceedings-edge","proceedings-width","proceedings-unknown","form-inset","form-read","letters-scale","physical-inspect","language-guide","language-marks","language-rest","proceedings-sample","proceedings-extra","proceedings-retry","manual-wait","spelling","other-products","writer-null","check-both","replay-roles","paper-hold","paper-forms","paper-lock","reader-flux","trial-new","trial-roles","lib-cover","lib-check","lib-again","lib-kinds","word-change","manuals","manual-notes","manual-width","manual-risk","round60","authentic","typed","readers","gcc","compare","break","rasters","assist","summary","freeText","field","aliases","scripts"]){
        await jump.selectOption(id);
        const a=await page.evaluate(id=>[document.activeElement.id,document.getElementById(id).getBoundingClientRect().top,document.querySelector(".menu").getBoundingClientRect().bottom],id);
        assert(a[0]===id&&a[1]>=a[2]-1&&a[1]<155,"mobile chapter "+JSON.stringify(a));
      }
    }
    if(width===375)await shake();
 }
 await page.setViewportSize({width:794,height:1122});
 await page.emulateMedia({media:"print"});
 const heights=await page.evaluate(()=>{
   document.getElementById("watermark")?.remove();
   for(const a of document.querySelectorAll('a[href^="#"]'))a.removeAttribute("href");
   const stats=[];
   for(const el of document.querySelectorAll(".sheet")){
      const rect=q=>el.querySelector(q).getBoundingClientRect();
      stats.push([el.id,Math.floor(rect(".end").top-rect(".paperBody").bottom),Math.ceil(el.getBoundingClientRect().height)]);
   }
   return stats;
 });
 console.log("print clearance & height",JSON.stringify(heights));
 await page.pdf({path:dir+"/paper.pdf",format:"A4",printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,tagged:true,outline:true});
 if(!demo)assert(heights.every(q=>q[1]>=12&&q[2]<=1123));
 assert.deepEqual(errors,[]);
 console.log("report checks complete",options.length,"groups, seven widths, both metrics, no network");
}finally{await browser.close()}
