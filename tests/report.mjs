// Exercise the offline report as a file, including every embedded download.
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const dir=path.resolve(process.argv[2]||"dist");
const report=pathToFileURL(path.join(dir,"PageFerry-review-02.html")).href;
const channel=process.env.PAGEFERRY_BROWSER||"chrome";
const browser=await chromium.launch({channel,headless:true});
const issues=[],dest="qa/report-02";
fs.mkdirSync(dest,{recursive:true});
try{
  const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1440,height:900},acceptDownloads:true});
  const page=await ctx.newPage();page.setDefaultTimeout(10000);
  page.on("pageerror",e=>issues.push(e.message));
  page.on("console",m=>{if(m.type()==="error")issues.push(m.text().slice(0,150))});
  ctx.on("request",r=>{if(/^https?:/i.test(r.url()))issues.push(r.url())});
  const q=k=>page.locator("#"+k), click=(id,key)=>page.locator("#"+id+" [data-val='"+key+"']").click();
  const shot=async name=>page.screenshot({path:dest+"/"+name+".png",animations:"disabled"});
  const ready=async()=>page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).filter(i=>i.hasAttribute("src")).map(i=>i.decode()));
  });
  const overflow=async()=>{
    const s=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...Array.from(document.querySelectorAll("section,main,header,nav,.proofs figure,th,td,.mode,footer")).filter(e=>e.scrollWidth>e.clientWidth+1).map(x=>[x.nodeName,x.innerText.slice(0,22),x.scrollWidth,x.clientWidth])]);
    assert.ok(s[1]<=s[0]&&s.length===2,JSON.stringify(s));
  };
  await page.goto(report);await ready();await shot("desktop");
  assert.match(await q("screens").innerText(),/400 条标记/);
  assert.match(await q("nReference").innerText(),/37/);await click("language","1");await ready();
  assert.match(await q("nReference").innerText(),/79/);assert.match(await q("approved").innerText(),/批量/);
  await click("language","0");
  for(const width of [1440,1280,1024,851,820,720,650,600,430,390,360,320]){
    await page.setViewportSize({width,height:width<=430?844:800});
    await click("grouping","books");
    assert.equal(await page.locator("#manualRows tr").count(),9);
    await overflow();
    if(width===390){
      await page.evaluate(()=>scrollTo(0,0));await shot("phone");
      await q("results").scrollIntoViewIfNeeded();await q("results").evaluate(e=>e.scrollIntoView());await shot("phone-table");
    }
    await click("grouping","lines");await overflow();
    assert.equal(await page.locator("#manualRows tr").count(),3);
    assert.match(await page.locator("#manualRows .total").innerText(),/255\s+1\s+133\s+123/);
    if(width===1280||width===320||width===390){
      for(const key of ["home","laptop","mobile","mobile-home","inventory","report"]){
        await click("chooseScreen",key);
        for(const v of [0,1]){
          await click("chooseVersion",v);
          await ready();await overflow();
          const img=fs.readFileSync("docs/images/"+(v?"":"v01-")+key+".png");
          const found=await q("screenImage").getAttribute("src");
          assert.ok(img.equals(Buffer.from(found.split(",")[1],"base64")));
        }
      }
      await click("chooseScreen",width<500?"mobile":"laptop");
      await q("screens").evaluate(e=>e.scrollIntoView());await shot("compare-"+width);
      await q("show").click();await q("viewer").waitFor();await ready();
      if(width===320)await page.keyboard.press("Escape");else await q("closeViewer").click();
      assert.equal(await q("viewer").isVisible(),false);
    }
  }
  await page.setViewportSize({width:1280,height:820});
  await page.reload();await ready();
  assert.equal(await q("paperOld").evaluate(e=>e.naturalWidth),1280);
  assert.equal(await q("paperNew").evaluate(e=>e.naturalWidth),1280);
  for(const item of ["old","new","pageferry","maforn","dataFile"]){
    const data=item==="dataFile",file=data?"docs/comparison.data.json":"docs/proofs/"+item+".pdf";
    const downloading=page.waitForEvent("download");
    await (data?q(item):page.locator("a[data-doc='"+item+"']")).click();
    const download=await downloading;
    assert.equal(await download.failure(),null);
    const got=fs.readFileSync(await download.path()),wanted=fs.readFileSync(file);
    if(data)assert.deepEqual(JSON.parse(got),JSON.parse(wanted));
    else assert.ok(got.equals(wanted),item);
  }
  await page.pdf({path:dest+"/paper.pdf",printBackground:true,format:"A4",margin:{top:"15mm",bottom:"15mm"}});
  await page.locator('header a[href="PageFerry.html"]').click();await q("deskDemo").waitFor();
  assert.equal(await page.evaluate(()=>!!window.testing),false);
  assert.deepEqual(issues,[]);
  console.log(channel,"offline report checked at 12 widths, 12 screens, comparison tables, proof PDFs, summary data and app navigation.");
}finally{await browser.close()}
