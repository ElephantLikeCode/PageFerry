// Exercise only the production file inputs and the downloaded PDF.
import assert from 'node:assert/strict';
import {run} from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
const home=path.resolve("qa/paper-ink"),pick=file=>path.join(home,file+".pdf");
const layouts=[[1366,900],[390,844],[320,640],[1440,810],[768,1024],[820,360],[1080,760],[360,760],[1024,640]];
const range=process.argv.includes("--all")?layouts:layouts.slice(0,2);
const profile=[];
await run(async p=>{
  assert.equal(await p.evaluate(()=>!!window.testing),false);
  const id=name=>p.locator("#"+name);
  const click=name=>id(name).click();
  const ready=()=>p.waitForFunction(()=>!document.querySelector("#liftState").classList.contains("workNote")&&
      !document.querySelector("#liftFrame").classList.contains("wait")&&document.querySelector("#liftCanvas").width>1);
  const pair=async target=>{
    await id("fileA").setInputFiles(pick("source"));
    await id("fileB").setInputFiles(pick(target));
    await id("autoSafe").check();
    await click("start");
    await id("liftEntry").waitFor();
    assert.match(await id("formError").textContent(),/独立批注/);
  };
  const scan=async()=>{
    const result=await p.evaluate(()=>{
      const q=id=>document.getElementById(id);
      const vis=n=>!!n.getClientRects().length;
      const bb=n=>n.getBoundingClientRect();
      const rect=n=>[bb(n).x,bb(n).y,bb(n).width,bb(n).height].map(Math.round);
      const btn=[...q("liftBook").querySelectorAll("button,select")].filter(vis);
      const bad=btn.filter(n=>{
        const b=bb(n);
        return b.x<-.5||b.y<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||
           (n.tagName==="BUTTON"&&n.scrollWidth-n.clientWidth>1)||
           !n.contains(document.elementFromPoint(b.x+b.width*.5,b.y+b.height*.5));
      });
      return {width:innerWidth,height:innerHeight,off:bad.map(n=>n.id),display:rect(q("liftCanvas")),
         shift:q("liftBook").scrollWidth-q("liftBook").clientWidth,
         old:vis(q("liftOld")),two:vis(q("liftLeft")),caption:q("liftCaption").textContent};
    });
    console.log(JSON.stringify(result));profile.push(result);
    assert.equal(result.shift,0);
    assert.equal(result.old,!result.two);
    assert(!result.off.length);
    assert(result.display[3]>85);
  };
  for(const [width,height]of range){
    await p.setViewportSize({width,height});
    await pair("reverse");
    await click("liftEntry");await ready();
    assert(await id("liftSave").isDisabled());
    assert.equal(await id("liftSelect").locator("option").count(),3);
    await p.screenshot({path:path.join(home,"look-"+width+".png")});
    await scan();
    if(await id("liftOld").isVisible()){await click("liftOld");await ready()}
    await click("liftClean");await ready();
    assert(await id("liftChoose").isDisabled());
    await click("liftMarks");await ready();
    assert.match(await id("liftCaption").textContent(),/分离/);
    await click("liftZoom");
    assert((await id("liftCanvas").boundingBox()).width>=976);
    assert(await id("liftCanvas").evaluate(c=>c.parentElement.scrollTop>0));
    await click("liftZoom");
    await click("liftAfter");await ready();
    await click("liftChoose");await ready();
    assert.equal(await id("liftSelect").evaluate(e=>e.selectedIndex),1);
    await click("liftExit");await id("liftStay").waitFor();await click("liftStay");
    await click("liftPrev");await ready();
    assert.equal(await id("liftChoose").getAttribute("aria-pressed"),"true");
    await click("liftChoose");
    assert(await id("liftSave").isDisabled());
    await click("liftNext");await ready();
    await click("liftChoose");await ready();
    await click("liftChoose");await ready();
    await scan();
    const download=p.waitForEvent("download");
    await click("liftSave");
    const dl=await download.catch(async e=>{console.log("save",await id("liftMessage").textContent());throw e});
    await dl.saveAs(pick("ui-"+width));
    await click("liftExit");await id("liftBook").waitFor({state:"hidden"});
  }
  await p.setViewportSize({width:390,height:840});
  await pair("digit");await click("liftEntry");
  await p.waitForFunction(()=>document.getElementById("liftState").textContent.includes("没有能稳妥分开的页"));
  assert(await id("liftStrip").isHidden());await click("liftExit");
  await pair("clean");await click("liftEntry");await ready();
  await click("liftChoose");await ready();
  await p.keyboard.press("Escape");await click("liftDiscard");
  await id("liftBook").waitFor({state:"hidden"});
  await id("fileB").setInputFiles(pick("reverse"));
  assert.equal(await id("liftEntry").count(),0);
  await click("start");await click("liftEntry");await click("liftExit");
  await id("liftBook").waitFor({state:"hidden"});
  fs.writeFileSync(path.join(home,"layouts.json"),JSON.stringify(profile));
},{qa:false});
