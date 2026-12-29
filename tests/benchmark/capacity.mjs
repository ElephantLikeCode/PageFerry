// Exact release build. Drive the two file controls and the normal download.
// No engine hook, source selection or target key is available in this page.
import {chromium} from 'playwright';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [app,a,b,out,metrics]=process.argv.slice(2);
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||'chrome',headless:true});
const ctx=await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:970},locale:"zh-CN"});
const page=await ctx.newPage(),errors=[];
let network=0,timer;
ctx.on("request", r=>{if(/^https?:/i.test(r.url()))network++});
page.on("pageerror",e=>errors.push(e.message.slice(0,90)));
try{
  page.setDefaultTimeout(1200000);
  await page.goto(pathToFileURL(app).href);
  const field=x=>page.locator("#"+x);
  const begin=Date.now();
  await field("pairInput").setInputFiles([a,b]);
  await field("autoSafe").check();
  await field("start").click();
  let current="";
  timer=setInterval(async()=>{
    try{
      const step=await field("stageDetail").textContent({timeout:4000});
      if(step&&step!==current)console.log(Math.round((Date.now()-begin)/1000),step);
      current=step;
    }catch{}
  },13000);
  await field('work').or(field('formError')).filter({visible:true}).first().waitFor();
  if(await field('formError').isVisible())throw Error((await field('formError').textContent()).slice(0,220));
  const scan_ms=Date.now()-begin;
  clearInterval(timer);
  const total=Number(await field('total').innerText()),written=Number(await field('trackN').innerText());
  console.log("ready",total,written,scan_ms,errors.length);
  assert.ok(written<=total);
  if(written){
    await field('exportBtn').click();
    const event=page.waitForEvent("download");
    await field('savePDF').click();
    await(await event).saveAs(out);
  }
  const stats={scan_ms,total,written,overall_ms:Date.now()-begin,network,errors:errors.length,app:'release'};
  fs.writeFileSync(metrics,JSON.stringify(stats));
  console.log(stats);
  assert.equal(network,0);assert.deepEqual(errors,[]);
}finally{clearInterval(timer);await browser.close()}
