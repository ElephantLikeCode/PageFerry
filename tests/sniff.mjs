import {run,read64} from "./browser.mjs";
import path from "node:path";
await run(async page=>{
 for(const name of process.argv.slice(2)){
  const file=path.join(process.env.PF_AUDIT,"fixtures",name+".pdf");
  let data=await page.evaluate(input=>window.testing.inspect(input),read64(file));
  console.log(name,JSON.stringify(data));
 }
});
