// Drive the published page by passing file paths to a browser file picker.
// No injection into the matcher, no answer key, no base64 file transport.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const [app,before,after,folder,goal="auto"]=process.argv.slice(2);
assert(["auto","cards","audit"].includes(goal));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN",acceptDownloads:true,
    viewport:{width:1350,height:910}});
 const page=await ctx.newPage(),events=[];
 page.setDefaultTimeout(180000);
 ctx.on("request",r=>{if(/^https?:/i.test(r.url()))events.push("network")});
 page.on("pageerror",e=>events.push("js-error"));page.on("crash",()=>events.push("crash"));
 const id=s=>page.locator("#"+s),tap=s=>id(s).click();
 const kept=async()=>Number(await id("trackN").textContent());
 const get=async(button,file)=>{
    await tap("exportBtn");
    const pending=page.waitForEvent('download');await tap(button);
    await (await pending).saveAs(path.join(folder,file));
    if(await id("modal").isVisible())await tap("modalX");
 };
 await page.goto(pathToFileURL(app).href);
 await id("fileA").setInputFiles(before);await id("fileB").setInputFiles(after);
 await id("autoOption").waitFor();await id("autoSafe").check();
 await tap("start");await id("work").waitFor();
 const auto=await kept();
 assert(Number.isInteger(auto)&&auto>=0);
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
    await get("save","record.json");
    const state=JSON.parse(fs.readFileSync(path.join(folder,"record.json"),"utf8"));
    assert.equal(state.rows.filter(r=>r.byRule).length,auto);
    assert.equal(state.rows.filter(r=>r.action==="keep"&&!r.byRule).length,confirmed);
    for(let i of selected)assert.equal(state.rows[i].action,goal==="cards"?"keep":"");
 }
 if(auto+confirmed>0)await get("savePDF","raw.pdf");
 assert.deepEqual(events,[]);
 fs.writeFileSync(path.join(folder,"interaction.json"),JSON.stringify({auto,goal,selected,confirmed,actions,events}));
 console.log(auto,confirmed,actions);
}finally{await browser.close()}
