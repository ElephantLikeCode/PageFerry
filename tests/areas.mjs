// One output mark, several non-adjacent runs. Check the actual browser controls,
// undo, state binding and rejection of incomplete or unsupported saved ranges.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const base=path.resolve("qa/areas");
const file=name=>path.join(base,name);
await run(async page=>{
  const $=key=>page.locator("#"+key),tap=key=>$(key).click();
  const start=async()=>{
    await $("pairInput").setInputFiles([file("old.pdf"),file("new.pdf")]);
    await tap("start");
    await $("work").waitFor();
    await page.locator("#findEmpty,#findAnother").first().waitFor({state:"attached"});
  };
  const restart=async()=>{
    await tap("restart");
    if(await page.locator("#modal[open]").count())await page.locator("#modalActions .danger").click();
    await $("home").waitFor();
  };
  const ready=async()=>page.locator("#manualCanvas[data-ready]").waitFor();
  const save=async(button,name)=>{
    const next=page.waitForEvent("download");await tap(button);
    await (await next).saveAs(file(name));
  };
  try{for(const [which,width,height] of [["desktop",1380,920],["mobile",375,813]]){
    await page.setViewportSize({width,height});
    for(const two of [false,true]){
    const label=which+(two?"-two":"");
    await start();
    if(!await $("findEmpty").isVisible()&&!await $("findAnother").isVisible()&&await $("textView").isVisible())await tap("textView");
    await tap(await $("findEmpty").isVisible()?"findEmpty":"findAnother");
    await ready();
    await tap("boxMode");await ready();
    const point=async (x,y)=>{
      const c=$("manualCanvas");
      const dim=await c.evaluate(el=>[el.clientWidth,el.clientHeight]);
      await c.click({position:{x:dim[0]*x/480,y:dim[1]*y/560}});
    };
    await point(32,82);assert.ok(await $("usePick").isDisabled());
    await point(187,178);
    assert.match(await $("positionText").textContent(),/Gulls.*return/s);
    assert.doesNotMatch(await $("positionText").textContent(),/Ferries|leave/);
    await point(242,79);await point(398,130);
    assert.match(await $("positionText").textContent(),/Ferries/);
    await tap("undoBox");
    assert.doesNotMatch(await $("positionText").textContent(),/Ferries/);
    await point(30,184);await point(172,237);
    assert.match(await $("positionText").textContent(),/Gulls.*return.*at dusk/s);
    assert.doesNotMatch(await $("positionText").textContent(),/Ferries|leave|noon/);
    assert.ok(await $("modalContent").evaluate(m=>m.scrollWidth-m.clientWidth<=1));
    if(two){
      await tap("nextPart");await ready();
      assert.ok(await $("usePick").isDisabled());
      assert.ok(await $("manualP").isDisabled());
      await tap("backPart");await ready();
      assert.match(await $("positionText").textContent(),/Gulls.*return.*at dusk/s);
      await tap("nextPart");await ready();await tap("boxMode");await ready();
      await point(30,82);await point(187,178);
      assert.match(await $("positionText").textContent(),/behind.*pier/s);
      assert.doesNotMatch(await $("positionText").textContent(),/every|morning/);
      assert.ok(await $("modalContent").evaluate(m=>m.scrollWidth-m.clientWidth<=1));
    }
    await page.screenshot({path:file(label+".png"),animations:"disabled"});
    await tap("usePick");
    if(two){
      await page.locator('[data-half="1"]').click();
      assert.equal(await page.locator('[data-half="1"]').getAttribute("aria-pressed"),"true");
      await page.locator('[data-half="0"]').click();
    }
    await tap("keep");
    await tap("exportBtn");await save("save",label+".json");
    const record=JSON.parse(fs.readFileSync(file(label+".json"),"utf8"));
    assert.equal(record.format,two?"pageferry/3":"pageferry/2");
    const r=record.rows[0];
    assert.equal(r.to.parts.length,3);assert.ok(!r.byRule&&r.manual);
    await restart();await start();await tap("exportBtn");
    const submit=async data=>$("sessionFile").setInputFiles({name:"resume.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    if(two)assert.equal(r.to.tail.parts.length,2);
    const injected=two?[s=>s.format="pageferry/2",s=>s.rows[0].manual=false,s=>s.rows[0].to.tail.parts[0][1]+=98,
      s=>s.rows[0].to.tail.page=0,s=>s.rows[0].to.tail.tail=s.rows[0].to.tail.parts[0]]:[];
    for(const change of [...injected,s=>s.format="pageferry/1",s=>s.rows[0].to.parts[1][1]+=900000,s=>s.rows[0].to.parts[1][0]=0,s=>s.rows[0].to.tail=s.rows[0].to.parts[0],s=>s.rows[0].byRule=true]){
      const bad=structuredClone(record);change(bad);await submit(bad);
      await page.waitForFunction(()=>document.getElementById("saveHint").textContent.includes("无法恢复"));
      assert.equal(await $("trackN").textContent(),"0");
      await tap("modalX");await tap("exportBtn");
    }
    await submit(record);await tap("restoreOK");
    assert.equal(await $("trackN").textContent(),"1");
    await tap("exportBtn");await tap("proof");await page.locator("#fullCanvas[data-ready]").waitFor();
    await save("proofSave",label+".pdf");
    await $("again").waitFor();await tap("modalX");
    console.log(label,"pick, undo, session, validation and export OK");
    if(which==="desktop"||!two)await restart();
    }
  }}catch(e){await page.screenshot({path:file("error.png")});throw e}
},{qa:false,width:1380,height:920});
