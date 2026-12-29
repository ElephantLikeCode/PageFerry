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
 const {out:rows,pdf,pdfAll}=await page.evaluate(async ([a,b])=>{
   const auto=await testing.align([a,b,true]);
   // The initial PDF comes directly from the unmodified default test path.
   if(!testing.textBoxes){
     return {out:auto.out.map(x=>({old:x.old,n:1,reason:x.reason,status:x.status})),pdf:auto.pdf,pdfAll:null};
   }
   const {out,pdf:pdfAll}=await testing.textBoxes(a,b,"first");
   return {out:out.map(({count,...r})=>({...r,n:count})),pdf:auto.pdf,pdfAll};
 },args);
 if(requests.length)throw Error("unexpected HTTP request");
 if(pdfAll)fs.writeFileSync(path.join(out,"suggested.pdf"),Buffer.from(pdfAll,"base64"));
 if(pdf)fs.writeFileSync(path.join(out,"raw.pdf"),Buffer.from(pdf,"base64"));
 fs.writeFileSync(path.join(out,"positions.json"),JSON.stringify(rows));
}finally{await browser.close()}
