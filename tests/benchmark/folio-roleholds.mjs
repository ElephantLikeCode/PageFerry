// Local, post-hoc diagnostics. Do not give the reader the target or choices.
// The scoring run used the unmodified release. Only this separate pass logs
// the first failed guard. Never return PDF text or note contents.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";

const read=f=>JSON.parse(fs.readFileSync(f));
const hash=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const root=path.resolve(process.env.PF_LAB);
const batch=read(path.join(root,"ready.json"));
const scored=path.join(root,"result-chapters.json");
const digest="864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb";
const src=path.resolve("dist/index.html");
const relative=path.relative(path.resolve("."),root);
assert(relative.startsWith(".."+path.sep)||path.isAbsolute(relative));
assert.equal(hash(path.join(root,"ready.json")),"3721f75a2678a9ad2c3de295eb2c0db9ca041813967017e926210b8a54cec4b9");
assert.equal(hash(src),digest);
assert.equal(hash(scored),"06587c40ffeddff1ed52a4dab43de2978bd9f12660999c8b3a934a6812394d11");
const result=read(scored);
const text=fs.readFileSync(src,"utf8");
let detail=text.slice(text.indexOf("function chapterEntry(r){"),text.indexOf("function chapterPlan(){"));
const labels=["not-literal","address","title-index","source","text","comparison","destination","reviewer"];
assert.equal(detail.split("return;").length,labels.length+1);
detail=detail.replace("function chapterEntry(","function logRejection(")
 .replaceAll("return;",()=>"{return "+JSON.stringify(labels.shift())+"}")
 .split("  return {r,place,next,before,after,")[0]+[
 '  if(safe)return "safe";',
 '  if(!group)return "context";',
 '  if(numbers.length===4)return "measurement";',
 '  return "risk";',
 '}',
 'globalThis.checkReasons=()=>{',
 '  const entries=chapterPlan();',
 '  return project.rows.map(r=>{',
 '    const entry=entries.find(e=>e.r===r);',
 '    const proof=entry?(entry.safe?"g":"r"):".";',
 '    const why=r.action==="keep"?"auto":logRejection(r);',
 '    return [proof,chapterEntry(r)&&!entry?"conflict":why];',
 '  });',
 '};',
 ''].join("\n");
assert(detail.includes("const safe=")&&!detail.includes("return {r,place"));
const token="function chapterEntry(r){";
assert.equal(text.split(token).length,2);
const probe=fs.mkdtempSync(path.join(root,"diagnostic-"));
const pageFile=path.join(probe,"local.html");
const next=text.replace(token,()=>detail+token);
fs.writeFileSync(pageFile,next,{flag:"wx"});
assert.equal(fs.readFileSync(pageFile,"utf8")===next,true);
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  const table={};
  for(const [id,r] of Object.entries(result)){
    assert(/^jc[0-9]{2}$/.test(id));
    const missing=(r.classes||[]).map((c,i)=>c.slice(2).includes(c[0])&&r.group.raw[i]===".");
    if(!missing.some(Boolean))continue;
    const files=path.join(root,"pairs",id),lock=path.join(files,"lock.json");
    assert.equal(hash(lock),batch.records[id].lock);
    const meta=read(lock);
    assert.equal(meta.personal,false);
    const local=path.join(probe,id+".json");
    {
      const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1360,height:865}});
      const errors=[];
      page.on("pageerror",e=>errors.push(e.name));
      page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
      try{
        await page.goto(pathToFileURL(pageFile).href);
        for(const [field,name]of [["A","old.pdf"],["B","new.pdf"]]){
          const p=path.join(files,name);
          assert.equal(hash(p),meta.outputs[name]);
          await page.locator("#file"+field).setInputFiles(p);
        }
        await page.locator("#autoSafe").setChecked(true);
        await page.locator("#start").click();
        await page.locator("#work").waitFor({timeout:150000});
        await page.locator("#overview").click();
        await page.locator("#indexRows").waitFor();
        const observed=await page.evaluate(()=>globalThis.checkReasons());
        assert.equal(observed.map(t=>t[0]).join(""),r.eligible);
        assert.equal(observed.map(t=>t[1]==="auto"?"=":".").join(""),r.auto.raw);
        assert.deepEqual(errors,[]);
        const reasons=observed.map((t,i)=>missing[i]?t[1]:"");
        fs.writeFileSync(local,JSON.stringify(reasons)+"\n",{flag:"wx"});
      }finally{await page.close()}
    }
    table[id]=read(local);
    console.log(id,table[id].filter(Boolean).join(","));
  }
  const counts={};
  for(const t of Object.values(table).flat().filter(Boolean))counts[t]=(counts[t]||0)+1;
  console.log(Object.keys(table).length,"papers",counts);
  assert.equal(Object.keys(table).length,30);
  assert.deepEqual(counts,{"not-literal":9,context:30,comparison:7,risk:1,source:1,destination:6});
}finally{await browser.close()}
