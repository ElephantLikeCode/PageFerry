// Benchmark only. The default run accepts preselected locations with no
// answer key. Only the explicit synthetic form review (--correct inbox)
// uses reference page numbers. Neither mode writes to the original files.
import {run,appPath} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const opts=process.argv.slice(2);
const more=opts.includes("--first");
const names=opts.filter(k=>k!=="--first"&&k!=="--correct");
const informed=opts.includes("--correct");
assert.ok(!(more&&informed),"Run the two review policies separately.");
const output=informed?"qa/ideal":more?"qa/first-choice":"qa/pending";
if(!names.length)names.push("inbox");
await run(async page=>{
  const el=id=>page.locator("#"+id),tap=id=>el(id).click();
  page.setDefaultTimeout(120000);
  page.on("dialog",d=>d.accept());
  for(const name of names){
    assert.ok(["inbox","fresh","library","middle"].includes(name));
    const dir=path.resolve("qa/carry",name);
    const dest=path.resolve(output,name);
    fs.mkdirSync(dest,{recursive:true});
    await page.goto(appPath(false));
    await el("pairInput").setInputFiles(["old.pdf","new.pdf"].map(p=>path.join(dir,p)));
    await el("autoSafe").check();
    await tap("start");
    await el("work").waitFor();
    const total=Number(await el("total").textContent());
    const batch=Number(await el("trackN").textContent());
    const pending=await page.locator("#list [data-row]").evaluateAll(rows=>rows.map(li=>li.dataset.row));
    assert.equal(total-batch,pending.length);
    if(await el("textView").isVisible())await tap("textView");
    // Optional second run. The public book pairs have a reference range for
    // every item. For the synthetic forms use the key ONLY to skip known
    // deletions and twins, as in a reviewer checking whether a mark applies.
    if(informed)assert.equal(name,"inbox");
    const synthetic=(more||informed)&&name==="inbox"?JSON.parse(fs.readFileSync(path.join(dir,"truth.json"))):null;
    const actions={};
    for(const j of pending){
      await page.locator('#list [data-row="'+j+'"]').click();
      const label=await page.locator(".note p").first().textContent();
      assert.ok(!(label in actions),label);
      const skip=synthetic && synthetic[label].page===null;
      if(informed&&!skip&&!await el("keep").isVisible()){
        const target=synthetic[label],n=target.page+1;
        assert.ok(["negation","duration"].includes(target.class));
        const needle=target.class==="negation"?"sample report":"signed checklist";
        const choices=await page.locator("[data-alt]").allTextContents();
        console.log(label,n,choices.map(v=>v.split(" · ")[0]));
        await tap("findEmpty");
        await el("needle").fill(needle);
        await tap("runSearch");
        const hit=page.locator("#hits button").filter({has:page.getByText("第 "+n+" 页",{exact:true})});
        assert.equal(await hit.count(),1);
        await hit.click();
        await tap("usePick");
      }
      if(more&&!skip&&!await el("keep").isVisible() && await page.locator('[data-alt="0"]').count()){
        await page.locator('[data-alt="0"]').click();
      }
      actions[label]=skip?"unselected":await el("keep").isVisible()?"confirm":"unselected";
      if(actions[label]==="confirm")await tap("keep");
    }
    const accepted=Number(await el("trackN").textContent());
    assert.equal(accepted,batch+Object.values(actions).filter(v=>v==="confirm").length);
    await tap("exportBtn");
    const d=page.waitForEvent("download");
    await tap("savePDF");
    await (await d).saveAs(path.join(dest,informed?"corrected.pdf":"suggested.pdf"));
    await el("again").waitFor();
    await tap("modalX");
    fs.writeFileSync(path.join(dest,"actions.json"),JSON.stringify(actions,null,2));
    console.log(name,{total,batch,accepted});
  }
},{qa:false,width:1440,height:900});
