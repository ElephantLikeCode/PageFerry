import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
const trial=process.argv.includes("--preview"),folder="qa/results";
const url=pathToFileURL(path.resolve((trial?folder:"dist")+"/PageFerry-Compare.html")).href;
const audit=new Set();
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 const ctx=await browser.newContext({offline:true,viewport:{width:1390,height:960},locale:"zh-CN"});
 ctx.on("request",r=>{if(/^https?:/.test(r.url()))audit.add(r.url())});
 const page=await ctx.newPage();
 page.setDefaultTimeout(110000);
 page.on("pageerror",e=>audit.add(e.message));
 await page.goto(url);
 const options=JSON.parse(await page.locator("#facts").textContent()).options;
 assert.ok(options.length>0);
 if(!trial){
   assert.equal(options.length,23);
   const details=await ctx.newPage();
   await details.goto(pathToFileURL(path.resolve("dist/PageFerry-results.html")).href);
   for(const opt of options)assert.equal(await details.locator("#"+opt.detail).count(),1,opt.detail);
   await details.close();
 }
 fs.mkdirSync(folder,{recursive:true});
 for(const width of [1390,1040,831,768,601,412,375,320]){
   await page.setViewportSize({width,height:width>1000?960:812});
   let count=0;
   for(const [i,opt]of options.entries()){
     if(width>820)await page.locator("#choices button").nth(i).click();
     else await page.locator("#mobile").selectOption(opt.key);
     await page.waitForFunction(key=>document.querySelector("#mobile").value===key&&document.querySelector("#title").innerText===JSON.parse(document.getElementById("facts").textContent).options.find(z=>z.key===key).heading,opt.key);
     const v=await page.evaluate(({views,native})=>{
        const errors=[];
        let total=0;
        const q=s=>document.querySelector(s);
        const l=s=>[...document.querySelectorAll(s)];
        if(l("#choices [aria-pressed=true]").length!==1)errors.push("ambiguous");
        for(const [i,view] of views.entries()){
          l("#modes button")[i].click();
          if(q('#modes [aria-pressed=true]').innerText!==view.title)errors.push(view.title);
          for(const [j,choice]of view.choices.entries()){
            l("#tags button")[j].click();
            const list=l(".band");
            if(list.length!==choice.rows.length||q('#tags [aria-pressed=true]').textContent!==choice.id)errors.push(choice.id);
            if(choice.outside&&choice.outside.some(([name,v])=>!q("#plot").textContent.includes(name+" "+v.toLocaleString("zh-CN"))))errors.push("extra output");
            for(const [r,b]of list.entries()){
               const model=choice.rows[r];
               const actual=[...b.querySelectorAll(".numbers span")].map(s=>parseInt(s.firstChild.textContent.replaceAll(",","")));
               const shown=model.slice(1).filter((_,c)=>c===0||c===2||c===1&&!native||choice.rows.some(d=>d[c+1]));
               if(model[0]!==b.querySelector("strong").textContent||String(actual)!==String(shown)||actual.reduce((a,b)=>a+b)!==choice.n)errors.push("number "+model[0]);
               const bar=b.querySelector(".bar"),size=bar.getBoundingClientRect().width;
               const whole=[...bar.children].reduce((a,k)=>a+k.getBoundingClientRect().width,0);
               if(Math.abs(size-whole)>0.4||size<250)errors.push("bar");
            }
            if(document.documentElement.scrollWidth>innerWidth+1)errors.push("overflow");
            for(const t of l(".tool, .numbers, .rolelabel, #modes, #tags, .band, main, h1, h2, nav,.top,.running,button"))if(t.offsetWidth&&t.scrollWidth>t.clientWidth+1)errors.push("too wide "+t.className+" "+t.textContent.slice(0,18));
            total++;
          }
        }
        l("#modes button")[0].click();l("#tags button")[0].click();window.scrollTo(0,0);
        if(!q("#call").textContent.trim()||!q("#reading").textContent.trim())errors.push("missing notes");
        return {total,errors:[...new Set(errors)]};
     },opt);
     assert.deepEqual(v.errors,[],width+" "+opt.key+" "+v.errors);
     count+=v.total;
     if([1390,375].includes(width))await page.screenshot({path:folder+"/panel-"+opt.key+"-"+width+".png",fullPage:true});
   }
   console.log("screen",width,count,"variants");
 }
 await page.goto(url+"#unknown-panel");
 await page.waitForFunction(label=>document.querySelector("#title").textContent===label,options[0].heading);
 await page.emulateMedia({media:"print"});
 await page.pdf({path:folder+"/brief-paper.pdf",printBackground:true,format:"A4",margin:{top:"10mm",bottom:"10mm"}});
 assert.deepEqual([...audit],[]);
}finally{await browser.close()}
