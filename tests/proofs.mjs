import {run} from "./browser.mjs";
import path from "node:path";
import assert from "node:assert/strict";
await run(async page=>{
  const get=id=>page.locator("#"+id),tap=id=>get(id).click();
  await get("pairInput").setInputFiles(["old","new"].map(s=>path.resolve("qa/proof-sheets/"+s+".pdf")));
  await tap("start");await get("work").waitFor();
  assert.equal(await page.locator("[data-row]").count(),2);
  await page.locator('[data-row="0"]').click();
  assert.equal((await page.locator(".new .excerpt").innerText()).replace(/\s/g,""),"请提前预约，并携带纸质凭证。");
  assert.ok(await page.locator('[data-row="0"] .badge.review').isVisible());
  await tap("keep");await tap("batch");await tap("applyBatch");
  assert.equal(await get("trackN").textContent(),"2");
  await tap("exportBtn");const d=page.waitForEvent("download");await tap("savePDF");
  await (await d).saveAs(path.resolve("qa/proof-sheets/pageferry.pdf"));
  console.log("Saved both cross-line proof sheets via the offline page.");
},{qa:false,width:1366,height:814});
