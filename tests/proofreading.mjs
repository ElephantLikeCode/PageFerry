// Real production page and real clicks. This script deliberately accepts
// every single-entry suggestion in a synthetic fixture to stress export.
// Its clicks are manual decisions and are NEVER auto-transfer evidence.
import {run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const dest=path.resolve("qa/proofreading");
await run(async page=>{
  const q=s=>page.locator(s),id=k=>q("#"+k),tap=k=>id(k).click();
  page.setDefaultTimeout(72000);
  const kept=async()=>Number(await id("trackN").textContent());
  const boxes=q("[data-card-id]");
  const shot=async(name,w,h)=>{
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>document.fonts.ready);
    await page.mouse.move(w-1,0);
    const issues=await page.evaluate(()=>[...document.querySelectorAll("#cardPairs, #modal[open], #modalActions, #autoStatus, #cardPrompt, .cardText, .cardPair")]
        .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className));
    assert.deepEqual(issues,[]);
    await page.screenshot({path:path.join(dest,name+".png"),animations:"disabled"});
  };
  const read=async()=>{
    await id("modalContent").evaluate(el=>el.scrollTo(0,el.scrollHeight));
    await page.waitForFunction(()=>!document.getElementById("cardsAll").disabled);
  };
  const init=async auto=>{
    await id("pairInput").setInputFiles(["old.pdf","new.pdf"].map(w=>path.join(dest,w)));
    await id("autoOption").waitFor();
    if(auto)await id("autoSafe").check();
    await tap("start");await id("work").waitFor();
  };
  const restart=async()=>{
    await tap("restart");
    if(await q("#modal[open]").count())await q("#modalActions .danger").click();
    await id("home").waitFor();
  };
  await init(true);
  const auto=await kept();
  const eligible=Number((await id("cardReview").textContent()).match(/[0-9]+/)[0]);
  assert.equal(auto,72);assert(eligible>20);
  await shot("desk",1440,940);
  await tap("cardReview");
  assert.equal(await boxes.count(),5);
  assert(await id("cardsAll").isDisabled());assert(await id("cardsKeep").isDisabled());
  assert.equal(await q("[data-card-id]:checked").count(),0);
  assert.equal(await q(".cardNote u").count(),0);
  await shot("table",1440,940);
  await boxes.first().check();
  assert(await id("cardsForward").isDisabled());
  await tap("modalX");assert.equal(await kept(),auto);
  await tap("cardReview");assert.equal(await q("[data-card-id]:checked").count(),0);
  await tap("cardsForward");await tap("cardsBack");
  const firstIndex=Number(await boxes.first().getAttribute("data-card-id"));
  await q("[data-card-jump]").first().click();
  assert.equal(await q("#list .active").getAttribute("data-row"),String(firstIndex));
  assert.equal(await kept(),auto);
  await tap("textView");await tap("cardReview");
  await read();await tap("cardsAll");
  assert.equal(await q("[data-card-id]:checked").count(),5);
  await boxes.last().uncheck();
  await tap("cardsKeep");
  assert.equal(await kept(),auto+4);
  await tap("modalX");await tap("undo");
  assert.equal(await kept(),auto);
  await tap("reviewAuto");assert(!await id("cardReview").isVisible());await tap("reviewAuto");
  await shot("narrow",390,844);
  await tap("cardReview");
  assert.equal(await boxes.count(),3);
  await shot("pocket",390,844);await shot("small",320,640);
  await read();await tap("cardsAll");
  await tap("cardsKeep");await tap("modalX");assert.equal(await kept(),auto+3);
  await tap("undo");
  await page.setViewportSize({width:1320,height:910});
  await tap("cardReview");
  let confirmed=0,actions=0;
  while(await q("#modal.proofTable[open]").count()){
    assert(actions<100);
    const n=await boxes.count();
    assert(n>=1&&n<=5);
    await read();
    await tap("cardsAll");
    await tap("cardsKeep");
    actions++;confirmed+=n;
    assert.equal(await kept(),auto+confirmed);
  }
  assert.equal(confirmed,eligible);
  assert.equal(await id("cardReview").isVisible(),false);
  await tap("exportBtn");
  const sessionJob=page.waitForEvent("download");
  await tap("save");
  const record=path.join(dest,"reviewed.json");
  await (await sessionJob).saveAs(record);
  const state=JSON.parse(fs.readFileSync(record,"utf8"));
  assert.equal(state.rows.length,252);
  assert.equal(state.rows.filter(x=>x.byRule).length,auto);
  assert.equal(state.rows.filter(x=>x.action==="keep"&&!x.byRule).length,confirmed);
  assert.equal(state.rows.filter(x=>x.action==="skip").length,0);
  await tap("exportBtn");
  const paper=page.waitForEvent("download");
  await tap("savePDF");await (await paper).saveAs(path.join(dest,"reviewed.pdf"));
  await id("again").waitFor();await tap("modalX");
  await restart();await init(false);
  assert.equal(await kept(),0);
  await id("cardPrompt").waitFor();
  await tap("exportBtn");await id("sessionFile").setInputFiles(record);
  await tap("restoreOK");
  assert.equal(await kept(),auto+confirmed);
  await tap("reviewAuto");await tap("retractAuto");await tap("confirmRetract");
  assert.equal(await kept(),confirmed);
  console.log(JSON.stringify({size:252,auto,confirmed,groups:actions,left:252-auto-confirmed}));
},{qa:false});
