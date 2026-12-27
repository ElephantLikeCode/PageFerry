// A user can inspect a changed duty on the first choice, but it must
// still require a decision. Exercise the real screen in the offline build.
import {run} from "./browser.mjs";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
const dir=path.resolve("qa/carry/inbox");
const out=path.resolve("qa/field-review");
fs.mkdirSync(out,{recursive:true});
const read=k=>JSON.parse(fs.readFileSync(path.join(dir,k+".json")));
await run(async page=>{
  const id=k=>page.locator("#"+k);
  page.setDefaultTimeout(90000);
  await id("pairInput").setInputFiles(["old","new"].map(k=>path.join(dir,k+".pdf")));
  await id("autoSafe").check();
  await id("start").click();await id("work").waitFor();
  const n=await id("trackN").innerText();
  const pending=await page.locator("#list [data-row]").count();
  const truth=read("truth");
  let edits=0;
  for(const [k,t] of Object.entries(truth)){
    if(!["negation","duration"].includes(t.class))continue;
    const i=Number(k.split("-")[1])-1;
    await page.locator('#list [data-row="'+i+'"]').click();
    const loc=s=>page.locator("#focus "+s);
    const duration=t.class==="duration";
    assert.equal(await loc(".note p").first().textContent(),k);
    assert.equal(await loc(".readLabel h2").textContent(),"前后文有改动");
    assert.doesNotMatch(await loc(".new .excerpt").textContent(),/Archive Retain|Review The/);
    assert.match(await loc(".new .excerpt").textContent(),duration?/90 days/:/must not check/);
    assert.match(await loc(".new .excerpt mark").first().textContent(),duration?/90/:/not/);
    assert.equal((await loc(".new .excerpt u").innerText()).trim(),duration?"signed checklist":"sample report");
    assert.match(await loc('[data-alt="0"]').textContent(),new RegExp("第 "+(t.page+1)+" 页"));
    assert.equal(await loc('[data-alt="0"]').getAttribute("aria-pressed"),"true");
    assert.ok(await id("keep").isVisible());
    if(edits<2){
      for(const width of [375,1366]){
        await page.setViewportSize({width,height:876});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.mouse.move(3,3);
        await page.screenshot({path:path.join(out,t.class+"-"+width+".png"),fullPage:true,animations:"disabled"});
      }
    }
    edits++;
  }
  assert.equal(edits,10);
  assert.equal(await id("trackN").innerText(),n);
  assert.equal(await page.locator("#list [data-row]").count(),pending);
  console.log(edits,"changed phrases correctly previewed. No automatic writes for these marks.");
},{qa:false,width:1366,height:876});
