// Offline, append-only extension of the initial study. First verify every
// original observation. The supplemental packet stores the review order
// separately, including the previous index of every moved suggestion.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {audit as initial,data as prior,digest as parent,recount,verifyBuild} from "./folio-reflow.mjs";

const bytes = name=>readFileSync(new URL("../"+name,import.meta.url));
const sha = buf=>createHash("sha256").update(buf).digest("hex");
const f="tests/benchmark/folio-further-lock.json",k="tests/benchmark/folio-order-lock.json";
const paper = bytes("docs/folio/followup.json"),extra=JSON.parse(paper);
const order = JSON.parse(bytes(k)),pilot=JSON.parse(bytes(f));
assert.equal(sha(paper),"67d56dd21da23771c7677811584a6dac0ad0c4229eba20f8ebd5633b02800ef8");
assert.equal(extra.format,"pageferry-followup-1");
assert.equal(parent,extra.parent);
assert.equal(sha(bytes(k)),"948e650847f7e754de382dd75c8dea4bb280500e92e341488dcd30864c9a2bd6");
assert.equal(sha(bytes(f)),"a3b3593061b9275c046229048d336da80660994c852d1329d498cc65de594173");
// The local third lock used CRLF. The repository stores its LF copy.
assert.deepEqual(extra.locks,{further:sha(bytes(f).toString("utf8").replaceAll("\n","\r\n")),older:sha(bytes(k))});
assert.deepEqual(extra.selection,{further:pilot.selection,older:order.selection});
assert.deepEqual(extra.readers,{...prior.readers,rank:order.qa});
assert.equal(order.grade,pilot.grade);
// The third lock fingerprints the private orchestration wrapper. The
// fourth records the underlying browser driver, as did the second.
assert.equal(pilot.runner,"fb3dc942f28453af38c00b44e35465b873e4ec3d6137d4b584edbeda4d6473c2");
assert.equal(order.runner,JSON.parse(bytes("tests/benchmark/folio-replication-lock.json")).runner);
assert.equal(order.alignment,extra.alignment);
assert.equal(order.dist,extra.bundle);
assert.equal(order.public,pilot.public);
assert.equal(pilot.public,prior.readers.final);

const pending=new Map(extra.review.map(p=>[p.key,p]));
assert.equal(pending.size,prior.papers.length);
assert.equal(pending.size,extra.review.length);
const records=prior.papers.map(p=>{
  const r=pending.get(p.key);
  assert.equal(r.inputs,p.inputs);
  assert.deepEqual(Object.keys(r).filter(k=>!["fragments","moved"].includes(k)).sort(),
    ["inputs","key","rankAll","rankTop"]);
  const m={...p,...r,rank:p.final};
  if(p.fragments||r.fragments)m.fragments={...p.fragments,...r.fragments};
  return m;
});
const excludes={...prior.excluded,...extra.excluded};
for(const p of extra.papers){
  assert.match(p.key,/^f[jk]\d\d$/);
  assert.equal(p.set,p.key[1]==="j"?"further":"older");
  assert.match(p.kinds,/^[PJEU]+$/);
  assert.deepEqual(Object.keys(p.witness).sort(),["final","gamma"]);
  assert.match(p.inputs,/^[0-9a-f]{64}$/);
  for(const name of ["base","baseTop","baseAll","final","finalTop","finalAll","gamma","gammaPlain","gammaAll"]){
    assert.equal(p[name].length,p.kinds.length,p.key+" "+name);
    if(p[name].includes("#"))assert(name==="baseAll"&&p[name]==="#".repeat(p.kinds.length));
  }
  records.push({...p});
}
const index=new Map(records.map(p=>[p.key,p]));
assert.equal(index.size,records.length);
for (const [k,reason] of Object.entries(extra.excluded)) {
  assert.match(k,/^fk\d\d$/);
  assert(["empty","missing","rejected","invalid"].includes(reason));
}
for(const [prefix,n]of [["fj",48],["fk",57]]){
  for(let i=1;i<=n;i++){
    const key=prefix+String(i).padStart(2,"0");
    assert(index.has(key)!==Object.hasOwn(extra.excluded,key),key);
  }
}
for(const p of records){
  const n=p.kinds.length;
  assert(!Object.hasOwn(excludes,p.key));
  assert.equal(p.rank,p.final,p.key);
  assert.equal(p.rankAll.length,n);
  assert.equal(p.rankTop.length,n);
  assert.equal(p.fragments?.rank,p.fragments?.final,p.key);
  assert(!p.rankAll.includes("#"));
  if(p.witness)p.witness={...p.witness,rank:p.witness.final};
  const moved=new Set();
  for(const [i,old]of p.moved??[]){
    assert(Number.isInteger(i)&&i>0&&i<=n&&!moved.has(i));
    assert(Number.isInteger(old)&&old>1);
    assert.equal(p.rank[i-1],".");
    moved.add(i);
  }
  for(let i=0;i<n;i++){
    if(moved.has(i+1))continue;
    assert.equal(p.rankTop[i],p.finalTop[i],p.key+" proposal "+i);
    assert.equal(p.rankAll[i],p.finalAll[i],p.key+" copy "+i);
  }
}
for (const [key,seq] of Object.entries(extra.omissions)){
  const p=index.get(key);
  assert.match(key,/^f[defhijk]\d\d$/);
  assert.deepEqual([...new Set(seq)].sort((a,b)=>a-b),seq);
  for(const i of seq){
    assert(Number.isInteger(i)&&i>0&&i<=p.kinds.length);
    assert("PJ".includes(p.kinds[i-1])&&"Pp".includes(p.gamma[i-1]));
  }
  p.endDash=seq;
}
export const data={format:"pageferry-combined-1",parent,readers:extra.readers,excluded:excludes,papers:records};
export const digest=sha(JSON.stringify(data));
const subsets={
  history:["history"],fifth:["fifth"],acl:["acl"],preprint:["preprint"],held:["held"],replication:["replication"],
  edges:["edges"],priorChecks:["priorChecks"],checks:["breakChecks","topChecks"],
  new:["acl","preprint","held","replication"],
  independent:["replication","further"],further:["further"],older:["older"],
  complete:["acl","preprint","held","replication","further","older"]
};
export const groups=Object.fromEntries(Object.entries(subsets).map(([name,arms])=>
  [name,records.filter(p=>arms.includes(p.set))]));
const methods=["base","final","rank","gamma","gammaPlain","gammaAll","baseAll","finalAll","rankAll","rankTop"];
export function audit(){
  initial();
  const reports={};
  assert.equal(groups.independent.length,95);
  assert.equal(groups.further.length,48);
  assert.equal(groups.older.length+Object.keys(extra.excluded).length,57);
  const all=groups.complete;
  assert.equal(all.length,165+48+groups.older.length);
  assert.equal(new Set(all.map(r=>r.inputs)).size,all.length);
  for(const [name,rows]of Object.entries(groups)){
    const details=reports[name]={};
    for(const key of methods.filter(m=>rows.every(p=>Object.hasOwn(p,m)))){
      details[key]=recount(rows,"base",key);
    }
    assert.deepEqual(details.rank,details.final);
    details.order=recount(rows,"finalAll","rankAll");
    details.within=recount(rows,"rank","rankAll");
    if(details.gamma){
      details.vsGamma=recount(rows,"gamma","rank");
      details.forced=recount(rows,"gammaAll","rankAll");
    }
    const moves=rows.flatMap(r=>(r.moved??[]).map(([n,i])=>[r.key,n,i,r.kinds[n-1],r.finalAll[n-1],r.rankAll[n-1]]));
    const dashes=rows.flatMap(p=>(p.endDash??[]).map(i=>p.gamma[i-1]));
    details.notes={moves,dashes:dashes.length,near:dashes.filter(x=>x==="P").length};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),result=audit();
  if(args.includes("--bundles")){
    const built=verifyBuild();
    // More recent readers name the transfer build as their public
    // predecessor. Verify both links back to the original ordering run.
    const saved=bytes("tests/benchmark/folio-transfer-lock.json");
    assert.equal(sha(saved),"47dc61eb266232eddccc8ee6fd9a4ae56b4a7b4b73d8044c4bb3f4d7c0d1b9f0");
    const transfer=JSON.parse(saved);
    assert.equal(transfer.public,order.qa);
    assert(built.qa===order.qa||built.public===order.qa||built.public===transfer.qa);
  }
  const sets=args.filter(x=>!["--bundles","--json"].includes(x));
  for(const s of sets)assert(Object.hasOwn(result,s),"Unknown cohort "+s);
  const report=sets.length?Object.fromEntries(sets.map(s=>[s,result[s]])):result;
  if(args.includes("--json"))console.log(JSON.stringify(report,null,2));
  else for(const [s,r]of Object.entries(report)){
    const stats=r.rank.right;
    console.log("\n"+s+" · "+stats.papers+" pairs · "+stats.marks+" marks");
    console.table(methods.filter(m=>r[m]).map(method=>{
      const {right:v}=r[method],p=v.primary,d=v.difference;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:v.joined.exact,E:v.editorial.count-v.editorial.held-v.editorial.failed,
        U:v.unknown.placed_unknown,V:v.veto.bypassed,gain:d.gained,loss:d.lost,
        papers:[d.ahead,d.tied,d.behind].join("/")};
    }));
    console.log("Reordered:",r.notes.moves.length,"Gamma omitted only one line-end dash:",r.notes.dashes);
  }
}
