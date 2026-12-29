import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
const data=path.resolve(process.env.PF_LAB||"local/round05"),loc=path.join(data,process.env.PF_GROUP==="confirm"?"oracle-more":"oracle");
const qa=fs.readFileSync(path.join(data,process.env.REFERENCE_BUILD||"manual-test.html"),"utf8");
const hook=fs.readFileSync(new URL("perfect_parts.js",import.meta.url),"utf8");
const i=qa.lastIndexOf("</script>");
if(i<0)throw Error('QA');
const runner=path.join(loc,"guided_parts.html");
fs.writeFileSync(runner,qa.slice(0,i)+"\n"+hook+qa.slice(i));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  const dir=path.join(loc,process.env.REFERENCE_LABEL||"pf052");
  for(const key of fs.readdirSync(dir).sort()){
    if(!/^ar[0-9]{2}$/.test(key))continue;
    const folder=path.join(dir,key);
    if(fs.existsSync(path.join(folder,"all.pdf")))continue;
    const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    const page=await ctx.newPage();
    const attempts=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))attempts.push(1)});
    try{
      await page.goto(pathToFileURL(runner).href);
      await page.waitForFunction(()=>!!window.testing);
      const input=path.join(data,"pairs",key);
      const args=["old","new"].map(k=>fs.readFileSync(path.join(input,k+".pdf")).toString("base64"));
      const answer=JSON.parse(fs.readFileSync(path.join(folder,"guide.json"),"utf8"));
      const res=await page.evaluate(a=>testing.withKey(a),[...args,answer]);
      if(attempts.length)throw Error('unexpected network');
      for(const [k,pdf] of Object.entries(res))if(pdf)fs.writeFileSync(path.join(folder,k+".pdf"),Buffer.from(pdf,"base64"));
    }finally{await ctx.close()}
    console.log("verified input",key);
  }
}finally{await browser.close()}
