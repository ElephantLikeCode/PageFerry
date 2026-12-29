import fs from "node:fs";
import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
await run(async p=>{
  const data=await p.evaluate(pair=>testing.align([...pair,true]),["old","new"].map(k=>read64("qa/pen_caps/"+k+".pdf")));
  assert(data.pdf);
  fs.writeFileSync("qa/pen_caps/out.pdf",Buffer.from(data.pdf,"base64"));
  console.log("Style checks",data.out.length,data.out.filter(x=>x.status==="same").length);
});
