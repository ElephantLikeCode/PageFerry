import {run} from "./browser.mjs";
import path from "node:path";
import fs from "node:fs";
await run(async page=>{
 await page.locator("#demo").click();await page.locator("#passageView").click();
 try{await page.waitForSelector("#canvasnew",{timeout:9500})}catch(e){console.log(await page.locator("body").innerText());throw e}
 await page.waitForFunction(()=>document.querySelector("#canvasnew")?.width>300);
 await page.waitForTimeout(240);
 console.log((await page.locator("#work").innerText()).slice(0,480));
 await page.screenshot({path:"qa/work.png"});
 await page.locator('[data-row="1"]').click();await page.waitForTimeout(390);
 await page.screenshot({path:"qa/change.png"});
 await page.locator("#keep").click();
 await page.locator("#batch").click();await page.locator("#applyBatch").click();
 await page.locator("#exportBtn").click();
 const save=page.waitForEvent("download",{timeout:15000});
 await page.locator("#savePDF").click();
 const dl=await save; await dl.saveAs(path.resolve("qa/out-ui.pdf"));
 console.log(dl.suggestedFilename(),fs.statSync("qa/out-ui.pdf").size);
 await page.locator("#modalX").click();
 await page.setViewportSize({width:390,height:844});
 await page.reload();await page.locator("#demo").click();await page.locator("#passageView").click();
 await page.waitForSelector("#canvasnew");await page.waitForTimeout(350);
 await page.screenshot({path:"qa/readingMobile.png",fullPage:true});
},{qa:false});
