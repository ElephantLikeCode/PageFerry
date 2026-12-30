import fs from "node:fs";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import {audit} from "../tools/folio-reflow.mjs";

const report=audit();
const file=new URL("../dist/evidence.html",import.meta.url).href;
const dir=fileURLToPath(new URL("../qa/evidence/",import.meta.url));
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[],http=[];
try{
  for(const width of [1360,375,320,768]){
    const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width>767?920:812}});
    const page=await context.newPage();
    page.setDefaultTimeout(6500);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,112))});
    context.on("request",req=>{if(/^https?:/.test(req.url()))http.push(req.url().slice(0,80))});
    const $=id=>page.locator("#"+id);
    const rendered=async()=>{
      if(errors.length)throw Error(errors.join("\n").slice(0,330));
      await $("results").waitFor();
      assert(await $("error").isHidden());
      const wide=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
        ...[...document.querySelectorAll("td,th,.word,button,.bar,select")].map(e=>e.scrollWidth-e.clientWidth)]);
      assert(Math.max(...wide)<=1,"overflow at "+width+" "+page.url().split("#").at(-1)+" "+Math.max(...wide));
    };
    await page.goto(file);
    await rendered();
    const initial=await $("numbers").innerText();
    assert(initial.includes("947 / 1,188"));
    assert(initial.includes("1,142 / 1,188"));
    assert(initial.includes("45范围有偏差")||initial.includes("45 范围有偏差"),initial);
    await page.screenshot({path:dir+width+".png"});
    await page.locator("nav a[href='#breaks']").click();
    await page.waitForFunction(()=>document.querySelectorAll(".word").length===9);
    await rendered();
    assert.equal(await page.locator(".word b.warn").count(),3);
    assert.equal(await page.locator(".word b:not(.warn)").count(),6);
    assert.match(await $("numbers").innerText(),/6 \/ 9/);
    await $("diff").check();
    assert.equal(await $("paper").locator("option").count(),5);
    await $("paper").selectOption("fd28");
    assert.equal(await $("notes").locator("tbody tr").count(),2);
    await $("wordList").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"breaks-"+width+".png"});
    const download=page.waitForEvent("download");
    await $("save").click();
    const csv=await download;
    assert.equal(csv.suggestedFilename(),"PageFerry-breaks-base.csv");
    const name=dir+"marks-"+width+".csv";await csv.saveAs(name);
    const lines=fs.readFileSync(name,"utf8").trim().split(/\r?\n/);
    assert.equal(lines.length,10);
    assert(lines.some(r=>r.startsWith("fd04,0021,换行断词,未写入,未写入")));
    await $("set").selectOption("new");
    await page.waitForFunction(()=>document.querySelector("#scope").innerText.includes("5,334"));
    await $("mode").selectOption("forced");
    await page.waitForFunction(()=>document.querySelector("#numbers").innerText.includes("5,316"));
    await rendered();
    assert.match(await $("warning").innerText(),/全收/);
    await $("set").selectOption("checks");
    await page.waitForFunction(()=>document.querySelector("#otherTitle").innerText.includes("应当暂停"));
    assert.equal(await $("mode").inputValue(),"base");
    assert.match(await $("extras").innerText(),/暂停 57 例/);
    await rendered();
    if(width===1360||width===320){
      const states=await $("set").locator("option").evaluateAll(nodes=>nodes.map(n=>n.value));
      for(const group of states){
        if(await $("set").inputValue()!==group){
          await $("set").selectOption(group);
          await page.waitForFunction(g=>location.hash==="#"+g,group);
          await page.waitForFunction(g=>document.getElementById("set").value===g,group);
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        }
        const modes=await $("mode").locator("option:enabled").evaluateAll(el=>el.map(n=>n.value));
        for(const m of modes){
          await page.evaluate(hash=>{location.hash=hash},group+"/"+m);
          await page.waitForFunction(m=>document.getElementById("mode").value===m,m);
          await rendered();
          assert((await $("notes").locator("tbody tr").count())>0,group+" "+m);
          if(group!=="breaks"){
            const n=report[group].final.right.primary.count.toLocaleString("en-US");
            assert((await $("scope").innerText()).includes(n+" 条"),group+" "+m);
          }
        }
      }
      await page.goto(file+"#replication/priorAll");
      await page.waitForFunction(()=>document.getElementById("mode").value==="priorAll");
      await rendered();
      assert.match(await $("warning").innerText(),/35 条/);
      await $("paper").selectOption("fi43");
      assert.equal(await $("notes").locator("tbody tr").count(),57);
      assert.equal(await $("notes").locator("tbody tr td:last-child").filter({hasText:"导出失败"}).count(),57);
    }
    await context.close();
    console.log("Evidence",width,"checked local classifications, interactions and CSV.");
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(http,[]);
}finally{await browser.close()}
