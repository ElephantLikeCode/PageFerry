// Rebuild the new comparison from anonymous classifications. A paper
// contributes the same set of notes to every engine in one comparison.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as prior,digest as parent,groups as previous,audit as oldAudit} from "./folio-ink.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenPapers,hyphenArms,inkPapers,inkArms} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const lock=raw("tests/benchmark/folio-press-lock.json"),build=JSON.parse(lock);
const bytes=raw("docs/folio/press.json"),patch=JSON.parse(bytes);
assert.equal(sha(bytes),"242760e13a1c731563cea51e0e6bcd09d3968de5704533facc1da7d82a672dda");
assert.equal(patch.format,"pageferry-press-1");
assert.equal(patch.parent,parent);
assert.equal(patch.lock,sha(lock));
assert.equal(build.anchor,prior.readers.anchor);
assert.equal(build.alignment,patch.alignment);
assert.deepEqual(build.plans,patch.plans);
for(const [file,seal] of [["hyphens",patch.letters],["omissions",patch.omissions]]){
  const src=raw("tests/benchmark/folio_"+file+".py").toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]");
  assert(src.includes("hijklmnopqrstu]"));
  assert.equal(sha(src.replace("hijklmnopqrstu]","hijklmnop]")),seal);
}
assert.deepEqual(patch.readers,{...prior.readers,peer:build.qa});
assert.deepEqual(patch.checked,[prior.papers.length,prior.papers.reduce((n,p)=>n+p.kinds.length,0)]);
const changes=new Map(patch.edits.map(([key,seal,edits])=>[key,{seal,edits}]));
assert.equal(changes.size,patch.edits.length);
const variants=["","Top","All"];
function ordered(indices,n){
  assert(indices.every((i,j)=>Number.isInteger(i)&&i>=1&&i<=n&&(!j||i>indices[j-1])));
}
const rows=prior.papers.map(p=>{
  const edit=changes.get(p.key),item={...p};
  const values=variants.map(t=>Array.from(p["anchor"+t]));
  const corroboration=Array.from(p.witness?.anchor??"");
  if(edit){
    assert.equal(edit.seal,p.inputs);
    assert(edit.edits.length);
    item.upgrades=edit.edits.map(([id,reason,result])=>{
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
  variants.forEach((t,i)=>item["peer"+t]=values[i].join(""));
  if(p.fragments?.anchor)item.fragments={...p.fragments,peer:p.fragments.anchor};
  if(p.witness)item.witness={...p.witness,peer:corroboration.join("")};
  return item;
});
assert.equal(changes.size,0);
const selected=new Map();
for(const [prefix,group,n]of [["fn","journal",24],["fo","external",48],["fp","late",82]]){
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
  assert.deepEqual(Object.keys(p.witness).sort(),["anchor","gamma","peer"]);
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
  for(const m of ["anchor","peer","gamma"]){
    for(const t of (m==="gamma"?["","Plain","All"]:variants))assert.equal(p[m+t].length,n);
  }
  rows.push(p);
}
assert(!selected.size);
for(const p of rows){
  const n=p.kinds.length;
  const moves=new Map(p.upgrades??[]);
  ordered((p.upgrades??[]).map(([i])=>i),n);
  for(const [i,reason]of moves){
    assert.match(reason,/^[SQNM]$/);
    if(reason==="Q")assert.equal(p.peer[i-1],".");
    if(reason==="N")assert.equal(p.anchor[i-1],".");
  }
  for(const t of variants){
    const a=p["anchor"+t],b=p["peer"+t];
    assert.equal(b.length,n);
    for(let i=0;i<n;i++)assert(a[i]===b[i]||moves.has(i+1),p.key);
  }
}
export const data={format:patch.format,parent,readers:patch.readers,
  excluded:{...prior.excluded,...patch.excluded},papers:rows};
export const digest=sha(JSON.stringify(data));
const lookup=new Map(rows.map(p=>[p.key,p]));
assert.equal(lookup.size,rows.length);
export const groups={};
for(const [name,list]of Object.entries(previous)){
  if(name!=="spelling"&&!Object.hasOwn(hyphenArms,name)&&!Object.hasOwn(inkArms,name)){
    groups[name]=list.map(p=>lookup.get(p.key));
    assert(groups[name].every(v=>v));
  }
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
for(const name of ["journal","external","late"])groups[name]=rows.filter(p=>p.set===name);
groups.spelling=hyphenPapers(groups.combined,"joined");
groups.blind=[...groups.external,...groups.late];
groups.freshWords=hyphenPapers(groups.blind,"joined");
groups.overall=[...groups.combined,...groups.journal,...groups.blind];
assert.equal(groups.overall.length,397+154-Object.keys(patch.excluded).length);
assert.equal(new Set(groups.overall.map(p=>p.inputs)).size,groups.overall.length);

const names=["gamma","gammaAll","gammaPlain","anchor","anchorAll","anchorTop","peer","peerTop","peerAll"];
export function audit(){
  const old=oldAudit(),reports={};
  for(const [key,ps]of Object.entries(groups)){
    const r=reports[key]={...old[key]};
    const ref=ps.every(p=>p.base)?"base":"anchor";
    for(const m of names)if(!r[m]&&ps.every(p=>p[m]))r[m]=recount(ps,ref,m);
    r.edition=recount(ps,"anchor","peer");
    r.review=recount(ps,"peer","peerAll");
    if(r.gamma){
      r.direct=recount(ps,"gamma","peer");
      r.candidates=recount(ps,"gammaAll","peerAll");
    }
    if(r.lift)r.published=recount(ps,"lift","peer");
    r.notes={...r.notes,dashes:ps.reduce((a,p)=>a+(p.endDash?.length??0),0),
      upgrades:ps.flatMap(p=>(p.upgrades??[]).map(([i,why])=>[
        p.key,(p.index?.[i-1]??i-1)+1,why,p.kinds[i-1],p.anchor[i-1],p.peer[i-1]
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
      assert.equal(checked.peer,build.qa);
      if(checked.proof){
        const path="tests/benchmark/folio-proof-lock.json";
        if(checked.pages){
          const child="tests/benchmark/folio-quotation-lock.json";
          assert.equal(checked.previous,sha(raw(child)));
          assert.equal(JSON.parse(raw(child)).previous,sha(raw(path)));
        }else assert.equal(checked.previous,sha(raw(path)));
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
    const v=r.peer.right;
    console.log("\n"+k+" · "+v.papers+" pairs · "+v.marks+" marks");
    console.table(["base","lift",...names].filter(m=>r[m]).map(method=>{
      const {right:s}=r[method],p=s.primary;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:s.joined.exact,E:s.editorial.count-s.editorial.held-s.editorial.failed,
        U:s.unknown.placed_unknown,V:s.veto.bypassed};
    }));
    const {gained,lost,ahead,tied,behind}=r.edition.right.difference;
    console.log("Against the ink reader:",{gained,lost,ahead,tied,behind},"Validated changes:",r.notes.upgrades.length);
  }
}
