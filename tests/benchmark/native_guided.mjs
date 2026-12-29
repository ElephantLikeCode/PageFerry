import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
const data=path.resolve(process.env.PF_LAB||"local/round05"),loc=path.join(data,"oracle");
const qa=fs.readFileSync(path.join(data,process.env.REFERENCE_BUILD||"release-test.html"),"utf8");
const hook=fs.readFileSync(new URL("by_page.js",import.meta.url),"utf8");
const i=qa.lastIndexOf("</script>");
if(i<0)throw Error('QA');
fs.mkdirSync(loc,{recursive:true});const runner=path.join(loc,"native-guide.html");
fs.writeFileSync(runner,qa.slice(0,i)+"\n"+hook+qa.slice(i));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  const dir=path.join(data,"outputs",process.env.REFERENCE_LABEL||"pf058_guided");
  for(const key of Array.from({length:19},(_,i)=>"mzNF"+String(i).padStart(2,"0"))){
    const folder=path.join(dir,key);
    fs.mkdirSync(folder,{recursive:true});
    if(fs.existsSync(path.join(folder,"run.json")))continue;
    const t=Date.now();
    const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    const page=await ctx.newPage();
    const attempts=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))attempts.push(1)});
    try{
      await page.goto(pathToFileURL(runner).href);
      await page.waitForFunction(()=>!!window.testing);
      const input=path.join(data,"pairs",key);
      const args=["old","new"].map(k=>fs.readFileSync(path.join(input,k+".pdf")).toString("base64"));
      const answer=JSON.parse(fs.readFileSync(path.join(input,"lookup.json"),"utf8"));
      const res=await page.evaluate(a=>testing.byPage(a),[...args,answer]);
      if(attempts.length)throw Error('unexpected network');
      if(res.pdf)fs.writeFileSync(path.join(folder,"raw.pdf"),Buffer.from(res.pdf,"base64"));
      const record={stats:res.stats,input_sha256:JSON.parse(fs.readFileSync(path.join(input,"lock.json"),"utf8")).input_sha256,ok:true,sec:(Date.now()-t)/1000};
      fs.writeFileSync(path.join(folder,"run.json"),JSON.stringify(record));console.log(key,record.stats);
    }finally{await ctx.close()}
    console.log("verified input",key);
  }
}finally{await browser.close()}
