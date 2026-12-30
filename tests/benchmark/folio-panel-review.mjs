// Run with the two prepared study folders as positional arguments.
// This checks the visible filters. The separate PDF readback supplies
// the placement grades. No note body, filename or excerpt is logged.
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {chromium} from "playwright";

const root=new URL("../../",import.meta.url);
const json=file=>JSON.parse(fs.readFileSync(file));
const sha=data=>createHash("sha256").update(data).digest("hex");
const digest=file=>sha(fs.readFileSync(file));
const study=json(new URL("docs/folio/revisions.json",root));
const report=json(new URL("docs/folio/panels.json",root));
assert.equal(digest(new URL("docs/folio/revisions.json",root)),report.study);
const [acl,elife,option]=process.argv.slice(2);
if(!acl||!elife||(option&&option!=="--release")){
  throw Error("Provide the ACL and eLife study folders and optionally --release.");
}
const html=new URL("dist/"+(option?"reader":"current")+"/PageFerry-Folio.html",root);
const reader=option?json(new URL("tests/benchmark/folio-window-lock.json",root)).reader:report.reader;
assert.equal(digest(html),reader);
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
let context,page,total=0;
try{
  for(const arm of Object.values(study.arms))for(const p of arm.papers){
    const k=p.key;
    assert(/^f[wx]\d\d$/.test(k));
    const folder=path.join(k.startsWith("fw")?acl:elife,"pairs",k);
    const lock=json(path.join(folder,"lock.json"));
    const files=["old.pdf","new.pdf"].map(name=>path.join(folder,name));
    assert.equal(lock.personal,false);
    assert.equal(lock.n,p.kinds.length);
    assert.deepEqual(files.map(digest),lock.input_sha256);
    assert.equal(sha(lock.input_sha256.join("")),p.inputs,k);
    if(!context||total%7===0){
      await context?.close();
      context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1280,height:904}});
      page=await context.newPage();
      context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
      page.on("pageerror",()=>errors.push("script error"));
      page.setDefaultTimeout(120000);
    }
    const $=key=>page.locator("#"+key);
    await page.goto(html.href+"?paper="+k);
    await $("fileA").setInputFiles(files[0]);
    await $("fileB").setInputFiles(files[1]);
    await $("autoSafe").check();
    await $("start").click();
    await $("work").waitFor();
    const before=await $("autoCount").innerText();
    await $("overview").click();
    const list=async name=>{
      const group=page.locator('button[data-slice="'+name+'"]');
      if(!await group.count())return [];
      await group.click();
      const numbers=[];
      for(let turn=0;turn<10;turn++){
        const cells=page.locator("#indexRows [data-jump]");
        numbers.push(...await cells.evaluateAll(a=>a.map(row=>1+Number(row.dataset.jump))));
        if(!await $("nextSet").count()||await $("nextSet").isDisabled())break;
        await $("nextSet").click();
      }
      assert.equal(numbers.length,new Set(numbers).size);
      assert.equal(numbers.length,Number((await group.innerText()).match(/\d+/)[0]));
      return numbers.sort((a,b)=>a-b);
    };
    const [auto,places,repeat]=report.rows[k];
    assert.equal(Number(before.match(/自动迁移 (\d+)/)?.[1]??0),auto,k);
    assert.deepEqual(await list("places"),places,k);
    assert.deepEqual(await list("repeats"),repeat,k);
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    assert.equal(before,await $("autoCount").innerText());
    assert.deepEqual(errors,[]);
    console.log(++total,k,auto,places.length,repeat.length);
  }
  assert.equal(total,report.totals.pairs);
  console.log("Verified",total,"offline pairs",reader);
}finally{await browser.close()}
