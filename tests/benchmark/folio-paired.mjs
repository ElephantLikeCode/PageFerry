// Paired, automatic-only replay on real revisions. Use unmodified
// downloadable HTML and the public controls. No QA API or saved profile.
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {fileURLToPath,pathToFileURL} from "node:url";
import {chromium} from "playwright";

const root=fileURLToPath(new URL("../../",import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(p));
const sha=data=>createHash("sha256").update(data).digest("hex");
const hash=p=>sha(fs.readFileSync(p));
const [prior,acl,elife,output]=process.argv.slice(2);
const lineEnds=elife==="--line-ends";
if(!prior||!acl||!elife||!output)throw Error("Expected old HTML, ACL set, eLife set and a new output folder outside the checkout.");
const outside=path.relative(fs.realpathSync(root),fs.realpathSync(path.dirname(path.resolve(output))));
assert(outside===".."||outside.startsWith(".."+path.sep)||path.isAbsolute(outside));
const source=lineEnds?path.join(acl,"ready.json"):path.join(root,"docs/folio/revisions.json");
assert.equal(hash(source),lineEnds?"d4b566801a260df77bcfe48194aa8ade28ed4a5c9352b9f781ab94db584f84dc":
  "5f1abc8a78b16f75b2a71f196565ada0255ac443d5c6639c46b0d473238acbea");
const study=read(source);
const rows=lineEnds
  ?Object.entries(study.records).filter(([,r])=>r.status==="ok")
    .map(([key,r])=>({key,inputs:r.inputs,kinds:r.flags,gold:r.gold}))
  :Object.values(study.arms).flatMap(arm=>arm.papers);
assert.equal(rows.length,lineEnds?67:116);
const html=[
  ["before",prior,"822bcbabbef3a3741eb79df8e181a845de78e90540922e590ceaaff3bdeb90f6"],
  ["after",path.join(root,"dist/PageFerry-Paired.html"),"5cd8f63e93b11d34237ecd2e0dd2ca070584cf8ddcb95ebffcb91da3c33b9fc5"]
];
for(const [,p,id] of html)assert.equal(hash(p),id);
fs.mkdirSync(output);
const write=(name,record)=>fs.writeFileSync(path.join(output,name),JSON.stringify(record)+"\n",{flag:"wx"});
write("study.json",{study:hash(source),readers:html.map(([tag,,id])=>[tag,id])});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
let total=0,failed=0;
const contexts=new Map();
try{
  for(const row of rows){
    const k=row.key;
    assert((lineEnds?/^fy\d\d$/:/^f[wx]\d\d$/).test(k));
    const folder=path.join(k.startsWith("fx")?elife:acl,"pairs",k);
    const files=["old.pdf","new.pdf"].map(name=>path.join(folder,name));
    const lock=read(path.join(folder,"lock.json"));
    assert.equal(lock.personal,false);
    assert.equal(lock.n,row.kinds.length);
    if(lineEnds)assert.equal(lock.gold,row.gold);
    assert.deepEqual(files.map(hash),lock.input_sha256);
    assert.equal(sha(lock.input_sha256.join("")),row.inputs,k);
    assert.equal(hash(path.join(folder,"truth.json")),lock.gold);
    const result={key:k,inputs:row.inputs,gold:lock.gold};
    for(const [tag,file] of total%2?html.slice().reverse():html){
      if(!contexts.has(tag)||total%5===0){
        await contexts.get(tag)?.close();
        const c=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1280,height:900}});
        c.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
        contexts.set(tag,c);
      }
      const page=await contexts.get(tag).newPage();
      page.on("pageerror",()=>errors.push("script error"));
      const $=id=>page.locator("#"+id);
      page.setDefaultTimeout(100000);
      try{
        await page.goto(pathToFileURL(path.resolve(file)).href);
        await $("fileA").setInputFiles(files[0]);
        await $("fileB").setInputFiles(files[1]);
        assert(!await $("autoSafe").isChecked());
        await $("autoSafe").check();
        await $("start").click();
        await $("work").waitFor();
        assert.equal(Number(await $("total").textContent()),lock.n);
        const count=Number(await $("trackN").textContent());
        assert(Number.isInteger(count)&&count>=0&&count<=lock.n);
        const entry={count};
        if(count){
          await $("exportBtn").click();
          const ready=page.waitForEvent("download");
          await $("savePDF").click();
          const download=await ready;
          const outputPDF=path.join(output,k+"-"+tag+".pdf");
          await download.saveAs(outputPDF);
          entry.output=hash(outputPDF);
        }
        assert.deepEqual(errors,[]);
        result[tag]=entry;
      }catch(e){
        failed++;
        result[tag]={failed:true};
        console.error("Unscored",k,tag,e.name,e.message.slice(0,124));
      }finally{
        await page.close();
      }
    }
    write(k+".json",result);
    console.log(++total,k,result.before.count,result.after.count);
  }
}finally{await browser.close()}
assert.equal(total,rows.length);
assert.equal(failed,0);
assert.deepEqual(errors,[]);
