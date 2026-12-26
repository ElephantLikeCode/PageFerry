import {chromium} from "playwright";
import assert from "node:assert/strict";
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||'chrome',headless:true});
try{
 const dir=process.argv[2]||"dist";
 const dest=process.argv[3]||"qa/folio";
 const errors=[];
 fs.mkdirSync(dest,{recursive:true});
 const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1440,height:900}});
 page.on("pageerror",err=>{errors.push(err.message); console.log("pageerror",err.message)});
 page.on("console",m=>{if(m.type()==="error")console.log("console",m.text().slice(0,160))});
 page.setDefaultTimeout(10500);
 const sel=q=>page.locator(q),id=q=>sel("#"+q),tap=q=>id(q).click();
 const shot=async(name,w,h,fullPage=false)=>{
    await page.setViewportSize({width:w,height:h});
    await page.mouse.move(w-3,h-3);
    await page.waitForTimeout(300);
    await page.screenshot({path:dest+"/"+name+".png",fullPage,animations:"disabled"});
    console.log(name,await page.evaluate(()=>[document.body.innerText.replace(/\s/g,"").length,document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector("#focus").scrollHeight-document.querySelector("#focus").clientHeight]));
 };
 await page.goto(pathToFileURL(path.resolve(dir,"PageFerry.html")).href);
 await shot("home",1440,900);await shot("start-mobile",390,844,true);
 await page.setViewportSize({width:1280,height:720});
 await tap("deskDemo");await id("work").waitFor();await sel('[data-row="7"].active').waitFor();
 await shot("laptop",1280,720);await shot("review",1440,900);
 await shot("mobile",390,844);await shot("narrow",320,568);
 await tap("overview");await shot("index-mobile",390,844);await shot("index",1366,850);
 await tap("modalX");await tap("contextInfo");await shot("context",1380,900);
 await tap("modalX");await tap("passageView");await sel("#canvasnew[data-ready]").waitFor();
 await shot("passage",1280,720);await tap("textView");await tap("restart");
 await tap("demo");await id("work").waitFor();await shot("same",1280,720);
 await sel('[data-row="1"]').click();await shot("island",1366,768);await shot("island-mobile",390,844);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
