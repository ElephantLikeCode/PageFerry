import {run,read64} from "./browser.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const checks=["same","pixels","hidden","crop","rotated","stamp","present","sparse","echo","copies","active","image","thread","graph","tone","blank","number","shape","nested","opaque"];
await run(async page=>{
  const problems=[];
  for(const name of checks){
    const folder="qa/sheets/"+name+"/";
    const {out,pdf}=await page.evaluate(args=>testing.align([...args,true]),["old","new"].map(k=>read64(folder+k+".pdf")));
    const expected=["same","shape","nested"].includes(name);
    const review=["copies","echo","sparse","blank"].includes(name);
    const row=out.find(x=>x.type==="Drawing"||x.type==="Ink");
    if(!row||!!pdf!==expected||row.status!==(expected?"same":review?"review":"unsupported"))problems.push([name,row?.status,row?.reason,!!pdf]);
    if(pdf)fs.writeFileSync(folder+"out.pdf",Buffer.from(pdf,"base64"));
    if(review){
      const info=await page.evaluate(([a,b])=>testing.ink(a,b),["old","new"].map(k=>read64(folder+k+".pdf")));
      assert.equal(info.pdf,null);
    }
  }
  assert.deepEqual(problems,[]);
  console.log(checks.length+" synthetic surfaces, including sparse, edited, existing, unknown and active objects, passed.");
});
