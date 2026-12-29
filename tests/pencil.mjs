import {read64,run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const folder="qa/pencil";
const file=k=>path.join(folder,k+".pdf");
const expected={reverse:[[1,4],[2,3],[3,2]],paper:[[1,1],[2,2],[3,3]],twice:[[1,4],[3,1]],
                lost:[[2,1],[3,2]]};
const negatives=["digit","distant","point","jump","water","existing","reference","turn"];
const reject="shape opaque white scale verb extra hidden channel path gray empty effect no-mark wrong-mark shear multi crop middle".split(" ");
await run(async p=>{
  const go=(a,b,mode)=>p.evaluate(([a,b,m])=>window.testing.restoreLayer(a,b,m),
    [read64(file(a)),read64(file(b)),mode]);
  for(const [to,links]of Object.entries(expected)){
    const out=await go("mark",to,true);
    assert.equal(out.err,undefined);
    assert.deepEqual(out.rows.map(s=>[s.old,s.page]),links,JSON.stringify([to,out.summary,out.details]));
    assert(out.pdf);assert(out.rows.every(x=>x.kind==="pencil"));
    fs.writeFileSync(file("result-"+to),Buffer.from(out.pdf,"base64"));
  }
  const single=await go("mark","reverse","one");
  assert(single.pdf);
  fs.writeFileSync(file("result-only"),Buffer.from(single.pdf,"base64"));
  for(const [a,b]of [...negatives.map(v=>["mark",v]),...reject.map(v=>["bad-"+v,"other"])]){
    const out=await go(a,b,true);
    assert.equal(out.err,undefined);
    assert.deepEqual(out.rows,[],a+" on "+b);
    assert(!out.pdf);
  }
  console.log("Checked four matches, one subset and",negatives.length+reject.length,"vetoes");
});
