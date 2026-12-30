// Reconstruct the frozen reader from sparse changes and two additional
// independent collections. Never mix a shared review with automatic output.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as prior,digest as parent,groups as previous,audit as earlier} from "./folio-press.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenPapers,hyphenArms,inkPapers,inkArms} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const lock=raw("tests/benchmark/folio-proof-lock.json"),build=JSON.parse(lock);
assert.equal(sha(lock),"e45185992816ec1f3def86555653ae106261419208d53a407e6074c19658fcce");
const bytes=raw("docs/folio/proof.json"),patch=JSON.parse(bytes);
assert.equal(sha(bytes),"7979442828f24ca81a2045f97e72dd939f27bb9bf812fd2a362ac40b1884cf9d");
assert.equal(patch.format,"pageferry-proof-1");
assert.equal(patch.parent,parent);
assert.equal(patch.lock,sha(lock));
assert.equal(build.peer,prior.readers.peer);
assert.equal(build.alignment,patch.alignment);
assert.deepEqual(patch.plans,{...build.plans,findings:"b84ddab6750a2d5d97cd42558b366d8d1ac7dd7875041b0fcc0e0a5a5c25c2a3"});
assert.equal(sha(raw("tests/benchmark/folio_findings.py")),"ca6659ed770ac6ca4899135f18047ab74ea5145de5876ec0f6999429b698bcd7");
for(const [file,pin]of [["folio_hyphens.py",patch.letters],["folio_omissions.py",patch.omissions]]){
  const text=raw("tests/benchmark/"+file).toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]");
  assert.equal(text.split("hijklmnopqrstu]").length,2);
  assert.equal(sha(text.replace("hijklmnopqrstu]","hijklmnopqr]")),pin);
}
assert.deepEqual(patch.readers,{...prior.readers,proof:build.qa});
assert.deepEqual(patch.checked,[prior.papers.length,prior.papers.reduce((n,p)=>n+p.kinds.length,0)]);
const changes=new Map(patch.edits.map(([key,seal,edits])=>[key,{seal,edits}]));
assert.equal(changes.size,patch.edits.length);
const variants=["","Top","All"];
function ordered(indices,n){
  assert(indices.every((i,j)=>Number.isInteger(i)&&i>=1&&i<=n&&(!j||i>indices[j-1])));
}
const rows=prior.papers.map(p=>{
  const edit=changes.get(p.key),item={...p};
  const values=variants.map(t=>Array.from(p["peer"+t]));
  const corroboration=Array.from(p.witness?.peer??"");
  if(edit){
    assert.equal(edit.seal,p.inputs);
    assert(edit.edits.length);
    item.proofChanges=edit.edits.map(([id,reason,result])=>{
      const support=!!p.witness&&p.kinds[id-1]==="U";
      assert.equal(result.length,support?4:3);
      values.forEach((letter,n)=>{letter[id-1]=result[n]});
      if(support){
        const k=Array.from(p.kinds.slice(0,id-1)).filter(c=>c==="U").length;
        assert(k<corroboration.length);
        corroboration[k]=result[3];
      }
      return [id,reason];
    });
    changes.delete(p.key);
  }
  variants.forEach((t,i)=>item["proof"+t]=values[i].join(""));
  if(p.fragments?.peer)item.fragments={...p.fragments,proof:p.fragments.peer};
  if(p.witness)item.witness={...p.witness,proof:corroboration.join("")};
  return item;
});
assert.equal(changes.size,0);
const selected=new Map();
for(const [prefix,group,n]of [["fq","referees",72],["fr","findings",91]]){
  for(let i=1;i<=n;i++)selected.set(prefix+String(i).padStart(2,"0"),group);
}
for(const [key,reason]of Object.entries(patch.excluded)){
  assert(selected.delete(key));
  assert(["http500","http404","http410","missing","empty","unsupported","failed","unavailable"].includes(reason));
}
for(const p of patch.papers){
  assert.equal(selected.get(p.key),p.set);
  assert(selected.delete(p.key));
  assert.match(p.inputs,/^[a-f0-9]{64}$/);
  assert.match(p.kinds,/^[PJEU]+$/);
  assert.deepEqual(Object.keys(p.witness).sort(),["gamma","peer","proof"]);
  const n=p.kinds.length;
  ordered((p.press??[]).map(([i])=>i),n);
  for(const [i,bits]of p.press??[]){
    assert("PJ".includes(p.kinds[i-1])&&[1,2,3,6,7,15].includes(bits));
  }
  ordered(p.endDash??[],n);
  for(const i of p.endDash??[]){
    assert("PJ".includes(p.kinds[i-1])&&"Pp".includes(p.gamma[i-1]));
    assert(p.press.some(([j,b])=>i===j&&(b&1)));
  }
  for(const m of ["peer","proof","gamma"]){
    for(const t of (m==="gamma"?["","Plain","All"]:variants))assert.equal(p[m+t].length,n);
  }
  rows.push(p);
}
assert(!selected.size);
const together=new Map(Object.entries(patch.groups));
for(const p of rows){
  const n=p.kinds.length;
  const moves=new Map(p.proofChanges??[]);
  ordered((p.proofChanges??[]).map(([i])=>i),n);
  for(const [i,reason]of moves){
    assert.match(reason,/^[ATILM]$/);
    if(reason==="I"||reason==="L")assert.equal(p.proof[i-1],".");
  }
  for(const t of variants){
    const a=p["peer"+t],b=p["proof"+t];
    assert.equal(b.length,n);
    for(let i=0;i<n;i++)assert(a[i]===b[i]||moves.has(i+1),p.key);
  }
  if(together.has(p.key)){
    const groups=together.get(p.key);
    const numbers=groups.flat();
    assert(groups.length&&groups.every(g=>g.length>=2&&g.length<=12));
    ordered([...numbers].sort((a,b)=>a-b),n);
    assert(numbers.every(i=>p.proof[i-1]==="."));
    p.together=groups;
    together.delete(p.key);
  }
}
assert.equal(together.size,0);
export const data={format:patch.format,parent,readers:patch.readers,
  excluded:{...prior.excluded,...patch.excluded},papers:rows};
export const digest=sha(JSON.stringify(data));
const lookup=new Map(rows.map(p=>[p.key,p]));
assert.equal(lookup.size,rows.length);
export const groups={};
for(const [name,list]of Object.entries(previous)){
  if(["freshWords","spelling"].includes(name)||Object.hasOwn(hyphenArms,name)||Object.hasOwn(inkArms,name))continue;
  groups[name]=list.map(p=>lookup.get(p.key));
  assert(groups[name].every(v=>v));
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
groups.spelling=hyphenPapers(groups.combined,"joined");
groups.freshWords=hyphenPapers(groups.blind,"joined");
for(const name of ["referees","findings"])groups[name]=rows.filter(p=>p.set===name);
groups.follow=[...groups.referees,...groups.findings];
groups.retest=groups.overall;
groups.overall=[...groups.retest,...groups.follow];
groups.followWords=hyphenPapers(groups.follow,"joined");
assert.equal(groups.overall.length,550+163-Object.keys(patch.excluded).length);
assert.equal(new Set(groups.overall.map(p=>p.inputs)).size,groups.overall.length);
assert.equal(groups.retest.length,550);

// Report what can be considered in one visit separately from what was
// written. The simulation accepts the first candidate for every row. No
// timed claim or inference about whether a note still applies is made.
function offers(ps){
  const a={papers:0,groups:0,marks:0,exact:0,other:0,editorial:0,unknown:0};
  for(const p of ps)if(p.together){
    a.papers++;
    a.groups+=p.together.length;
    for(const i of p.together.flat()){
      a.marks++;
      const c=p.kinds[i-1];
      if(c==="U")a.unknown++;
      else if(c==="E")a.editorial++;
      else if(p.proofAll[i-1]==="=")a.exact++;
      else a.other++;
    }
  }
  return a;
}
const names=["gamma","gammaAll","gammaPlain","peer","peerTop","peerAll","proof","proofTop","proofAll"];
export function audit(){
  const old=earlier(),reports={};
  for(const [key,ps]of Object.entries(groups)){
    if(!ps.length)continue;
    const r=reports[key]={...(key==="overall"?{}:old[key==="retest"?"overall":key])};
    for(const m of names)if(!r[m]&&ps.every(p=>p[m]))r[m]=recount(ps,"peer",m);
    r.change=recount(ps,"peer","proof");
    r.accepted=recount(ps,"peerAll","proofAll");
    r.review=recount(ps,"proof","proofAll");
    if(r.gamma){
      r.direct=recount(ps,"gamma","proof");
      r.candidates=recount(ps,"gammaAll","proofAll");
    }
    if(r.lift)r.published=recount(ps,"lift","proof");
    r.notes={...r.notes,dashes:ps.reduce((a,p)=>a+(p.endDash?.length??0),0),
      together:offers(ps),changes:ps.flatMap(p=>(p.proofChanges??[]).map(([i,why])=>[
        p.key,(p.index?.[i-1]??i-1)+1,why,p.kinds[i-1],p.peer[i-1],p.proof[i-1],
        p.peerAll[i-1],p.proofAll[i-1]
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
      assert.equal(checked.proof,build.qa);
      if(checked.pages){
        const path="tests/benchmark/folio-quotation-lock.json";
        assert.equal(checked.previous,sha(raw(path)));
        assert.equal(JSON.parse(raw(path)).previous,sha(lock));
      }else assert.equal(checked.previous,sha(lock));
    }
  }
  const all=audit();
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const k of sets)assert(Object.hasOwn(all,k),"Unknown sample "+k);
  const output=sets.length?Object.fromEntries(sets.map(k=>[k,all[k]])):all;
  if(args.includes("--json"))console.log(JSON.stringify(output,null,2));
  else for(const [k,r]of Object.entries(output)){
    const v=r.proof.right;
    console.log("\n"+k+" · "+v.papers+" pairs · "+v.marks+" marks");
    console.table(["base","lift",...names].filter(m=>r[m]).map(method=>{
      const {right:s}=r[method],p=s.primary;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:s.joined.exact,E:s.editorial.count-s.editorial.held-s.editorial.failed,
        U:s.unknown.placed_unknown,V:s.veto.bypassed};
    }));
    const {gained,lost,ahead,tied,behind}=r.change.right.difference;
    console.log("Automatic changes",{gained,lost,ahead,tied,behind});
    console.log("Changes after accepting suggestions",r.accepted.right.difference);
    if(r.notes.together.groups)console.log("Review offers",r.notes.together);
  }
}
