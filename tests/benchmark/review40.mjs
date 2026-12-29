import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
const data=path.resolve(process.env.PF_LAB||"local/round05"),loc=path.resolve(data,"..","review40");
const qa=fs.readFileSync(path.join(data,"test99.html"),"utf8");
const hook=fs.readFileSync(new URL("perfect_parts.js",import.meta.url),"utf8");
const which=process.argv[2];
if(!/^ar3[0-9]{2}$/.test(which))throw Error("invalid input");
const write=(out,x)=>{
 if(fs.existsSync(out)){
   if(!fs.readFileSync(out).equals(Buffer.from(x)))throw Error("changed output");
 }else fs.writeFileSync(out,x,{flag:"wx"});
};
const i=qa.lastIndexOf("</script>");
if(i<0)throw Error('QA');
const runner=path.join(loc,"guided_parts.html");
write(runner,qa.slice(0,i)+"\n"+hook+qa.slice(i));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  const dir=path.join(loc,"pf099");
  for(const key of fs.readdirSync(dir).sort()){
    if(key!==which)continue;
    const folder=path.join(dir,key);
    if(fs.existsSync(path.join(folder,"all.pdf")))continue;
    const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    const page=await ctx.newPage();page.setDefaultTimeout(90000);
    const attempts=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))attempts.push(1)});
    try{
      await page.goto(pathToFileURL(runner).href);
      await page.waitForFunction(()=>!!window.testing);
      const input=path.join(data,"pairs",key);
      const args=["old","new"].map(k=>fs.readFileSync(path.join(input,k+".pdf")).toString("base64"));
      const first=await page.evaluate(a=>testing.align(a),[...args,true,true]);
      if(first.pdfAll)write(path.join(folder,"suggested.pdf"),Buffer.from(first.pdfAll,"base64"));
      if(first.pdf)write(path.join(folder,"raw.pdf"),Buffer.from(first.pdf,"base64"));
      const answer=JSON.parse(fs.readFileSync(path.join(folder,"guide.json"),"utf8"));
      const res=await page.evaluate(a=>testing.withKey(a),[...args,answer]);
      if(attempts.length)throw Error('unexpected network');
      for(const [k,pdf] of Object.entries(res))if(pdf)write(path.join(folder,k+".pdf"),Buffer.from(pdf,"base64"));
    }finally{await ctx.close()}
    console.log("verified input",key);
  }
}finally{await browser.close()}
