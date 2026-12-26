// Never give the reviewer the answer key. The first-proposal run is a
// separate, deliberately indiscriminate stress test for the suggestions.
import {run} from "./browser.mjs";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const prose=process.argv.includes("--prose");
const legacyIndex=process.argv.indexOf("--legacy");
const legacy=legacyIndex<0?null:process.argv[legacyIndex+1];
if(legacyIndex>=0)assert.ok(legacy&&fs.statSync(legacy).isFile());
const source=path.join("qa",prose?(process.env.PF_PROSE||"prose"):(process.env.PF_EDITIONS||"editions"));
const folder=legacy?path.join("qa",prose?"legacy-prose":"legacy-editions"):source;
const groups=prose?["howto-argparse","howto-curses","howto-gdb_helpers","howto-ipaddress","howto-sockets","howto-sorting","howto-urllib2","installing"]:["polish","preface","wrap","repeated","changed","removed"];
await run(async page=>{
  if(legacy)await page.goto(pathToFileURL(path.resolve(legacy)).href);
  const loc=id=>page.locator("#"+id),tap=id=>loc(id).click();
  async function save(file){
    await tap("exportBtn");
    const d=page.waitForEvent("download");
    await tap("savePDF");await (await d).saveAs(path.resolve(file));await loc("again").waitFor();
    await tap("modalX");
  }
  async function reset(){
    await tap("restart");
    if(await page.locator("#modal[open]").count())await page.locator("#modalActions .danger").click();
    await loc("home").waitFor();
  }
  for(const key of groups){
    const dir=path.join(folder,key);
    if(legacy){
      assert.notEqual(path.resolve(source),path.resolve(folder));
      fs.mkdirSync(dir,{recursive:true});
      for(const name of ["old.pdf","new.pdf","truth.json"]){
        fs.copyFileSync(path.join(source,key,name),path.join(dir,name));
      }
      await loc("fileA").setInputFiles(path.resolve(dir,"old.pdf"));
      await loc("fileB").setInputFiles(path.resolve(dir,"new.pdf"));
    }else await loc("pairInput").setInputFiles(["old.pdf","new.pdf"].map(s=>path.resolve(dir,s)));
    await tap("start");await loc("work").waitFor();if(!legacy)await tap("textView");
    const total=Number(await loc("total").textContent());
    const decisions={};
    if(await loc("batch").isVisible()){
      await tap("batch");await tap("applyBatch");await save(path.join(dir,"batch.pdf"));
    }
    const n=Number(await loc("trackN").textContent());
    for(let i=0;i<total;i++){
      const li=page.locator('[data-row="'+i+'"]');
      await li.click();
      const id=await page.locator(".note p").textContent();
      const written=await li.locator(".badge.keep").count()===1;
      const located=written||await loc("keep").count()===1;
      assert.ok(!Object.hasOwn(decisions,id));
      decisions[id]={written,located};
      if(!written&&located)await tap("keep");
    }
    const proposed=Number(await loc("trackN").textContent());
    if(!legacy&&key==="removed"){
      assert.equal(n,0,"removed passages must never be eligible for a batch");
      assert.equal(proposed,0,"all possible targets are outside the original passage");
      const first=page.locator('[data-row="0"]');
      await first.click();
      assert.equal(await page.locator(".pickAlt[aria-pressed=true]").count(),0);
      await tap("exportBtn");
      const saved=page.waitForEvent("download");await tap("save");
      const state=path.join(dir,"unassigned.json");
      await (await saved).saveAs(path.resolve(state));
      assert.ok(JSON.parse(fs.readFileSync(state)).rows.every(v=>v.to===null));
      await page.locator(".pickAlt").first().click();
      assert.equal(await loc("keep").count(),1,"a reviewer can still select a match");
      await tap("undo");assert.equal(await loc("keep").count(),0);
      await page.locator(".pickAlt").first().click();
      await tap("exportBtn");await loc("sessionFile").setInputFiles(path.resolve(state));await tap("restoreOK");
      assert.equal(await loc("keep").count(),0,"an empty choice survives restore");
    }
    if(key==="changed")assert.equal(n,0,"revisions require individual review");
    if(n&&proposed===n)fs.copyFileSync(path.join(dir,"batch.pdf"),path.join(dir,"first.pdf"));
    if(proposed>n)await save(path.join(dir,"first.pdf"));
    assert.equal(proposed,Object.values(decisions).filter(i=>i.located).length);
    fs.writeFileSync(path.join(dir,"decisions.json"),JSON.stringify(decisions,null,2));
    console.log(key,{total,n,proposed});
    await reset();
  }
},{qa:false,width:1280,height:800});
