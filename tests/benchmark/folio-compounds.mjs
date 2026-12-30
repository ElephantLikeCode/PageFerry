// Explicit, manual "find old selection" action. Do not read any answers.
// If exactly one result is offered, click it, confirm, and download.
// Multiple readings are counted, never disambiguated with the reference.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {strict as assert} from "node:assert";
import {pathToFileURL,fileURLToPath} from "node:url";
import {chromium} from "playwright";

const root=fileURLToPath(new URL("../../",import.meta.url));
const [study,out,mode]=process.argv.slice(2);
assert(mode===undefined||mode==="--tips");
// Optional second pass. Only the private folder retains the displayed words.
const tipsOnly=mode==="--tips";
assert(study&&out);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const signature=file=>sha(fs.readFileSync(file));
const outside=path.relative(fs.realpathSync(root),fs.realpathSync(path.dirname(path.resolve(out))));
assert(outside===".."||outside.startsWith(".."+path.sep)||path.isAbsolute(outside));
const index=path.join(study,"windows.json");
const supplemental=signature(index)==="4907408d63e4dceea2f6aab9b3a8118bae38077b3ef913dd991df3c5587fbdd4";
if(!supplemental)assert.equal(signature(index),"55fa4b45e5cb8ef3d2635324dda2a4ff2ddff54200640ce26b12f819784f04a8");
const ids=supplemental?/^f[vwx][0-9]{2}$/:/^fy[0-9]{2}[DK][1-9]$/;
const cases=JSON.parse(fs.readFileSync(index));
const readerFiles=[["paired","PageFerry-Paired.html"],["current","index.html"]];
const readers=Object.fromEntries(readerFiles.map(([key,file])=>[key,signature(path.join(root,"dist",file))]));
assert.equal(readers.paired,"5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5");
assert.equal(readers.current,"8606b220a853416a69212a76a57e8de0ed9bf842a74f678711f548cf96d44cf8");
fs.mkdirSync(out);
const save=(file,record)=>fs.writeFileSync(path.join(out,file),JSON.stringify(record)+"\n",{flag:"wx"});
save("study.json",{inputs:signature(index),readers});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
let count=0;
try{
  for(const [key,plan] of Object.entries(cases)){
    assert(ids.test(key));
    if(plan.status!=="ok")continue;
    const files=["old.pdf","new.pdf"].map(name=>path.join(study,"quotes",key,name));
    assert.deepEqual(files.map(signature),plan.inputs);
    const report={inputs:plan.inputs};
    const order=++count%2?readerFiles:readerFiles.slice().reverse();
    for(const [label,which] of tipsOnly?readerFiles.slice(1):order){
      const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1360,height:865}});
      ctx.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("network")});
      const page=await ctx.newPage(),$=id=>page.locator("#"+id);
      page.on("pageerror",()=>errors.push("script error"));
      page.setDefaultTimeout(90000);
      const row={available:false,hits:0,mixed:0,explained:0};
      await page.goto(pathToFileURL(path.join(root,"dist",which)).href);
      await $("fileA").setInputFiles(files[0]);
      await $("fileB").setInputFiles(files[1]);
      assert(!await $("autoSafe").isChecked());
      await $("start").click();
      await $("work").waitFor();
      assert.equal(await $("trackN").textContent(),"0");
      const trigger=page.locator("#findAnother:visible,#findEmpty:visible");
      if(await trigger.count()&&await trigger.isEnabled()){
        row.entry=await trigger.getAttribute("id");
        await trigger.click();
        await $("needle").waitFor();
        if(await $("findSource").isVisible()&&await $("findSource").isEnabled()){
          row.available=true;
          await $("findSource").click();
          const hits=page.locator("#hits [data-quote-hit]");
          row.hits=await hits.count();
          row.explained=await hits.locator(".breakReading").count();
          row.mixed=await hits.locator("b").filter({hasText:"断词和连字符"}).count();
          assert(await $("usePick").isDisabled());
          if(tipsOnly)row.tips=await hits.locator(".breakReading").allTextContents();
          else if(row.hits===1){
            await hits.first().click();
            await page.waitForFunction(()=>!document.querySelector("#usePick").disabled);
            await $("usePick").click();
            assert.equal(await $("trackN").textContent(),"0");
            await $("keep").click();
            await $("exportBtn").click();
            const offer=page.waitForEvent("download");
            await $("savePDF").click();
            const copy=path.join(out,key+"-"+label+".pdf");
            await(await offer).saveAs(copy);
            row.output=signature(copy);
          }
        }
      }
      report[label]=row;
      await ctx.close();
      assert.deepEqual(errors,[]);
    }
    save(key+".json",report);
    console.log(key,report.paired?.hits??"-",report.current.hits,report.current.mixed,report.current.explained);
  }
}finally{await browser.close()}
assert.equal(count,supplemental?17:19);
