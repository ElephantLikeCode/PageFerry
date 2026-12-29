import {run} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const bytes = k=>fs.readFileSync("qa/owner/"+k+".pdf","base64");
await run(async page=>{
  for(const title of ["gaps","touched"]){
    const {out,pdf}=await page.evaluate(z=>testing.align(z),[bytes("source"),bytes(title),true]);
    assert.equal(out.length,252);
    const extra=out.filter(t=>t.reason==="page_owner");
    assert(title==="gaps" ? extra.length>0 : extra.length===0);
    console.log(title,"recovered",extra.length);
    assert(pdf);
    fs.writeFileSync("qa/owner/"+title+"-out.pdf",Buffer.from(pdf,"base64"));
  }
});
