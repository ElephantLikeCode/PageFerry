// No answer key or hints are exposed to the app. Use the real file controls,
// read the actual saved PDF in carry.py and check undo on the live interface.
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const root=path.resolve("qa/carry");
const ref=process.argv.indexOf("--previous");
const current=ref<0;
const stem=current?"current":"previous";
const file=current?"dist/PageFerry.html":process.argv[ref+1];
const hash=createHash("sha256").update(fs.readFileSync(file)).digest("hex");
if(!current)assert.equal(hash,JSON.parse(fs.readFileSync("docs/review03.json")).app_sha256);
const small=process.argv.includes("--mobile");
const directories=fs.readdirSync(root).filter(k=>fs.existsSync(path.join(root,k,"old.pdf"))&&(!process.argv.includes("--headers")||k.startsWith("header-"))&&(!process.argv.includes("--library")||k==="library")&&(!process.argv.includes("--middle")||k==="middle")&&(!process.argv.includes("--fresh")||k==="fresh")&&
  (!small||["inbox","guard"].includes(k))).sort((a,b)=>Number(b==="inbox")-Number(a==="inbox"));
await run(async page=>{
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(120000);
  const loc=id=>page.locator("#"+id),click=id=>loc(id).click(),num=async id=>Number(await loc(id).textContent());
  for(const name of directories){
    const dir=path.join(root,name),out=path.join(dir,stem+".pdf");
    await page.goto(pathToFileURL(path.resolve(file)).href);
    if(current)assert.ok(!await loc("autoOption").isVisible());
    await loc("pairInput").setInputFiles(["old","new"].map(id=>path.join(dir,id+".pdf")));
    if(current){
      await loc("autoOption").waitFor();
      assert.ok(!await loc("autoSafe").isChecked());
      await loc("autoSafe").check();
    }
    const start=Date.now();
    await click("start");await loc("work").waitFor();
    const total=await num("total");
    const pending=await page.locator("#list [data-row]").count();
    if(!current&&await loc("batch").isVisible()){await click("batch");await click("applyBatch")}
    const written=await num("trackN");
    const ms=Date.now()-start;
    if(current){
      assert.ok(!await loc("batch").isVisible());
      assert.equal(pending,total===written?total:total-written);
      if(written&&written!==total)assert.equal(await page.locator("#list .badge.keep").count(),0);
      assert.ok(!await page.locator("#modal[open]").count());
      if(small){
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
        await page.screenshot({path:path.join(dir,"mobile.png")});
      }
    }
    if(!small){
      if(written){
        await click("exportBtn");const download=page.waitForEvent("download");
        await click("savePDF");await (await download).saveAs(out);await loc("again").waitFor();
        await click("modalX");
      }else if(fs.existsSync(out)){
        // Never judge an old PDF as a fresh export.
        fs.renameSync(out,out+".prior-"+Date.now());
      }
      fs.writeFileSync(path.join(dir,stem+".json"),JSON.stringify({total,written,ms,hash}));
    }
    if(current&&name==="inbox"){
      await page.screenshot({path:path.join(dir,small?"small.png":"wide.png")});
      assert.equal(total,360);
      assert.ok(written>0&&written<total);
      await click("undo");assert.equal(await num("trackN"),0);
      assert.equal(await page.locator("#list [data-row]").count(),360);
    }
    console.log(name,stem,{written,total,ms});
  }
},{qa:false,...(small?{width:390,height:844}:{width:1440,height:920})});
