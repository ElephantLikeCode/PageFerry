// Optional local integration check. Only the public/synthetic test fixture
// is used. Simulate a reviewer approving exactly the 12 reassignment cases.
import {run} from "../tests/browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=process.env.PF_AUDIT;
const fixture=JSON.parse(fs.readFileSync(path.join(root,"fixtures/unseen.json")));
const which=fixture.rows.filter(r=>r.group==="fresh-rewrite").map(r=>r.old-1);
assert.equal(which.length,12);
await run(async page=>{
 await page.locator("#fileA").setInputFiles(path.resolve(root,fixture.old));
 await page.locator("#fileB").setInputFiles(path.resolve(root,fixture.new));
 await page.locator("#start").click();
 await page.locator("#work").waitFor();
 assert.equal(await page.locator("#trackN").innerText(),"0");
 for(const [j,k] of which.entries()){
   await page.locator('[data-row="'+k+'"]').click();
   assert.ok(await page.locator(".listItem.active .badge.changed,.listItem.active .badge.review").count());
   assert.ok((await page.locator("[data-alt]").count())>=2);
   if(j===0||j===4){
     await page.locator("#passageView").click();
     await page.waitForFunction(()=>document.querySelector("#canvasnew")?.width>300);
     await page.waitForTimeout(250);
     await page.screenshot({path:"qa/test-rewrite-"+j+".png"});
   }
   await page.locator("#keep").click();
   assert.equal(await page.locator("#trackN").innerText(),String(j+1));
 }
 await page.locator("#exportBtn").click();
 const down=page.waitForEvent("download");
 await page.locator("#savePDF").click();
 await (await down).saveAs(path.resolve("qa/only-twelve.pdf"));
 console.log("Selected exactly 12 changed choices through the normal offline reader.");
},{qa:false,width:1360,height:865});
