import fs from 'node:fs';
import path from 'node:path';
import {createRequire}from "node:module";
import {fileURLToPath,pathToFileURL}from "node:url";
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),dist=path.resolve(process.argv[2]||"dist/PageFerry-Reader.html"),
dir=path.join(root,"qa",process.argv[3]||"harbour");
fs.mkdirSync(dir,{recursive:true});
const app=await chromium.launch({headless:true,channel:'chrome'});
const errors=[];
try{
 for(const width of [1360,375,320,768,1024]){
  const page=await app.newPage({offline:true,viewport:{width,height:width===320?568:width===768?1024:width<=375?812:880}});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push('network')});
  const $=id=>page.locator("#"+id);
  const check=async name=>{
    const issues=await page.evaluate(()=>[...document.querySelectorAll("html,body,#modal,#modalContent,#readingPairs,.editionColumns,.editionColumns p,#modalActions,#work,.folioNote,.specimen,.variant,blockquote,#coverCopy,#focus")].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id,e.className,e.clientWidth,e.scrollWidth]));
    if(issues.length)console.log(width,name,issues);
    assert.deepEqual(issues,[]);
    assert.deepEqual(errors,[]);
    if(!process.argv.includes("--quiet"))await page.screenshot({path:path.join(dir,width+"-"+name+".png"),fullPage:name==="home"});
  };
  page.setDefaultTimeout(7300);
  try{
    await page.goto(pathToFileURL(dist).href);
    await page.evaluate(()=>document.fonts.ready);
    await check("home");
    if(width===768)await page.goto(pathToFileURL(dist).href+"#harbour");
    else if((await $("paperDemo").innerText()).includes("潮汐簿"))await $("paperDemo").click();
    else {
      // The short study now occupies the cover. Use the catalogue to open the same five-note case.
      await $("moreSamples").click();
      await page.locator(".sampleContents button").filter({hasText:"潮汐簿"}).click();
    }
    await $("work").waitFor({timeout:22000});
    await $("readingPairs").waitFor();
    await check("bank");
    assert.equal(+await $("total").textContent(),5);
    const before=+await $("trackN").textContent();
    console.log(width,"notes",before,await $("modalHeading").innerText());
    assert.match(await $("modalHeading").innerText(),/图 3/);
    assert.deepEqual(await page.locator("#readingPairs mark").allInnerTexts(),["southern","northern"]);
    await $("nextReading").click();await check("phrase");
    assert.match(await $("modalHeading").innerText(),/摘要/);
    assert.deepEqual((await page.locator("#readingPairs mark").allInnerTexts()).slice(0,2),["makes it clear","does not establish"]);
    await $("nextReading").click();await check("wrap");
    assert.match(await $("modalHeading").innerText(),/图 2/);
    assert.match(await $("readingPairs").innerText(),/obser-↵vations/);
    await $("nextReading").click();await $("editionBack").click();
    await check("reader");
    assert.equal(+await $("trackN").textContent(),before);
    await $("overview").click();await page.locator('#indexFilters [data-slice="caption"]').click();
    assert.equal(await page.locator("#indexRows [data-jump]").count(),2);
    await check("index");
    await page.locator('#indexFilters [data-slice="abstractEdit"]').click();
    assert.equal(await page.locator("#indexRows [data-jump]").count(),1);
    await page.locator('#indexRows [data-jump]').click();
    await $("readComparison").click();
    assert.match(await $("modalHeading").innerText(),/摘要/);
    await page.keyboard.press("Escape");await $("modal").waitFor({state:"hidden"});
    assert.equal(+await $("trackN").textContent(),before);
    assert.deepEqual(errors,[]);
  }catch(e){await page.screenshot({path:path.join(dir,width+"-failure.png")});console.log("FAIL",errors);throw e}
  finally{await page.close()}
 }
}finally{await app.close()}
