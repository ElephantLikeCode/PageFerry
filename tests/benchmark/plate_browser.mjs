// Generated inputs only. Only the actual automatic choice can reach writeCopy().
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import path from "node:path";
import {createHash} from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
const [app,a,b,folder]=process.argv.slice(2),src=path.resolve(app);
const sha=v=>createHash("sha256").update(v).digest("hex");
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  const context=await browser.newContext({locale:"zh-CN",offline:true,serviceWorkers:"block"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.name));
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("network")});
  await page.goto(pathToFileURL(src).href);
  await page.waitForFunction(()=>!!window.testing?.align);
  const inputs=[a,b].map(p=>fs.readFileSync(p));
  const result=await page.evaluate(async items=>{
    const {out,pdf}=await testing.align([...items,true,false]),t={};
    for(const row of out){
      const k=row.type+"/"+row.status+"/"+row.reason;
      t[k]=(t[k]||0)+1;
    }
    return {pdf,t};
  },inputs.map(v=>v.toString("base64")));
  assert.deepEqual(errors,[]);
  const report={app:sha(fs.readFileSync(src)),inputs:inputs.map(sha),rows:result.t};
  if(result.pdf){
    const bytes=Buffer.from(result.pdf,"base64");report.exported=sha(bytes);
    fs.writeFileSync(path.join(folder,"raw.pdf"),bytes,{flag:"wx"});
  }
  fs.writeFileSync(path.join(folder,"browser.json"),JSON.stringify(report),{flag:"wx"});
}finally{await browser.close()}
