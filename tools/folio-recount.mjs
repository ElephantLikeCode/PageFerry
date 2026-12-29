// The packet stores one aligned character per mark, no paper text or annotation content.
// The MoonBit module validates and reduces the rows with no PDF or network dependency.
import fs from "node:fs";
import assert from "node:assert/strict";
import {newStudy,addPaper,summary} from "../_build/js/release/build/study/study.js";
const json=name=>JSON.parse(fs.readFileSync(new URL("../"+name,import.meta.url),"utf8"));
const data=json("docs/folio/marks.json");
assert.equal(data.format,"pageferry-recount-1");
const fifth=json("tests/benchmark/folio-fifth.json");
const fourth=json("tests/benchmark/folio-fourth.json");
assert.equal(data.readers.prior,fifth.reference.qa);
assert.equal(data.readers.interim,fourth.candidate.qa);
assert.equal(data.readers.reader,fifth.candidate.qa);
assert.equal(data.plans.fourth,fourth.plan_sha256);
assert.equal(data.plans.fifth,fifth.plan_sha256);
const expected={earlier:[48,2829],fourth:[35,2017],fifth:[32,1789],guards:[62,62],correction:[1,1],leaf:[24,24]};
const modes=["prior","interim","reader","gamma","gammaPlain","gammaAll",
             "readerAll","readerTop","priorAll","priorTop","interimAll","interimTop"];
const seen=new Set();
for(const p of data.papers){
  assert.match(p.key,/^(f[abcd]\d{2}|p[cdel]\d{3})$/);
  assert(!seen.has(p.key));
  seen.add(p.key);
  assert(Object.hasOwn(expected,p.set));
  assert.match(p.inputs,/^[0-9a-f]{64}$/);
  assert.match(p.kinds,["guards","correction","leaf"].includes(p.set)?/^[PV]$/:/^[PJEU]+$/);
}
function reduce(rows,base,tool){
  const s=newStudy();
  for(const p of rows){
    assert.equal(typeof p[base],"string");assert.equal(typeof p[tool],"string");
    assert(addPaper(s,p.key,p.kinds,p[base],p[tool]),"Invalid comparison for "+p.key);
  }
  const stats=JSON.parse(summary(s));
  for(const name of ["printed","joined","primary","editorial","unknown","veto"]){
    const a=stats[name];
    assert.equal(a.exact+a.near_only+a.other+a.held+a.failed+a.placed_unknown+a.bypassed,a.count);
  }
  return stats;
}
const report={};
for(const [set,[n,count]]of Object.entries(expected)){
  const papers=data.papers.filter(p=>p.set===set);
  assert.equal(papers.length,n);
  const results=report[set]={};
  for(const name of modes){
    const result=results[name]=reduce(papers,"prior",name);
    assert.equal(result.marks,count);
    assert.equal(result.primary.exact-results.prior.primary.exact,
      result.difference.gained-result.difference.lost);
  }
  results.readerVsGamma=reduce(papers,"gamma","reader").difference;
  results.readerVsInterim=reduce(papers,"interim","reader").difference;
  if(set==="fourth"||set==="fifth"){
    const subset=papers.filter(p=>p.supplement);
    assert.equal(subset.length,set==="fourth"?3:5);
    results.pagewise=Object.fromEntries(modes.map(name=>[name,reduce(subset,"prior",name)]));
    assert.equal(results.pagewise.prior.marks,set==="fourth"?175:297);
  }
}
const args=process.argv.slice(2);
if(args[0]==="--json")console.log(JSON.stringify(report,null,2));
else{
  if(args.length)assert(Object.hasOwn(expected,args[0]),"Use earlier, fourth, fifth, guards, correction, leaf, or --json");
  for(const set of args.length?[args[0]]:Object.keys(expected)){
    const r=report[set];
    console.log("\n"+set+" · "+r.prior.papers+" pairs · "+r.prior.marks+" marks");
    console.table(modes.map(tool=>{
      const {primary:t,editorial,unknown,veto,difference:d}=r[tool];
      return {tool,exact:t.exact,nearOnly:t.near_only,other:t.other,held:t.held,failed:t.failed,
        rewritesHeld:editorial.held,unknownWritten:unknown.placed_unknown,vetoWritten:veto.bypassed,
        gain:d.gained,loss:d.lost,papers:[d.ahead,d.tied,d.behind].join("/")};
    }));
    console.log("Primary = printed + joined. Gains/losses and paper wins/ties/losses relative to prior.");
  }
}
