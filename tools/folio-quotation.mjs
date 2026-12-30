// Final rerun. Automatic decisions and every original alternative were
// checked before writing the sparse record. Only proposals can change.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as prior,digest as parent,groups as previous,audit as earlier} from "./folio-proof.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenPapers,hyphenArms,inkPapers,inkArms} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
const lock=raw("tests/benchmark/folio-quotation-lock.json"),build=JSON.parse(lock);
assert.equal(sha(lock),"0e2825a9adb2eee32faeaa90e81dd44e62b5826a0ce0babf8272fe272fdd0fa0");
const bytes=raw("docs/folio/quotation.json"),patch=JSON.parse(bytes);
assert.equal(sha(bytes),"678fd0a20ee7eb1e403756fa59d860728a1367195bdd3ae1960c3d4db3a6061e");
assert.equal(patch.format,"pageferry-quotation-1");
assert.equal(patch.parent,parent);
assert.equal(patch.lock,sha(lock));
assert.equal(patch.reader,build.qa);
assert.equal(build.proof,prior.readers.proof);
assert.equal(build.alignment,patch.alignment);
assert.deepEqual(patch.plans,build.plans);
assert.deepEqual(patch.checked,[prior.papers.length,prior.papers.reduce((n,p)=>n+p.kinds.length,0)]);
const changes=new Map(patch.changes.map(([key,seal,edits])=>[key,{seal,edits}]));
assert.equal(changes.size,patch.changes.length);
const papers=prior.papers.map(p=>{
  const row={...p,pages:p.proof};
  const top=Array.from(p.proofTop),all=Array.from(p.proofAll);
  const delta=changes.get(p.key);
  if(delta){
    assert.equal(delta.seal,p.inputs);
    assert(delta.edits.length);
    let past=0;
    row.reordered=delta.edits.map(([index,reason,decision])=>{
      assert(Number.isInteger(index)&&index>past&&index<=p.kinds.length);
      past=index;
      assert.match(reason,/^[GECOD]$/);
      assert.match(decision,/^[.?!=PSEpsedbwir]{2}$/);
      assert.equal(row.pages[index-1],".");
      assert(!(p.together??[]).flat().includes(index));
      if(reason==="G")assert.equal(top[index-1],".");
      top[index-1]=decision[0];
      all[index-1]=decision[1];
      return [index,reason];
    });
    changes.delete(p.key);
  }
  row.pagesTop=top.join("");
  row.pagesAll=all.join("");
  if(p.fragments?.proof)row.fragments={...p.fragments,pages:p.fragments.proof};
  if(p.witness)row.witness={...p.witness,pages:p.witness.proof};
  return row;
});
assert(!changes.size);
export const data={format:patch.format,parent,readers:{...prior.readers,pages:build.qa},
  excluded:prior.excluded,papers};
export const digest=sha(JSON.stringify(data));
const lookup=new Map(papers.map(p=>[p.key,p]));
assert.equal(lookup.size,papers.length);
export const groups={};
for(const [name,list]of Object.entries(previous)){
  if(["followWords","freshWords","spelling"].includes(name)||
      Object.hasOwn(hyphenArms,name)||Object.hasOwn(inkArms,name))continue;
  groups[name]=list.map(p=>lookup.get(p.key));
  assert(groups[name].every(p=>p));
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
for(const [key,from]of Object.entries({
  spelling:"combined",freshWords:"blind",followWords:"follow",retestWords:"retest",
  findingWords:"findings",allWords:"overall"
}))groups[key]=hyphenPapers(groups[from],"joined");
assert.equal(groups.retestWords.reduce((n,p)=>n+p.kinds.length,0),418);
const names=["gamma","gammaAll","gammaPlain","peer","peerAll","proof","proofAll","pages","pagesAll","pagesTop"];
export function audit(){
  const before=earlier(),reports={};
  for(const [key,ps]of Object.entries(groups)){
    if(!ps.length)continue;
    const r=reports[key]={...before[key]};
    for(const m of names)if(!r[m]&&ps.every(p=>p[m]))r[m]=recount(ps,"proof",m);
    r.change=recount(ps,"proof","pages");
    assert.deepEqual(r.change.right.difference.gained,0);
    assert.deepEqual(r.change.right.difference.lost,0);
    r.choices=recount(ps,"proofAll","pagesAll");
    r.review=recount(ps,"pages","pagesAll");
    if(r.gamma){
      r.direct=recount(ps,"gamma","pages");
      r.candidates=recount(ps,"gammaAll","pagesAll");
    }
    if(r.lift)r.published=recount(ps,"lift","pages");
    r.notes={...r.notes,changes:ps.flatMap(p=>(p.reordered??[]).map(([i,why])=>[
      p.key,(p.index?.[i-1]??i-1)+1,why,p.kinds[i-1],p.proofAll[i-1],p.pagesAll[i-1]
    ]))};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.includes("--bundles")){
    const active=verifyBuild();
    // verifyBuild validates every intervening lock and its parent hash.
    const checked=active.margin?JSON.parse(raw("tests/benchmark/folio-margin-lock.json")):active;
    if(checked.qa===build.qa)assert.equal(checked.alignment,build.alignment);
    else{
      assert.equal(checked.pages,build.qa);
      assert.equal(checked.previous,sha(lock));
    }
  }
  const all=audit();
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const k of sets)assert(Object.hasOwn(all,k),"Unknown sample "+k);
  const output=sets.length?Object.fromEntries(sets.map(k=>[k,all[k]])):all;
  if(args.includes("--json"))console.log(JSON.stringify(output,null,2));
  else for(const [k,r]of Object.entries(output)){
    const v=r.pages.right;
    console.log("\n"+k+" · "+v.papers+" pairs · "+v.marks+" marks");
    console.table(["base","lift",...names].filter(m=>r[m]).map(method=>{
      const {right:s}=r[method],p=s.primary;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:s.joined.exact,E:s.editorial.count-s.editorial.held-s.editorial.failed,
        U:s.unknown.placed_unknown,V:s.veto.bypassed};
    }));
    console.log("First choices",r.choices.right.difference);
    if(r.notes.together?.groups)console.log("Review offers",r.notes.together);
  }
}
