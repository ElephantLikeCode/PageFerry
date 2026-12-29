import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
await run(async p=>{
  const verdicts=await p.evaluate(()=>testing.repaintScenarios());
  assert.deepEqual(verdicts,[true,true,true,true,false,false,false,false,false,false,false]);
  for(const [kind,old,target,count]of [["mount","book","shrink",9],["mount","book","direct",9],
      ["mount","book","shift",9],["mount","book","grow",9],["typed","source","shift",15]]){
    const values=await p.evaluate(v=>testing.inspectPlate(v),[old,target].map(n=>read64("qa/"+kind+"/"+n+".pdf")));
    console.log(kind,target,values.map(r=>[r.kind,r.n,r.channels,+r.relative.toFixed(5),+r.mask.toFixed(5)]));
    assert.equal(values.reduce((n,r)=>n+r.n,0),count);
    for(const value of values){
      assert(value.channels>50);
      assert(value.relative<.025&&value.mask<.04);
    }
  }
});
