// Drive the real downloadable page without access to XML, scores, notes
// outside the PDF or target pages. Each pass uses a fresh offline context.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
import {readList} from "./folio-open-list.mjs";

const folder=path.resolve(process.env.PF_LAB);
const root=fileURLToPath(new URL("../../",import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const sha=p=>createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const current="864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb";
const former="33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe";
const fresh="4c7d0112199e1e7c16c2b39e2be68d60b6ef839d94f374bc23a4eeeb4e28ff87";
const pilot="2d4f087b55753a6ece9cd459451d90326e3b1e225ddfc6a1db90fc80bfc59c64";
const initial="ccf77cda6d94d510323c38095dafea1ae58de7a54d11a3ad70c362005fa2f736";
const previous=process.argv.includes("--previous");
const staged=process.argv.includes("--staged");
const checkpoint=previous?former:current;
const site=path.join(root,previous?"qa/PageFerry-Voices.html":staged?"qa/Chapter-desk.html":"dist/index.html");
const ready=read(path.join(folder,"ready.json"));
const [prefix,plan]=ready.plan===initial?["gu",initial]:ready.plan===pilot?["hr",pilot]:["jc",fresh];
assert.equal(ready.plan,plan);
if(prefix!=="gu")assert.equal(sha(path.join(folder,"plan.json")),plan);
assert.equal(Object.keys(ready.records).length,72);
if(previous)assert.equal(prefix,"jc");
const arm=previous?"voices":"chapters";
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});

async function optional(page,exportTo,initialCount,n){
  const $=id=>page.locator("#"+id);
  assert.equal(Number(await $("trackN").textContent()),initialCount);
  if(initialCount){
    await $("again").waitFor();await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
  }
  const eligible=Array(n).fill(".");
  const details={eligible:"",clicks:0};
  const click=async el=>{await el.click();details.clicks++};
  await click($("overview"));
  await $("indexRows").waitFor();
  if(await $("chapterOpen").count()){
    await click($("chapterOpen"));
    await $("chapterRange").waitFor();
    // One grouped choice per page, even if it has only one checkbox.
    // Never confirm a weaker suggestion or a disabled item.
    let added=0;
    for(let section=0;section<=Math.ceil(n/12);section++){
      const boxes=$("chapterRows").locator("[data-select]");
      const lines=$("chapterRows").locator("[data-open]");
      const ids=await lines.evaluateAll(items=>items.map(e=>Number(e.dataset.open)));
      assert(ids.length&&ids.length<=12);
      for(const i of ids){
        assert(i>=0&&i<n&&eligible[i]===".");eligible[i]="r";
      }
      if(await boxes.count()){
        assert.equal(await $("chapterRows").locator("input:checked").count(),0);
        await click($("chapterToggle"));
        assert.equal(await $("chapterRows").locator("input:checked").count(),await boxes.count());
        const marks=await boxes.evaluateAll(items=>items.map(e=>Number(e.dataset.select)));
        for(const i of marks){
          assert(ids.includes(i)&&eligible[i]==="r");eligible[i]="g";added++;
        }
      }
      if(!await $("chapterNext").count()||!await $("chapterNext").isEnabled())break;
      await click($("chapterNext"));
    }
    if(added>0){
      await click($("chapterSave"));
      await $("modal").waitFor({state:"hidden"});
      assert.equal(Number(await $("trackN").textContent()),initialCount+added);
      await $("exportBtn").click();
      const job=page.waitForEvent("download",{timeout:90000});
      await $("savePDF").click();
      await (await job).saveAs(exportTo);
      await $("again").waitFor();
      await page.keyboard.press("Escape");
      await $("modal").waitFor({state:"hidden"});
      await $("undo").click();
      assert.equal(Number(await $("trackN").textContent()),initialCount);
    }
  }
  details.eligible=eligible.join("");
  return details;
}

try{
  for(const [id,t]of Object.entries(ready.records)){
    if(t.status!=="ok")continue;
    assert(id.startsWith(prefix)&&/^[a-z]{2}[0-9]{2}$/.test(id));
    const src=path.join(folder,"pairs",id),lock=path.join(src,"lock.json");
    const pair=read(lock);
    assert.equal(sha(lock),t.lock);assert.equal(pair.personal,false);
    const pdf=["old.pdf","new.pdf"].map(n=>path.join(src,n));
    assert.deepEqual(pdf.map(sha),[pair.outputs["old.pdf"],pair.outputs["new.pdf"]]);
    const out=path.join(folder,"outputs",arm,id);
    const tag=path.join(out,"run.json");
    if(!fs.existsSync(tag)){
      assert.equal(sha(site),checkpoint);
      const tmp=path.join(folder,"attempts",arm+"-"+id+"-"+Date.now());
      fs.mkdirSync(tmp,{recursive:true});
      console.log(id,"open",t.n);
      try{
        const raw=path.join(tmp,"site.pdf"),group=path.join(tmp,"group.pdf");
        const visitor=previous?null:(page,kept)=>optional(page,group,kept,t.n);
        const rec=await readList(browser,site,pdf,t.n,raw,visitor);
        const outputs={};
        if(rec.kept)outputs["site.pdf"]=sha(raw);
        if(!previous&&rec.extra.eligible.includes("g"))outputs["group.pdf"]=sha(group);
        const state={site:checkpoint,plan,lock:t.lock,outputs,rec};
        fs.writeFileSync(path.join(tmp,"run.json"),JSON.stringify(state),{flag:"wx"});
        fs.mkdirSync(path.dirname(out),{recursive:true});
        assert(!fs.existsSync(out));fs.renameSync(tmp,out);
      }catch(error){
        fs.writeFileSync(path.join(tmp,"error.txt"),String(error).slice(0,500),{flag:"wx"});
        throw error;
      }
    }
    const state=read(tag);
    assert.equal(state.site,checkpoint);assert.equal(state.plan,plan);assert.equal(state.lock,t.lock);
    for(const [n,h]of Object.entries(state.outputs)){
      assert(n==="site.pdf"||n==="group.pdf");assert.equal(sha(path.join(out,n)),h);
    }
    console.log(id,t.n,state.rec.kept,state.rec.extra?.eligible||"-");
  }
}finally{await browser.close()}
