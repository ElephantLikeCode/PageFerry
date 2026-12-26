import {run} from "./browser.mjs";
await run(async page=>{
 for(const [name,width,height] of [["home",1440,900],["mobile",390,844],["small",1366,738]]){
   await page.setViewportSize({width,height});
   await page.screenshot({path:"qa/"+name+".png",fullPage:true});
   console.log(name,await page.evaluate(()=>[document.documentElement.scrollWidth,document.body.scrollHeight]));
 }
});
