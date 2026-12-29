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
 const {out:rows,pdf,pdfAll,xfdf,xfdfAll,signed}=await page.evaluate(z=>window.testing.align(z),[...args,true,!path.basename(out).startsWith("mz")]);
 if(requests.length)throw Error('unexpected HTTP request');
 for(const r of rows){
   delete r.quote;
   for(const opt of r.opts)delete opt.quote;
 }
 if(xfdf)fs.writeFileSync(path.join(out,"raw.xfdf"),xfdf);
 if(xfdfAll)fs.writeFileSync(path.join(out,"suggested.xfdf"),xfdfAll);
 if(signed)fs.writeFileSync(path.join(out,"mode.json"),JSON.stringify({signatureMarker:true}));
 if(pdfAll)fs.writeFileSync(path.join(out,"suggested.pdf"),Buffer.from(pdfAll,"base64"));
 if(pdf)fs.writeFileSync(path.join(out,"raw.pdf"),Buffer.from(pdf,"base64"));
 fs.writeFileSync(path.join(out,"positions.json"),JSON.stringify(rows));
}finally{await browser.close()}
