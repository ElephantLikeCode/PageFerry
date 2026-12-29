import fs from "node:fs";
import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
await run(async p=>{
  const data=await p.evaluate(pair=>testing.align([...pair,true]),["old","target"].map(k=>read64("qa/callouts/"+k+".pdf")));
  assert(data.pdf);
  fs.writeFileSync("qa/callouts/out.pdf",Buffer.from(data.pdf,"base64"));
  console.log("Callout bundles",data.out.map(x=>[x.status,x.reason,x.count]));
});
