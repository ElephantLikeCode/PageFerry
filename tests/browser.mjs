import {chromium} from "playwright";
import path from "node:path";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
export const read64=p=>fs.readFileSync(p).toString("base64");
export const appPath=qa=>pathToFileURL(path.resolve(qa?"qa/test.html":process.env.PF_PREVIEW?"qa/redesign/PageFerry.html":"dist/PageFerry.html")).href;
export async function run(fn,{qa=true,...viewport}={}){
  const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
  let failure=[];
  try{
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1440,height:980,...viewport}});
    const page=await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on("pageerror",e=>{console.log("PAGE ERROR",e.message.slice(0,300));failure.push(e.message)});
    page.on("console",m=>{if(["error","warning"].includes(m.type())) console.log(m.type(),m.text().slice(0,220))});
    ctx.on("request",r=>{if(/^https?:/i.test(r.url()))failure.push(r.url())});
    await page.goto(appPath(qa));
    if(qa) await page.waitForFunction(()=>!!window.testing);
    await fn(page,ctx);
    if(failure.length)throw Error(failure.slice(0,3).join(" / "));
  }finally{await browser.close()}
}
