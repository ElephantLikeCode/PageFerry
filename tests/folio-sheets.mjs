// Real Chrome, no network, no app-internal hooks. Run from the source root.
import {chromium}from "playwright";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import {pathToFileURL,fileURLToPath}from "node:url";
const app=pathToFileURL(path.resolve(process.argv[2]||"dist/PageFerry-Spreads.html")).href;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const out=path.join(root,"qa",process.argv[3]||"spreads");
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:"chrome"});
try{
 for(const [width,height] of [[1360,880],[375,812],[320,568],[768,1024],[1024,768],[640,360]]){
  const mobile=width<=670;
  const errors=[];
  const page=await browser.newPage({offline:true,viewport:{width,height},hasTouch:mobile,locale:"zh-CN"});
  const $=n=>page.locator("#"+n);
  const total=async()=>Number(await $("trackN").textContent());
  const shown=async n=>assert(await $(n).isVisible(),n);
  const click=async n=>$(n).click();
  const nReady=page.locator('#spreadPair canvas[data-ready="yes"]');
  async function check(stage){
    const dims=await page.evaluate(()=>[...document.querySelectorAll('html,body,#modal,#modalContent,#readingBar,#comparePaper,#compareInk,#readingPairs,.editionColumns p,#paperSwitch,#spreadPair,#modalActions,#editionNote,#reviewThis')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id,n.className,n.clientWidth,n.scrollWidth]));
    assert.deepEqual(dims,[]);assert.deepEqual(errors,[]);
    if(!process.argv.includes("--quiet"))await page.screenshot({path:path.join(out,width+"-"+stage+".png")});
  }
  async function ready(){
    await nReady.nth(1).waitFor({state:"attached",timeout:15000});
    const data=await nReady.evaluateAll(c=>c.map(k=>[k.width,k.height,k.getAttribute("aria-label")]));
    assert.equal(data.length,2);
    for(const [w,h,alt] of data){assert(w<=2049&&h<=3021&&w>800&&h>800);assert.match(alt,/第 \d+ 页/)}
    return data;
  }
  async function read(stage){
    await click("compareSheets");
    const pixels=await ready();
    assert.equal(await $("compareSheets").getAttribute("aria-pressed"),"true");
    assert.equal(await $("readingPairs").isVisible(),false);
    await shown("spreadZoom");
    const figures=page.locator("#spreadPair figure:visible");
    assert.equal(await figures.count(),mobile?1:2);
    assert.equal(await $("paperSwitch").isVisible(),mobile);
    await page.locator("#comparePaper[data-traced]").waitFor({state:"attached"});
    const choices=page.locator("#printedChanges button");
    if(stage==="wrap"){
      assert.equal(await choices.count(),0);
    }else{
      const expected=stage==="bank"?"southern → northern":"makes it clear → does not establish";
      console.log(width,stage,"anchored",await choices.allInnerTexts());
      const target=choices.filter({hasText:expected});
      assert.equal(await target.count(),1);
      if(width===1360){
        // Read the actual red underline pixels. No access to the app's
        // projection helper or the corresponding reference rectangles.
        const inks=await nReady.evaluateAll(nodes=>nodes.map(n=>{
          const ctx=n.getContext("2d"),w=n.width,h=n.height;
          const data=ctx.getImageData(0,0,w,h).data;
          const lines=[];
          for(let y=0;y<h;y++){
            let lo=w,hi=0;
            for(let x=0;x<w;x++){
              const k=4*(x+y*w);
              if(data[k]===173&&data[k+1]===56&&data[k+2]===37){
                lo=Math.min(lo,x);hi=x;
              }
            }
            if(hi-lo>8)lines.push([lo/w,hi/w,y/h]);
          }
          return lines;
        }));
        assert(inks.every(t=>t.length));
        fs.writeFileSync(path.join(out,stage+"-ink.json"),JSON.stringify(inks));
      }
      await target.click();
      assert.equal(await target.getAttribute("aria-pressed"),"true");
      await check(stage+"-pin");
      if(mobile){
        await click("viewLater");await check(stage+"-pin-new");await click("viewEarlier");
      }
      await click("spreadZoom");
      assert.equal(await target.getAttribute("aria-pressed"),"false");
    }
    if(stage==="bank"){
      assert.match(pixels[0][2],/第 3 页/);assert.match(pixels[1][2],/第 6 页/);
      await check("old");
      if(mobile){await click("viewLater");assert.equal(await $("viewLater").getAttribute("aria-pressed"),"true");await check("new")}
      const wide=()=>figures.evaluateAll(a=>a.map(f=>{const n=f.querySelector(".sheetViewport");return n.scrollWidth/n.clientWidth}));
      assert((await wide()).every(v=>v<1.02));
      await click("spreadZoom");assert((await wide()).every(v=>v>1.94));
      await check("zoom");
      if(mobile)await click("viewEarlier");
      if(width===768){
        await page.setViewportSize({width:375,height:704});
        await $("paperSwitch").waitFor();
        await click("viewLater");
        assert.equal(await figures.count(),1);
        await page.setViewportSize({width,height});
        await $("paperSwitch").waitFor({state:"hidden"});
        assert.equal(await figures.count(),2);
      }
      await click("spreadZoom");assert((await wide()).every(v=>v<1.02));
    }
    await click("returnExcerpt");await shown("readingPairs");
    assert.equal(await total(),0);
  }
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  page.on("pageerror",e=>errors.push(e.message.slice(0,190)));
  page.setDefaultTimeout(9300);
  try{
    await page.goto(app+"#harbour");await $("editionNote").waitFor({timeout:25000});
    assert.match(await $("editionNote").innerText(),/南岸/);
    assert.equal(await total(),0);
    await check("text");
    await read("bank");
    await click("nextReading");await shown("readingPairs");
    assert.match(await $("modalHeading").innerText(),/摘要/);
    await read("abstract");
    await click("nextReading");await shown("reviewOne");
    assert.match(await $("modalHeading").innerText(),/图 2/);
    await read("wrap");
    // Leaving a pending render must not write a mark or update the next dialog.
    await click("nextReading");await click("compareSheets");
    await click("nextReading");await shown("readingPairs");
    assert.match(await $("modalHeading").innerText(),/摘要/);
    await click("compareSheets");await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    assert.equal(await total(),0);
    await click("readComparison");await click("nextReading");
    assert.match(await $("modalHeading").innerText(),/图 2/);
    await click("reviewOne");await $("modal").waitFor({state:"hidden"});
    assert.equal(await total(),1);
    await click("exportBtn");const file=page.waitForEvent("download");
    await click("savePDF");await(await file).saveAs(path.join(out,width+"-one.pdf"));
    await $("again").waitFor();await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    await click("undo");assert.equal(await total(),0);
    await click("readComparison");await shown("reviewOne");
    await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
    assert.deepEqual(errors,[]);
    console.log(width,"two source pages, view changes, cancellation, confirmation and undo checked");
  }catch(e){
    await page.screenshot({path:path.join(out,width+"-failure.png")});
    console.log("width",width,"errors",errors);
    throw e;
  }finally{await page.close()}
 }
}finally{await browser.close()}
