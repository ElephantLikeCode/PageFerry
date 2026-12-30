// Recount both tools from reopened PDFs. The all-first and the assisted
// outcomes are deliberately separate. Manual choices are never predictions.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as archive,groups as old,digest as parent,audit as previous} from "./folio-column.mjs";
import {recount,verifyBuild,frozenHash} from "./folio-reflow.mjs";
import {readerGroups,readerPaper,hyphenPapers} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=b=>createHash("sha256").update(b).digest("hex");
const sealed=(file,hash)=>{
  const b=raw(file);
  assert.equal(sha(b),hash,file);
  return JSON.parse(b);
};
const distance=sealed("docs/folio/distance.json","a4762f25bd53e68cab81ccab814499af9d63863c722cac3cb7650f35816da62b");
const eleven=sealed("docs/folio/eleven.json","5e195c2a541b7246d60ca42e29beffd44dfa7263b1958ba3afa59e7aab0bf771");
const splits=sealed("docs/folio/splits.json","cfe8d11f07c97173dfffa2d91f7c3c01bc813dec01f5271836069db8e836ed91");
const revision=sealed("docs/folio/revisions.json","5f1abc8a78b16f75b2a71f196565ada0255ac443d5c6639c46b0d473238acbea");
const passages=sealed("tests/benchmark/folio-passages-lock.json","189bbcd9e461a3d01ff3f6ce5b8d1c3c180727aa8bf1610418abac3bd71944f8");
assert.equal(passages.format,"pageferry-passages-1");
for(const [name,h]of Object.entries(passages.sources))assert.equal(sha(raw(name)),h,name);
const view=sealed("tests/benchmark/folio-window-lock.json","c35b2d0879f3225f439d487b3c3d56dd21ee5447e4145fbeb890c7dc25c9f7cc");
assert.equal(view.format,"pageferry-window-1");
assert.equal(view.parent,sha(raw("tests/benchmark/folio-passages-lock.json")));
assert.equal(view.previous,passages.reader);
assert.equal(view.alignment,passages.alignment);
for(const [name,h]of Object.entries(view.sources))assert.equal(sha(raw(name)),h,name);
const build=sealed("tests/benchmark/folio-reader-lock.json","1381030c410dea32347df2d75d29ac828f5d6e915d899c6d0181697a19e5c050");
assert.equal(passages.previous,sha(raw("tests/benchmark/folio-reader-lock.json")));
assert.equal(passages.base,build.dist);
assert.equal(passages.alignment,build.alignment);
assert.equal(distance.format,"pageferry-distance-1");
assert.equal(distance.build,sha(raw("tests/benchmark/folio-reader-lock.json")));
assert.equal(distance.parent,parent);
assert.equal(distance.plan,build.studies.distance);
assert.deepEqual(distance.changes,[["fu65",51,"PPP","==="]]);
assert.deepEqual(distance.replayed,[old.extension.length,old.extension.reduce((a,p)=>a+p.kinds.length,0)]);
assert.equal(distance.papers.length,48);
for(const [filename,hash] of Object.entries({
  later:"a908e515846de30258b0ee2c3527c71175bcad5694838bc13d92d17692a8ab37",
  rectangles:"409fa436ddeb84e2b1603a098641bd1b750bc71e4d0cc6e8f8735f92205e8b90",
  omissions:"d040bb8e1af8425d72de12c5bc57658f4b4c1e1e2005baf9193defbb488c8ff5",
  witness:"b44deb43b30d7873f1b991f62436334d66c85dbdee663ab4eec3a41d5721465e",
  parallel:"fda19b32b75ff2cad3bccbdc7e1d9026a864039aabd38892117544e0f02bfa4d"
}))assert.equal(sha(raw("tests/benchmark/folio_"+filename+".py")),hash,filename);

const inputs=new Set(archive.papers.map(p=>p.inputs));
const keys=new Set(archive.papers.map(p=>p.key));
function checkNew(p){
  assert(!inputs.has(p.inputs)&&!keys.has(p.key),p.key);
  inputs.add(p.inputs);keys.add(p.key);
  assert.match(p.inputs,/^[a-f0-9]{64}$/);
  assert.match(p.kinds,/^[PJUE]+$/);
  for(const field of ["desk","deskTop","deskAll","gamma","gammaPlain","gammaAll"]){
    assert.match(p[field],/^[.?!=PSEpsedbwir]+$/);
    assert.equal(p[field].length,p.kinds.length);
  }
  assert.deepEqual(Object.keys(p.witness).sort(),["column","gamma"]);
  let i=0;
  for(const n of p.endDash??[]){
    assert(Number.isInteger(n)&&n>i&&"PJ".includes(p.kinds[n-1])&&"Pp".includes(p.gamma[n-1]));
    i=n;
  }
  for(const [name,s]of Object.entries(p.witness)){
    assert.match(s,/^[.!+?]*$/);
    assert.equal(s.length,p.kinds.split("U").length-1);
    const labels=name==="gamma"?p.gamma:p.desk;
    let j=0;
    for(let i=0;i<p.kinds.length;i++)if(p.kinds[i]==="U")assert.equal(labels[i]==="?",s[j++]!==".");
  }
  return readerPaper(p);
}
const fresh=distance.papers.map(checkNew);
assert(fresh.every((p,i)=>p.key==="fv"+String(i+1).padStart(2,"0")));
const repair=old.extension.map(p=>readerPaper(p,distance.changes));
const observed=[];
for(const p of [...repair,...fresh])for(let i=0;i<p.kinds.length;i++){
  if("PJ".includes(p.kinds[i])&&p.columnAll[i]!=="=")observed.push([p.key,i+1]);
}
assert.deepEqual(distance.assisted.map(([k,n])=>[k,n]),observed);
assert.equal(observed.length,11);
for(const [,,source] of distance.assisted)assert(["second","query","band"].includes(source));

assert.equal(revision.format,"pageferry-revisions-1");
assert.equal(revision.parent,sha(raw("docs/folio/distance.json")));
assert.equal(revision.build,distance.build);
assert.equal(revision.replay.pairs,archive.papers.length);
assert.equal(revision.replay.marks,archive.papers.reduce((n,p)=>n+p.kinds.length,0));
assert.match(revision.replay.rollup,/^[0-9a-f]{64}$/);
const {fw,fx}=revision.arms;
assert.equal(fw.plan,"b0fd0f4c2ab357d815e886108b64a588ac19bb0d61ccfbcd4bdddf0813a4e0e4");
assert.equal(fx.plan,"49a6d787309b59a94d0977444fcf4e157927ff06b7bbe11cafed36c0dd6c931f");
assert.deepEqual(fw.missing,{fw37:"size",fw63:"size"});
assert.deepEqual(fx.missing,{});
const alternative=new Map();
for(const [prefix,arm,size]of [["fw",fw,99],["fx",fx,19]]){
  const expected=Array.from({length:size},(_,i)=>prefix+String(i+1).padStart(2,"0"));
  assert.deepEqual(arm.papers.map(p=>p.key),expected.filter(k=>!Object.hasOwn(arm.missing,k)));
  assert.match(arm.protocol,/^[0-9a-f]{64}$/);
  for(const p of arm.papers){
    checkNew(p);
    for(const field of ["ribbon","ribbonTop","ribbonAll"]){
      assert.match(p[field],/^[.?!=PSEpsedbwir]+$/);
      assert.equal(p[field].length,p.kinds.length);
    }
    alternative.set(p.key,p);
  }
}
const more=readerGroups(old.overall,distance,revision,splits);
assert.equal(splits.format,"pageferry-splits-1");
assert.equal(splits.pairs,more.current.length);
assert.deepEqual(Object.keys(splits.programs).sort(),
  ["acl_blind","acl_boundary","acl_stage","folio_spans","gold"]);
for(const [name,h] of Object.entries(splits.programs)){
  assert.equal(frozenHash("tests/benchmark/"+name+".py"),h,name);
}
assert.deepEqual(Object.keys(splits.entries).sort(),more.currentWords.map(p=>p.key).sort());
const disputed=[];
for(const p of more.currentWords){
  const rows=splits.entries[p.key];
  assert.deepEqual(rows.map(v=>v[0]),p.index.map(i=>i+1));
  for(const [n,scope,why,...clue] of rows){
    assert(["inside","context"].includes(scope));
    if(["other","same"].includes(why)){
      assert.equal(scope,"context");
      assert.equal(clue.length,3);
      assert(clue.slice(0,2).every(v=>Number.isInteger(v)&&v>=0&&v<=120));
      assert.equal(typeof clue[2],"boolean");
      if(why==="other")disputed.push(p.key+"/"+n);
    }else{
      assert(["insufficient","shared","close"].includes(why));
      assert.equal(clue.length,0);
    }
  }
}
assert.deepEqual(disputed.sort(),["ft08/52","fx01/10"]);
export const groups={...old,repair,distance:fresh,distanceWords:hyphenPapers(fresh,"joined"),...more};
assert.equal(eleven.format,"pageferry-eleven-1");
assert.deepEqual(eleven.programs,splits.programs);
const original=new Map();
for(const p of archive.papers.filter(p=>p.set==="fifth")){
  for(let i=0;i<p.kinds.length;i++)if(p.kinds[i]==="J"){
    const record=eleven.entries[p.key]?.find(([n])=>n===i+1);
    assert(record&&["inside","context"].includes(record[1]));
    assert.equal(p.gamma[i],"=");
    original.set(p.key+"/"+(i+1),[p.base[i],p.column[i],record[1]]);
  }
}
assert.equal(Object.values(eleven.entries).flat().length,original.size);
assert.equal(original.size,11);
const held=Array.from(original.values()).filter(([a])=>a===".");
assert.equal(held.length,9);
for(const [kind,n,ready]of [["inside",4,2],["context",5,4]]){
  const matches=held.filter(t=>t[2]===kind);
  assert.equal(matches.length,n);
  assert.equal(matches.filter(t=>t[1]==="=").length,ready);
}
export const data={...archive,latest:distance,revision,splits,eleven};
export const digest=sha(JSON.stringify(data));
const studies=["repair","distance","distanceWords",...Object.keys(more)];
export function audit(){
  const reports=previous();
  for(const group of studies){
    const ps=groups[group];
    const r=reports[group]={};
    for(const method of ["column","columnTop","columnAll","gamma","gammaPlain","gammaAll"]){
      r[method]=recount(ps,method.startsWith("column")?"gamma":"column",method);
    }
    if(ps.every(p=>alternative.has(p.key))){
      const rows=ps.map(p=>({...p,...alternative.get(p.key)}));
      r.experiment=recount(rows,"column","ribbon");
      r.experimentAll=recount(rows,"columnAll","ribbonAll");
    }
    r.direct=r.column;
    r.candidates=recount(ps,"gammaAll","columnAll");
    r.review=recount(ps,"column","columnAll");
    r.notes={dashes:ps.reduce((n,p)=>n+(p.endDash?.length??0),0)};
  }
  for(const method of ["column","columnTop","columnAll","gamma","gammaPlain","gammaAll"]){
    const tally=key=>reports[key][method].right.primary;
    for(const k of ["count","exact","near_only","other","held","failed"]){
      assert.equal(tally("insideWords")[k]+tally("contextWords")[k],tally("currentWords")[k]);
      assert.equal(tally("currentWords")[k],reports.current[method].right.joined[k]);
    }
  }
  return reports;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.includes("--bundles")){
    assert.equal(verifyBuild().dist,build.dist);
    assert.equal(sha(raw("dist/current/PageFerry-Folio.html")),passages.reader);
    assert.equal(sha(raw("dist/reader/PageFerry-Folio.html")),view.reader);
    assert.equal(sha(raw("qa/PageFerry-Marks.html")),build.qa);
  }
  const all=audit();
  const ids=args.filter(a=>!["--bundles","--json"].includes(a));
  const chosen=ids.length?ids:studies;
  for(const name of chosen)assert(Object.hasOwn(all,name),"Unknown study "+name);
  if(args.includes("--json"))console.log(JSON.stringify(Object.fromEntries(chosen.map(s=>[s,all[s]]))));
  else for(const name of chosen){
    console.log(name,groups[name].length,"pairs");
    const table={};
    for(const method of ["column","gamma","columnAll","gammaAll","experiment"].filter(m=>all[name][m])){
      const {primary:p,editorial:e,unknown:u}=all[name][method].right;
      table[method]={count:p.count,exact:p.exact,near:p.near_only,other:p.other,held:p.held,
        failed:p.failed,edited:e.count,unknown:u.count,placed_unknown:u.placed_unknown};
    }
    console.table(table);
  }
}
