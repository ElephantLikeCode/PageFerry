import {run} from "./browser.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const base="qa/progressive/";
const file=k=>fs.readFileSync(base+k+".pdf","base64");
await run(async page=>{
  for(const name of ["normal","cover","copy","remote","note","crop","rotation","stamp","shift","coarse","clone"]){
    const expected=["normal","cover","copy"].includes(name);
    const t=await page.evaluate(z=>testing.align(z),[file("old"),file(name),true,false]);
    const moved=t.out.filter(r=>r.status==="same");
    console.log(name,moved.length,moved[0]?.reason||"-");
    assert.equal(moved.length,expected?5:0);
    assert.equal(!!t.pdf,expected);
    if(expected){
      assert(moved.every(x=>x.opts[0].page===(name==="cover"?2:1)));
      if(name!=="copy")assert(moved.every(x=>x.reason==="jpeg_markup"));
      fs.writeFileSync(base+name+"-out.pdf", Buffer.from(t.pdf,"base64"));
    }
  }
});
