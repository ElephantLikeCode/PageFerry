import {read64,run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const folder="qa/paper-ink";
const file=k=>path.join(folder,k+".pdf");
const expected={reverse:[[1,4],[2,3],[3,2]],clean:[[1,1],[2,2],[3,3]],twice:[[1,1],[2,3]],
                omit:[[2,1],[3,2]],revision:[[1,2],[3,4]]};
const negatives=["existing","digit","point","word","jump","water","turn","repaint"];
const reject=["operator","clip","outside","other","marked","graphics","no-mask","opaque","interpolate","tilt"];
await run(async p=>{
  const go=(a,b,mode)=>p.evaluate(([a,b,m])=>window.testing.restoreLayer(a,b,m),
    [read64(file(a)),read64(file(b)),mode]);
  for(const [to,links]of Object.entries(expected)){
    const out=await go("source",to,true);
    assert.equal(out.err,undefined);
    assert.deepEqual(out.rows.map(s=>[s.old,s.page]),links);
    assert(out.pdf);
    fs.writeFileSync(file("made-"+to),Buffer.from(out.pdf,"base64"));
  }
  const single=await go("source","reverse","one");
  assert(single.pdf);
  fs.writeFileSync(file("made-one"),Buffer.from(single.pdf,"base64"));
  for(const [a,b]of [...negatives.map(v=>["source",v]),...reject.map(v=>["bad-"+v,"clean"])]){
    const out=await go(a,b,true);
    assert.equal(out.err,undefined);
    assert.deepEqual(out.rows,[],a+" on "+b);
    assert(!out.pdf);
  }
  await assert.rejects(go("source","signed",true),/签名/);
  await assert.rejects(go("source","source",true),/完全相同/);
  await assert.rejects(go("existing","clean",true),/独立批注/);
  const none=await go("clean","reverse",true);
  assert(!none.pdf&&!none.rows.length);
  console.log("Five positive cases, subset export and",negatives.length+reject.length+4,"vetoes passed.");
});
