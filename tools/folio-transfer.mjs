// Preserve the earlier paper and revision labels. This stage can project
// the old highlight geometry but must not change the match or its status.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {audit as before,data as prior,digest as parent,groups as priorGroups} from "./folio-followup.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";

import {hyphenArms,hyphenPapers} from "../web/folio-strata.js";

const bytes=name=>readFileSync(new URL("../"+name,import.meta.url));
const sha=buf=>createHash("sha256").update(buf).digest("hex");
const file=bytes("docs/folio/geometry.json"),addition=JSON.parse(file);
const lock=bytes("tests/benchmark/folio-transfer-lock.json"),engine=JSON.parse(lock);
const presentation=bytes("tests/benchmark/folio-presentation-lock.json");
assert.equal(sha(file),"bffc4cd243c4d61d0cdbed0604278bfe533b0356a39a1a69c470e0258ad0b4d4");
assert.equal(addition.format,"pageferry-geometry-1");
assert.equal(parent,addition.parent);
assert.equal(addition.lock,sha(lock));
assert.equal(addition.presentation,sha(presentation));
assert.equal(JSON.parse(presentation).parent,addition.lock);
assert.equal(engine.qa,JSON.parse(presentation).qa);
assert.equal(engine.alignment,JSON.parse(presentation).alignment);
assert.equal(engine.alignment,addition.alignment);
assert.equal(engine.public,prior.readers.rank);
assert.equal(engine.selection,addition.selection);
assert.deepEqual(addition.readers,{...prior.readers,lift:engine.qa});
const order=JSON.parse(bytes("tests/benchmark/folio-order-lock.json"));
for(const field of ["grade","runner"])assert.equal(engine[field],order[field]);

const variants=["","Top","All"];
const patches=new Map(addition.edits.map(([key,id,edits])=>[key,{id,edits}]));
assert.equal(patches.size,addition.edits.length);
const ordered=(indices,n)=>{
  assert(indices.every((i,j)=>Number.isInteger(i)&&i>0&&i<=n&&(!j||indices[j-1]<i)));
};
const rows=prior.papers.map(p=>{
  const row={...p};
  if(p.witness)row.witness={...p.witness,lift:p.witness.rank};
  if(p.fragments?.rank)row.fragments={...p.fragments,lift:p.fragments.rank};
  const patch=patches.get(p.key);
  if(patch){
    assert.equal(patch.id,p.inputs);
    assert(patch.edits.length);
    row.paint=patch.edits.map(([i])=>i);
    ordered(row.paint,p.kinds.length);
    for(const [,scores]of patch.edits)assert.equal(scores.length,3);
    patches.delete(p.key);
  }
  for(const [j,suffix]of variants.entries()){
    const was=p["rank"+suffix];
    const score=[...was];
    for(const [i,s]of patch?.edits??[])score[i-1]=s[j];
    row["lift"+suffix]=score.join("");
  }
  return row;
});
assert.equal(patches.size,0);
assert.deepEqual(addition.checked,[rows.length,rows.reduce((n,r)=>n+r.kinds.length,0)]);
const excluded={...prior.excluded,...addition.excluded};
const registry=new Set(Array.from({length:64},(_,i)=>"fl"+String(i+1).padStart(2,"0")));
for(const [key,why]of Object.entries(addition.excluded)){
  assert(registry.delete(key));
  assert(["missing","empty","unavailable","failed","unsupported"].includes(why));
}
for(const p of addition.papers){
  assert(registry.delete(p.key));
  assert.equal(p.set,"transfer");
  assert.match(p.inputs,/^[a-f0-9]{64}$/);
  assert.match(p.kinds,/^[PJEU]+$/);
  assert.deepEqual(Object.keys(p.witness).sort(),["gamma","lift","rank"]);
  assert.equal(p.witness.rank,p.witness.lift);
  assert.equal(p.fragments?.lift,p.fragments?.rank);
  for(const i of p.endDash??[]){
    assert("PJ".includes(p.kinds[i-1])&&"Pp".includes(p.gamma[i-1]));
  }
  ordered(p.endDash??[],p.kinds.length);
  for(const key of ["base","rank","lift","gamma"]){
    for(const suffix of key==="gamma"?["","Plain","All"]:variants){
      const s=p[key+suffix];
      assert.equal(s.length,p.kinds.length,p.key+" "+key+suffix);
      if(s.includes("#"))assert(key==="base"&&suffix==="All"&&s==="#".repeat(p.kinds.length));
    }
  }
  rows.push(p);
}
assert.equal(registry.size,0);
for(const p of rows){
  const paint=p.paint??[];
  ordered(paint,p.kinds.length);
  for(const i of paint)assert(!".#".includes(p.rank[i-1])&&!".#".includes(p.lift[i-1]));
  for(const suffix of variants){
    const old=p["rank"+suffix],next=p["lift"+suffix];
    assert.equal(next.length,p.kinds.length);
    for(let i=0;i<p.kinds.length;i++){
      if(old[i]===next[i])continue;
      assert(paint.includes(i+1)&&"PJ".includes(p.kinds[i])&&"Pp".includes(old[i])&&next[i]==="=",
        p.key+" "+(i+1)+" "+suffix);
    }
  }
}
export const data={format:"pageferry-transfer-1",parent,readers:addition.readers,excluded,papers:rows};

const byKey=new Map(rows.map(r=>[r.key,r]));
assert.equal(byKey.size,rows.length);
export const groups=Object.fromEntries(Object.entries(priorGroups).map(([k,ps])=>[k,ps.map(p=>byKey.get(p.key))]));
groups.transfer=addition.papers;
groups.expanded=[...groups.complete,...groups.transfer];
assert.equal(groups.expanded.length,new Set(groups.expanded.map(r=>r.inputs)).size);

const methods=["base","final","rank","lift","gamma","gammaPlain","gammaAll","baseAll","finalAll","rankAll","liftAll","liftTop"];
const hyphenPacket=bytes("docs/folio/hyphens.json"),spelling=JSON.parse(hyphenPacket);
assert.equal(sha(hyphenPacket),"73867ea00ce4e8cc0add6f8ee14a9e4cd9283f6fe85b7840c4ee007a70a8db66");
assert.equal(spelling.format,"pageferry-printed-hyphens-1");
// The archived record predates the fm cohort. Its only code difference
// is the allow-list of permissible, anonymised paper numbers.
const historicSource=bytes("tests/benchmark/folio_hyphens.py").toString("utf8").replace("f[efhijklmnopqrstu]","f[efhijkl]");
assert.equal(spelling.source,sha(historicSource));
assert.equal(groups.expanded.length,Object.keys(spelling.papers).length);
for(const p of groups.expanded){
  const source=spelling.papers[p.key];
  assert.equal(source.inputs,p.inputs);
  ordered(source.press.map(([i])=>i),p.kinds.length);
  const ends=new Set();
  for(const [i,mask] of source.press){
    assert("PJ".includes(p.kinds[i-1])&&[1,2,3,6,7,15].includes(mask));
    if(mask&1)ends.add(i);
  }
  assert((p.endDash??[]).every(n=>ends.has(n)),p.key);
  if(source.press.length)p.press=source.press;
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
export const digest=sha(JSON.stringify(data));

export function audit(){
  const original=before(),reports={};
  for(const [name,ps]of Object.entries(groups)){
    const report=reports[name]={};
    for(const key of methods.filter(m=>ps.every(p=>Object.hasOwn(p,m)))){
      report[key]=original[name]?.[key]??recount(ps,"base",key);
    }
    report.geometry=recount(ps,"rank","lift");
    report.within=recount(ps,"lift","liftAll");
    if(report.finalAll)report.order=original[name]?.order??recount(ps,"finalAll","rankAll");
    if(report.gamma){
      report.vsGamma=recount(ps,"gamma","lift");
      report.forced=recount(ps,"gammaAll","liftAll");
    }
    const points=ps.flatMap(p=>(p.paint??[]).map(i=>[p.key,(p.index?.[i-1]??i-1)+1,p.kinds[i-1],p.rank[i-1],p.lift[i-1]]));
    const dashes=ps.flatMap(p=>(p.endDash??[]).map(i=>p.gamma[i-1]));
    report.notes={moves:ps.flatMap(p=>(p.moved??[]).map(([i,prior])=>[p.key,(p.index?.[i-1]??i-1)+1,prior,p.kinds[i-1],p.finalAll[i-1],p.rankAll[i-1]])),points,dashes:dashes.length,near:dashes.filter(s=>s==="P").length};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),result=audit();
  if(args.includes("--bundles")){
    const active=verifyBuild();
    assert(active.qa===engine.qa||active.public===engine.qa);
  }
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const s of sets)assert(Object.hasOwn(result,s),"Unknown cohort "+s);
  const report=sets.length?Object.fromEntries(sets.map(s=>[s,result[s]])):result;
  if(args.includes("--json"))console.log(JSON.stringify(report,null,2));
  else for(const [s,r]of Object.entries(report)){
    const stats=r.lift.right;
    console.log("\n"+s+" · "+stats.papers+" pairs · "+stats.marks+" marks");
    console.table(methods.filter(m=>r[m]).map(method=>{
      const {right:v}=r[method],p=v.primary,d=v.difference;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:v.joined.exact,E:v.editorial.count-v.editorial.held-v.editorial.failed,
        U:v.unknown.placed_unknown,V:v.veto.bypassed,gain:d.gained,loss:d.lost,
        papers:[d.ahead,d.tied,d.behind].join("/")};
    }));
    console.log("Translated:",r.notes.points.length,"Gamma missing one line-end dash:",r.notes.dashes);
  }
}
