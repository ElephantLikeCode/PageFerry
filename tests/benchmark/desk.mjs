// Drive the published page by passing file paths to a browser file picker.
// No injection into the matcher, no answer key, no base64 file transport.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import os from "node:os";
import {setTimeout as delay} from "node:timers/promises";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
const [app,base,lab]=process.argv.slice(2);
const plan=JSON.parse(fs.readFileSync(path.join(lab,"before.json"),"utf8"));
const hash=async file=>createHash('sha256').update(await readFile(file)).digest("hex");
assert.equal(await hash(app),plan.app);
const goal=plan.mode;
assert(["auto","cards"].includes(goal));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
async function drive(ctx,before,after,folder){
 const page=await ctx.newPage(),events=[];
 page.setDefaultTimeout(124000);
 ctx.on("request",r=>{if(/^https?:/i.test(r.url()))events.push("network")});
 page.on("pageerror",e=>events.push("js-error"));page.on("crash",()=>events.push("crash"));
 const id=s=>page.locator("#"+s),tap=s=>id(s).click();
 const kept=async()=>Number(await id("trackN").textContent());
 const get=async(button,file)=>{
    await tap("exportBtn");
    const pending=page.waitForEvent('download');await tap(button);
    await (await pending).saveAs(path.join(folder,file));
    if(button==="savePDF")await id("again").waitFor();
    if(await id("modal").isVisible())await tap("modalX");
 };
 await page.goto(pathToFileURL(app).href);
 await id("fileA").setInputFiles(before);await id("fileB").setInputFiles(after);
 await id("autoOption").waitFor();await id("autoSafe").check();
 await tap("start");await id("work").waitFor();
 const auto=await kept();
 assert(Number.isInteger(auto)&&auto>=0);
 if(auto>0&&goal==="cards")await get("savePDF","automatic.pdf");
 let selected=[],actions=0;
 if(goal!=="auto"&&await id("cardReview").isVisible()){
    await tap("cardReview");
    while(await page.locator("#modal.proofTable[open]").count()){
      assert(actions++<4000);
      const boxes=page.locator("[data-card-id]");
      const indices=await boxes.evaluateAll(all=>all.map(b=>Number(b.dataset.cardId)));
      assert(indices.length>0&&indices.length<=5);
      assert.equal(await page.locator("[data-card-id]:checked").count(),0);
      selected.push(...indices);assert.equal(selected.length,new Set(selected).size);
      if(goal==="audit"){
         if(await id("cardsForward").isDisabled()){await tap("modalX");break}
         await tap("cardsForward");
      } else {
         await id("modalContent").evaluate(e=>e.scrollTo(0,e.scrollHeight));
         await tap("cardsAll");await tap("cardsKeep");
         assert.equal(await kept(),auto+selected.length);
      }
    }
 }
 const confirmed=goal==="cards"?selected.length:0;
 assert.equal(await kept(),auto+confirmed);
 if(goal!=="auto"){
    if(selected.length){
      await get("save","record.json");
      const state=JSON.parse(fs.readFileSync(path.join(folder,"record.json"),"utf8"));
      assert.equal(state.rows.filter(r=>r.byRule).length,auto);
      assert.equal(state.rows.filter(r=>r.action==="keep"&&!r.byRule).length,confirmed);
      for(let i of selected)assert.equal(state.rows[i].action,"keep");
    }
 }
 if(auto+confirmed>0){
   if(goal==="cards"&&confirmed===0)fs.copyFileSync(path.join(folder,"automatic.pdf"),path.join(folder,"raw.pdf"));
   else await get("savePDF","raw.pdf");
 }
 assert.deepEqual(events,[]);
 fs.writeFileSync(path.join(folder,"interaction.json"),JSON.stringify({auto,goal,selected,confirmed,actions,events}));

 return [auto,confirmed,actions];
}
try{
 for(const [key,spec]of Object.entries(plan.pairs)){
   assert(/^[a-zA-Z0-9-]+$/.test(key));
   const folder=path.join(lab,"outputs",plan.method,key);
   fs.mkdirSync(folder,{recursive:true});
   const file=path.join(folder,"run.json");
   if(fs.existsSync(file)){
     assert.deepEqual(JSON.parse(fs.readFileSync(file,"utf8")).input_sha256,spec.inputs);
     continue;
   }
   const inputs=["old.pdf","new.pdf"].map(n=>path.join(base,'pairs',key,n));
   assert.deepEqual([await hash(inputs[0]),await hash(inputs[1])],spec.inputs);
   const mb=Math.max(...inputs.map(p=>fs.statSync(p).size/1048576));
   const enough=mb>47?5250:mb>15?4530:3980;
   let k=0;
   do{
      if(k++>3800)throw Error("insufficient available RAM");
      await delay(2250);
   }while(os.freemem()/1048576<enough);
   const info={tool:plan.method,key,input_sha256:spec.inputs,build:plan.app,out:{}};
   const ctx=await browser.newContext({offline:true,locale:"zh-CN",acceptDownloads:true,viewport:{width:1350,height:910}});
   const start=performance.now();
   let result=[];
   try{
     result=await drive(ctx,...inputs,folder);
     info.ok=true;
   }catch(e){
     info.ok=false;info.error=e.name;
     fs.writeFileSync(path.join(folder,"run.log"),String(e.stack||e).slice(0,1450));
   }finally{await ctx.close()}
   info.sec=Math.round((performance.now()-start)/10)/100;
   for(let n of ["automatic.pdf","raw.pdf","record.json","interaction.json"]){
      const p=path.join(folder,n);
      if(fs.existsSync(p))info.out[n]=await hash(p);
   }
   fs.writeFileSync(file,JSON.stringify(info));
   console.log(key,info.ok,...result,info.sec);
   if(!info.ok&&process.argv.includes("--probe"))break;
 }
}finally{await browser.close()}
