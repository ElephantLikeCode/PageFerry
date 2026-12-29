// The release page is opened from disk, without its test bridge or network.
import {run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const folder=path.resolve("qa/carry/flow");
fs.mkdirSync(folder,{recursive:true});
await run(async page=>{
  const q=s=>page.locator(s),id=k=>q("#"+k),tap=k=>id(k).click();
  const count=async()=>Number(await id("trackN").textContent());
  const visible=async key=>id(key).isVisible();
  const select=async name=>{
    await id("pairInput").setInputFiles(["old","new"].map(k=>path.resolve("qa/carry",name,k+".pdf")));
    await id("autoOption").waitFor();
    assert.ok(!await id("autoSafe").isChecked());
  };
  const shot=async (name,w,h)=>{
    await page.setViewportSize({width:w,height:h});await page.mouse.move(w-5,h-5);
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:path.join(folder,name+".png"),fullPage:true,animations:"disabled"});
  };
  const restart=async()=>{
    await tap("restart");
    if(await q("#modal[open]").count())await q("#modalActions .danger").click();
    await id("home").waitFor();
  };
  const init=async()=>{
    await id("autoSafe").check();
    await tap("start");
    await id("work").waitFor();
  };
  const inList=()=>q("#list [data-row]").count();
  const active=()=>q("#list .active").getAttribute("data-row");
  const getState=async name=>{
    await tap("exportBtn");const pending=page.waitForEvent("download");
    await tap("save");const p=path.join(folder,name+".json");
    await (await pending).saveAs(p);
    return p;
  };
  const restore=async file=>{
    await tap("exportBtn");await id("sessionFile").setInputFiles(file);
    await tap("restoreOK");
  };
  const keys=async k=>page.keyboard.press(k);
  const downloaded=[];page.on("download",d=>downloaded.push(d.suggestedFilename()));
  page.setDefaultTimeout(65000);
  await shot("start",1440,900);
  await shot("start-mobile",390,844);
  await select("inbox");
  await id("autoSafe").check();
  await shot("selected-mobile",390,844);
  await shot("selected",1440,914);
  await tap("swap");assert.ok(!await id("autoSafe").isChecked());await tap("swap");
  await init();
  const n=await count(),pending=360-n;
  assert.ok(n>=300&&n<=318);
  assert.equal(await inList(),pending);
  assert.equal(downloaded.length,0);
  const first=await active();
  await shot("desk",1440,920);await shot("mobile",390,844);
  await tap("reviewAuto");assert.equal(await inList(),n);assert.ok(await visible("retractAuto"));
  assert.ok(await visible("reopen"));assert.equal(await q("#list .keep").count(),n);
  assert.equal(await q("#focus [data-alt]").count(),0);
  assert.equal(await q(".spotText u").count(),2);
  assert.match(await q(".old .spotText").textContent(),/Confirm the ID/);
  assert.ok(!(await q(".old .spotText").textContent()).includes("Intake Confirm"));
  for(const w of [320,375,430,768,820,900,1280]){
    await page.setViewportSize({width:w,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      ["#autoStatus",".navi",".decision"].every(sel=>{const el=document.querySelector(sel);return el.scrollWidth<=el.clientWidth+1})),String(w));
  }
  await shot("spot-mobile",360,810);
  await shot("spot",1440,920);
  await tap("reviewAuto");assert.equal(await active(),first);
  // Removing just one automatic mark must leave that item in focus.
  await tap("reviewAuto");
  const selected=await active();await tap("reopen");
  assert.equal(await active(),selected);assert.equal(await count(),n-1);
  assert.ok(await q("#focus [data-alt]").count()>0);
  await tap("keep");assert.equal(await count(),n);
  await tap("skip");assert.equal(await count(),n);
  await tap("reviewAuto");assert.equal(await inList(),n-1);
  await tap("retractAuto");await tap("modalX");assert.equal(await count(),n);
  await tap("retractAuto");await tap("confirmRetract");
  assert.equal(await count(),1);
  assert.ok(!await visible("autoStatus"));
  await tap("undo");assert.equal(await count(),n);
  await tap("reviewAuto");assert.equal(await inList(),n-1);
  assert.equal(downloaded.length,0);
  const file=await getState("progress");
  const state=JSON.parse(fs.readFileSync(file));
  assert.equal(state.rows.filter(r=>r.byRule).length,n-1);
  assert.equal(state.rows.filter(r=>r.action==="skip").length,1);
  await restart();assert.ok(!await id("autoSafe").isChecked());
  await select("inbox");await tap("start");await id("work").waitFor();
  assert.equal(await count(),0);assert.ok(!await visible("autoStatus"));
  await restore(file);assert.equal(await count(),n);
  assert.equal(await inList(),pending-1);
  await tap("reviewAuto");assert.equal(await inList(),n-1);
  await tap("retractAuto");await tap("confirmRetract");
  assert.equal(await count(),1);
  await tap("exportBtn");
  assert.match(await id("modalContent").textContent(),/1 条已跳过/);
  await tap("modalX");
  // 0.3 sessions do not have automatic bookkeeping. Preserve their decisions.
  for(const r of state.rows)delete r.byRule;
  const older=path.join(folder,"older.json");
  fs.writeFileSync(older,JSON.stringify(state));
  await restore(older);assert.equal(await count(),n);assert.ok(!await visible("autoStatus"));
  await restart();
  await select("header-edition");await init();
  assert.equal(await count(),8);assert.equal(await inList(),8);
  assert.ok(!await visible("batch"));
  await tap("reviewAuto");await keys("ArrowRight");assert.equal(await active(),"1");
  await tap("reviewAuto");
  await tap("undo");assert.equal(await count(),0);
  assert.equal(await inList(),8);assert.ok(await visible("batch"));
  await restart();
  await select("guard");await init();
  assert.equal(await count(),0);assert.ok(!await visible("autoStatus"));assert.equal(await inList(),48);
  assert.equal(downloaded.length,1);
  // A previous release could have automatically accepted the same field
  // under a different responsibility. Reproduce that progress-file state
  // and preserve one explicit human decision alongside it.
  await restart();
  await select("header-owners");await init();
  assert.equal(await count(),0);
  await id("focus").getByText("正文相同，标题有变").first().waitFor();
  assert.ok(await q("#focus mark").count()>=2);
  await shot("title-desktop",1440,900);
  await shot("title-phone",390,844);
  const oldState=JSON.parse(fs.readFileSync(await getState("headings")));
  for(const r of oldState.rows){assert.ok(r.to);r.action="keep";r.byRule=true}
  oldState.rows[0].byRule=false;
  const prior=path.join(folder,"headings-old.json");
  fs.writeFileSync(prior,JSON.stringify(oldState));
  await tap("exportBtn");await id("sessionFile").setInputFiles(prior);
  await id("restoreOK").waitFor();
  assert.match(await id("modalContent").innerText(),/7 条旧版自动迁移/);
  await tap("restoreOK");assert.equal(await count(),1);
  assert.ok(!await visible("autoStatus"));assert.equal(await active(),"1");
  console.log("Opt-in and zero/all/mixed batches, small screens, spot-check, selective undo, session restore",n,pending);
},{qa:false,width:1440,height:920});
