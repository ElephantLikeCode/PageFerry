import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
const [html,old,next,out]=process.argv.slice(2);
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
 const page=await ctx.newPage();
 const requests=[];
 ctx.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(1)});
 page.on("pageerror",e=>console.error(e.message.slice(0,180)));
 await page.goto(pathToFileURL(html).href);
 await page.waitForFunction(()=>!!window.testing);
 const args=[old,next].map(p=>fs.readFileSync(p).toString("base64"));
 const result=await page.evaluate(z=>window.secondLibrary(z),args);
 if(requests.length)throw Error('unexpected HTTP request');
 for(const field of ["raw","suggested"])if(result[field])fs.writeFileSync(path.join(out,field+".pdf"),Buffer.from(result[field],"base64"));
 fs.writeFileSync(path.join(out,"decisions.json"),JSON.stringify({n:result.n,cases:result.cases}));
}finally{await browser.close()}
