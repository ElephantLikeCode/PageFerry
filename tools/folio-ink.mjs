// Merge ordinal-only changes with the earlier, immutable geometry study.
// The exploratory challenge uses the same documents. It never contributes
// another pair to the main study, even when the generated note differs.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import {data as prior,digest as parent,groups as previous,audit as before} from "./folio-transfer.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenArms,hyphenPapers,inkArms,inkPapers} from "../web/folio-strata.js";

const file=name=>readFileSync(new URL("../"+name,import.meta.url));
const sha=s=>createHash("sha256").update(s).digest("hex");
const trial=name=>file("tests/benchmark/folio-"+name+"-lock.json");
const cut=file("docs/folio/ink.json"),block=JSON.parse(cut);
const fixed=trial("ink"),prototype=trial("next"),release=JSON.parse(fixed),draft=JSON.parse(prototype);
assert.equal(sha(cut),"cda697da5ad83d3bb38f511f96ba4c192f60a8010ab9eba9e8f673925243faf0");
assert.equal(block.format,"pageferry-ink-1");
assert.equal(parent,block.parent);
assert.equal(sha(fixed),block.lock);
assert.equal(sha(prototype),block.prototype);
assert.equal(release.prototype,block.prototype);
// The identifier allow-list was extended for the additional study arms.
// Reconstruct the exact earlier files, including their original patterns.
for(const [name,hash] of [["hyphens",block.letters],["omissions",block.omissions]]){
  const src=file("tests/benchmark/folio_"+name+".py").toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]");
  assert(src.includes("hijklmnopqrstu]"));
  assert.equal(sha(src.replace("hijklmnopqrstu]","hijklm]")),hash);
}
for(const k of ["grade","runner","selection","stress","public"]){
  assert.equal(release[k],draft[k],k);
}
assert.equal(block.stress,release.stress);
assert.equal(block.selection,release.selection);
assert.equal(release.public,prior.readers.lift);
assert.equal(block.alignment,release.alignment);
assert.deepEqual(block.readers,{...prior.readers,anchor:release.qa,draft:draft.qa});
const order=(ids,n)=>assert(ids.every((i,j)=>Number.isInteger(i)&&i>0&&i<=n&&(!j||ids[j-1]<i)));
const changed=new Map(block.edits.map(([k,id,edits])=>[k,{id,edits}]));
assert.equal(changed.size,block.edits.length);
const tails=["","Top","All"];
const rows=prior.papers.map(p=>{
  const q={...p},edit=changed.get(p.key);
  if(p.fragments?.lift)q.fragments={...p.fragments,anchor:p.fragments.lift};
  const fields=tails.map(s=>Array.from(p["lift"+s]));
  const support=Array.from(p.witness?.lift??"");
  if(edit){
    assert.equal(edit.id,p.inputs);
    const where=edit.edits.map(([i])=>i);
    order(where,p.kinds.length);
    assert(where.length>0);
    q.effect=[];
    for(const [n,reason,result]of edit.edits){
      assert.match(reason,/^[WHIRM]$/);
      const extra=p.kinds[n-1]==="U"&&!!p.witness;
      assert.equal(result.length,extra?4:3);
      fields.forEach((letters,j)=>{letters[n-1]=result[j]});
      if(extra){
        const i=Array.from(p.kinds.slice(0,n-1)).filter(c=>c==="U").length;
        assert(i<support.length);
        support[i]=result[3];
      }
      q.effect.push([n,reason]);
    }
    changed.delete(p.key);
  }
  for(const [i,tail]of tails.entries())q["anchor"+tail]=fields[i].join("");
  if(p.witness)q.witness={...p.witness,anchor:support.join("")};
  return q;
});
assert.equal(changed.size,0);
assert.deepEqual(block.checked,[rows.length,rows.reduce((s,p)=>s+p.kinds.length,0)]);
const expect=new Set();
for(const [prefix,n]of [["fm",64],["pm",334]]){
  for(let i=1;i<=n;i++)expect.add(prefix+String(i).padStart(String(n).length,"0"));
}
for(const [k,s] of Object.entries(block.excluded)){
  assert(expect.delete(k));
  assert(["empty","missing","unavailable","unsupported","failed"].includes(s));
}
const hosts=new Set(previous.expanded.map(p=>p.key));
for(const p of block.papers){
  assert(expect.delete(p.key));
  assert.match(p.inputs,/^[a-f0-9]{64}$/);
  const n=p.kinds.length,stress=p.key.startsWith("pm");
  assert.equal(p.set,stress?"ink":"next");
  if(stress){
    assert(hosts.delete(p.parent));
    assert.match(p.strata,/^[KRIS]+$/);
    assert.equal(n,p.strata.length);
    assert.match(p.kinds,/^[PU]+$/);
  }else{
    assert.match(p.kinds,/^[PJEU]+$/);
    order((p.press??[]).map(([i])=>i),n);
    for(const [i,mask]of p.press??[]){
      assert("PJ".includes(p.kinds[i-1])&&[1,2,3,6,7,15].includes(mask));
    }
    order(p.endDash??[],n);
    for(const i of p.endDash??[]){
      assert("PJ".includes(p.kinds[i-1])&&"Pp".includes(p.gamma[i-1]));
      assert(p.press.some(([j,b])=>j===i&&(b&1)));
    }
  }
  assert.deepEqual(Object.keys(p.witness).sort(),stress?["anchor","draft","gamma","lift"]:["anchor","gamma","lift"]);
  for(const m of ["gamma","lift","anchor",stress?"draft":"base"]){
    for(const s of (m==="gamma"?["","Plain","All"]:tails)){
      const series=p[m+s];
      assert.equal(series.length,n);
      if(series.includes("#"))assert(m==="base"&&s==="All"&&series==="#".repeat(n));
    }
  }
  rows.push(p);
}
assert(!expect.size);
for(const p of rows){
  const n=p.kinds.length;
  order((p.effect??[]).map(([i])=>i),n);
  const effects=new Map(p.effect??[]);
  for(const [i,reason]of effects){
    assert.match(reason,/^[WHIRM]$/);
    if(reason==="R")assert.equal(p.anchor[i-1],".");
  }
  for(const tail of tails){
    const after=p["anchor"+tail],was=p["lift"+tail];
    assert.equal(after.length,n);
    for(let i=0;i<n;i++)assert(was[i]===after[i]||effects.has(i+1));
  }
}
export const data={format:"pageferry-ink-1",parent,readers:block.readers,
  excluded:{...prior.excluded,...block.excluded},papers:rows};
export const digest=sha(JSON.stringify(data));
const byKey=new Map(rows.map(p=>[p.key,p]));
assert.equal(byKey.size,rows.length);
export const groups={};
for(const [name,list]of Object.entries(previous)){
  groups[name]=Object.hasOwn(hyphenArms,name)?null:list.map(p=>byKey.get(p.key));
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
groups.next=rows.filter(p=>p.set==="next");
groups.combined=[...groups.expanded,...groups.next];
groups.spelling=hyphenPapers(groups.combined,"joined");
groups.ink=rows.filter(p=>p.set==="ink");
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
assert.equal(groups.combined.length,new Set(groups.combined.map(p=>p.inputs)).size);
assert.equal(groups.combined.length,397);
assert.equal(groups.ink.length,272);
assert.equal(Object.keys(inkArms).reduce((sum,k)=>sum+groups[k].reduce((s,p)=>s+p.kinds.length,0),0),1259);

const names=["base","lift","anchor","draft","gamma","gammaPlain","liftAll","anchorTop","anchorAll","draftAll","gammaAll","baseAll"];
export function audit(){
  const old=before(),reports={};
  for(const [name,ps]of Object.entries(groups)){
    const r=reports[name]={...old[name]};
    const use=ps.every(p=>p.base)?"base":"lift";
    for(const method of names.filter(m=>ps.every(p=>Object.hasOwn(p,m)))){
      if(!r[method])r[method]=recount(ps,use,method);
    }
    r.update=recount(ps,"lift","anchor");
    r.manual=recount(ps,"anchor","anchorAll");
    if(r.gamma){
      r.vsCurrent=recount(ps,"gamma","anchor");
      r.accepted=recount(ps,"gammaAll","anchorAll");
    }
    if(r.draft)r.amendment=recount(ps,"draft","anchor");
    r.notes={...r.notes,dashes:ps.reduce((s,p)=>s+(p.endDash?.length??0),0),
      effects:ps.flatMap(p=>(p.effect??[]).map(([i,t])=>[p.key,(p.index?.[i-1]??i-1)+1,t,p.kinds[i-1],p.lift[i-1],p.anchor[i-1]]))};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),results=audit();
  if(args.includes("--bundles")){
    const current=verifyBuild();
    assert(current.qa===release.qa||current.anchor===release.qa);
  }
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const s of sets)assert(Object.hasOwn(results,s),"Unknown cohort "+s);
  const show=sets.length?Object.fromEntries(sets.map(s=>[s,results[s]])):results;
  if(args.includes("--json"))console.log(JSON.stringify(show,null,2));
  else for(const [name,r]of Object.entries(show)){
    const stats=r.anchor.right;
    console.log("\n"+name+" · "+stats.papers+" pairs · "+stats.marks+" marks");
    console.table(names.filter(m=>r[m]).map(method=>{
      const {right:v}=r[method],p=v.primary;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:v.joined.exact,E:v.editorial.count-v.editorial.held-v.editorial.failed,
        U:v.unknown.placed_unknown,V:v.veto.bypassed};
    }));
    const {gained,lost,ahead,tied,behind}=r.update.right.difference;
    console.log("Since preceding release:",{gained,lost,ahead,tied,behind},"Changed marks:",r.notes.effects.length);
  }
}
