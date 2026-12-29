import {chromium} from "playwright";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
const dev=process.argv.includes("--preview"),dir="qa/results/";
const url=pathToFileURL(path.resolve((dev?dir:"dist/")+"PageFerry-Workload.html")).href;
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
function expected(code,num,reverse){
 // Independently flag the chosen IDs. Unreviewed automatic proposals stay.
 const ids=[...code].map((c,i)=>({c,i}));
 const pending=x=>"CDFH".includes(x.c);
 ids.sort((a,b)=>Number(pending(b))-Number(pending(a))||(reverse?b.i-a.i:a.i-b.i));
 const w=ids.slice(0,num),u=ids.slice(num);
 const at=(data,s)=>data.filter(x=>s.includes(x.c)).length;
 const hits=new Set([...w.filter(t=>"ABCD".includes(t.c)),...u.filter(t=>t.c==="A")].map(t=>t.i));
 return {hits,bar:[at(u,"A")+at(w,"ABCD"),at(u,"B"),at(u,"CD")],held:ids.filter(pending).length,
  pending:u.filter(pending).length,inspect:at(w,"ABEG"),corrected:at(w,"BD"),seenOK:at(w,"AC"),
  visits:at(w,"EFGH"),other:at(ids,"E"),unverified:at(ids,"G")};
}
try{
 const warnings=[];
 const c=await browser.newContext({locale:"zh-CN",offline:true,viewport:{width:1376,height:920}});
 c.on("request",r=>{if(/^https?:/.test(r.url()))warnings.push(r.url())});
 const p=await c.newPage();p.setDefaultTimeout(35000);p.on("pageerror",e=>warnings.push(e.message));
 await p.goto(url);await p.evaluate(()=>document.fonts.ready);
 const el=x=>p.locator("#"+x);
 const facts=JSON.parse(await el("facts").textContent());
 const check=async(keys,num,reverse)=>{
    const result=await p.evaluate(()=>{
      const count=e=>Number(e.innerText.replaceAll(",",""));
      const details=Array.from(document.querySelectorAll("tbody tr")).map(t=>[t.dataset.stat,[...t.querySelectorAll("td")].map(count)]);
      const bands=[...document.querySelectorAll(".band")].map(t=>[...t.querySelectorAll(".notes b")].map(count));
      const sums=[...document.querySelectorAll(".bar")].map(t=>[t.clientWidth,[...t.children].map(c=>c.getBoundingClientRect().width).reduce((a,b)=>a+b,0)]);
      const bad=[...document.querySelectorAll(".dial,.lineup,.notes,.band,.top,.arrange,.howmany,table,body,#overlap,.intersection,.picker,footer,nav,main,h1")].filter(e=>e.scrollWidth>e.clientWidth+2).map(x=>[x.tagName,x.className,x.scrollWidth-x.clientWidth]);
      const badText=/undefined|NaN|[0-9]Infinity/.test(document.body.innerText);
      return {bad,badText,details,bands,sums,joint:[...document.querySelectorAll("#overlap dd")].map(count),range:Number(document.getElementById("range").value)};
    });
    assert(!result.badText);assert.deepEqual(result.bad,[],p.viewportSize().width+" overflow");
    assert.equal(result.range,num);
    const [a,b]=keys.map(t=>expected(t,num,reverse).hits),common=[...a].filter(i=>b.has(i)).length;
    const target=[...keys[0]].filter(k=>"ABCD".includes(k)).length;
    assert.deepEqual(result.joint,[common,a.size-common,b.size-common,target-a.size-b.size+common]);
    for(const [i,code]of keys.entries()){
      const e=expected(code,num,reverse);
      assert.deepEqual(result.bands[i],e.bar);
      const [width,sum]=result.sums[i];
      assert(width>160&&Math.abs((e.bar.some(Boolean)?width:0)-sum)<1);
      for(const [name,row]of result.details)assert.equal(row[i],e[name],name);
      assert.equal(e.corrected+e.seenOK+e.visits,num);
    }
 };
 const save=async tag=>p.screenshot({path:dir+(dev?"draft-":"")+"workload-"+tag+".png",fullPage:true});
 assert.equal(Object.keys(facts).length,dev?6:9);
 const names=Object.keys(facts);
 const links=new Set();
 for(const w of [1376,1040,912,820,735,560,390,360,320]){
   await p.setViewportSize({width:w,height:w>900?950:794});
   for(const k of names){
     const v=facts[k],all=[v.events.desk,v.events.gamma];
     await el("dataset").selectOption(k);
     if(w===1376)links.add(await el("detail").getAttribute("href"));
     assert.equal(await p.locator("#batch option").count(),Object.keys(v.papers).length+2);
     await el("order").selectOption("front");
     if(k==="bind40"||k==="guides-cn"){
       await el("number").fill("100");await el("number").press("Tab");await check(all,100,false);
       if([1376,390,320].includes(w))await save(k+"-"+w);
     }
     await el("few").click();await check(all,Math.round(v.n/10),false);
     if(w!==1376&&w!==320)continue;
     await el("zero").click();await check(all,0,false);
     await el("range").press("ArrowRight");await check(all,1,false);
     await el("half").click();await el("order").selectOption("back");await check(all,Math.round(v.n/2),true);
     await el("full").click();await check(all,v.n,true);
     await el("number").fill("9999");await el("number").press("Enter");assert.equal(await el("number").inputValue(),String(v.n));
     await el("number").fill("-5");await el("number").press("Tab");await check(all,0,true);
     const pairs=Object.entries(v.papers),max=Math.max(...Object.values(v.papers)),index=pairs.findIndex(z=>z[1]===max);
     const first=pairs.slice(0,index).reduce((n,q)=>n+q[1],0),reduced=all.map(t=>t.slice(0,first)+t.slice(first+max));
     await el("batch").selectOption("!");
     await el("few").click();await check(reduced,Math.round(reduced[0].length*.1),true);
     await el("zero").click();await check(reduced,0,true);
     let offset=0;
     for(const [id,size]of Object.entries(v.papers)){
       await el("batch").selectOption(id);
       await el("half").click();
       await check(all.map(code=>code.slice(offset,offset+size)),Math.round(size/2),true);
       offset+=size;
     }
     assert.equal(offset,v.n);
   }
 }
 if(!dev){
   const d=await c.newPage();d.on("pageerror",e=>warnings.push(e.message));
   await d.goto(new URL("PageFerry-results.html",url).href);
   for(const ref of [...links,"PageFerry-results.html#equal-work"])assert.equal(await d.locator("#"+ref.split("#")[1]).count(),1,ref);
   await d.goto(new URL("PageFerry-Compare.html",url).href);
   await d.locator("a[href^='PageFerry-Workload']").first().click();await d.waitForURL(/Workload\.html/);
   await d.close();
 }
 await p.goto(url+"#world-follow");await p.reload();
 assert.equal(await el("dataset").inputValue(),"world-follow");
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 assert.deepEqual(warnings,[]);
 console.log("Checked budgets",names.length,"series,",Object.values(facts).reduce((v,k)=>v+Object.keys(k.papers).length,0),"pairs, 9 widths, both orders, no network");
}finally{await browser.close()}
