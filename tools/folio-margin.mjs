// Reconstruct the frozen reader from sparse changes and a held-out
// independent set of proceedings. Never mix a shared review with automatic output.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as prior,digest as parent,groups as previous,audit as earlier} from "./folio-quotation.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenPapers,hyphenArms,inkPapers,inkArms} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const lock=raw("tests/benchmark/folio-margin-lock.json"),build=JSON.parse(lock);
assert.equal(sha(lock),"4169e1a7c235d38ed1894bedc270d0052093aeb8fbd86a30c8170c1be60df3f9");
const bytes=raw("docs/folio/margin.json"),patch=JSON.parse(bytes);
assert.equal(sha(bytes),"4a57836c1124e5867bb90700ab0901ac519a6d8c79f00da56a815c325be2ab8e");
assert.equal(patch.format,"pageferry-margin-1");
assert.equal(patch.parent,parent);
assert.equal(patch.lock,sha(lock));
assert.equal(build.pages,prior.readers.pages);
assert.equal(build.alignment,patch.alignment);
assert.deepEqual(patch.plans,build.plans);
assert.equal(build.previous,"0e2825a9adb2eee32faeaa90e81dd44e62b5826a0ce0babf8272fe272fdd0fa0");
assert.equal(build.plans.proceedings,"d877b484ee76fff986b3c65788ae92245084bf98ac34d7a4edaddf1acda885b0");
assert.equal(sha(raw("tests/benchmark/folio_proceedings.py")),"217ddb476566a591cfeff39b5799884c08bff5721ec4ccf8efd9e3f578818316");
for(const [file,pin]of [["folio_hyphens.py",patch.letters],["folio_omissions.py",patch.omissions]]){
  const text=raw("tests/benchmark/"+file).toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]");
  assert.equal(text.split("hijklmnopqrstu]").length,2);
  assert.equal(sha(text.replace("hijklmnopqrstu]","hijklmnopqrs]")),pin);
}
assert.deepEqual(patch.readers,{...prior.readers,margin:build.qa});
assert.deepEqual(patch.checked,[prior.papers.length,prior.papers.reduce((n,p)=>n+p.kinds.length,0)]);
const changes=new Map(patch.edits.map(([key,seal,edits])=>[key,{seal,edits}]));
assert.equal(changes.size,patch.edits.length);
const variants=["","Top","All"];
function ordered(indices,n){
  assert(indices.every((i,j)=>Number.isInteger(i)&&i>=1&&i<=n&&(!j||i>indices[j-1])));
}
const rows=prior.papers.map(p=>{
  const edit=changes.get(p.key),item={...p};
  delete item.together;
  const values=variants.map(t=>Array.from(p["pages"+t]));
  const corroboration=Array.from(p.witness?.pages??"");
  if(edit){
    assert.equal(edit.seal,p.inputs);
    assert(edit.edits.length);
    item.marginChanges=edit.edits.map(([id,reason,result])=>{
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
  variants.forEach((t,i)=>item["margin"+t]=values[i].join(""));
  if(p.fragments?.pages)item.fragments={...p.fragments,margin:p.fragments.pages};
  if(p.witness)item.witness={...p.witness,margin:corroboration.join("")};
  return item;
});
assert.equal(changes.size,0);
const selected=new Map();
for(const [prefix,group,n]of [["fs","proceedings",98]]){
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
  assert.deepEqual(Object.keys(p.witness).sort(),["gamma","margin","pages"]);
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
  for(const m of ["pages","margin","gamma"]){
    for(const t of (m==="gamma"?["","Plain","All"]:variants))assert.equal(p[m+t].length,n);
  }
  rows.push(p);
}
assert(!selected.size);
const together=new Map(Object.entries(patch.groups));
for(const p of rows){
  const n=p.kinds.length;
  const moves=new Map(p.marginChanges??[]);
  ordered((p.marginChanges??[]).map(([i])=>i),n);
  for(const [i,reason]of moves){
    assert.match(reason,/^[DBM]$/);
    if(reason==="D")assert.equal(p.pages[i-1],".");
  }
  for(const t of variants){
    const a=p["pages"+t],b=p["margin"+t];
    assert.equal(b.length,n);
    for(let i=0;i<n;i++)assert(a[i]===b[i]||moves.has(i+1),p.key);
  }
  if(together.has(p.key)){
    const groups=together.get(p.key);
    const numbers=groups.flat();
    assert(groups.length&&groups.every(g=>g.length>=2&&g.length<=12));
    ordered([...numbers].sort((a,b)=>a-b),n);
    assert(numbers.every(i=>p.margin[i-1]==="."));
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
  if(["freshWords","spelling","followWords","findingWords","retestWords","allWords"].includes(name)||Object.hasOwn(hyphenArms,name)||Object.hasOwn(inkArms,name))continue;
  groups[name]=list.map(p=>lookup.get(p.key));
  assert(groups[name].every(v=>v));
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
groups.proceedings=rows.filter(p=>p.set==="proceedings");
groups.prior=groups.overall;
groups.overall=[...groups.prior,...groups.proceedings];
assert.equal(groups.prior.length,712);
assert.equal(groups.overall.length,810-Object.keys(patch.excluded).length);
assert.equal(new Set(groups.overall.map(p=>p.inputs)).size,groups.overall.length);
for(const [key,from]of Object.entries({
  spelling:"combined",freshWords:"blind",followWords:"follow",retestWords:"retest",
  findingWords:"findings",priorWords:"prior",allWords:"overall",conferenceWords:"proceedings"
}))groups[key]=hyphenPapers(groups[from],"joined");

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
      else if(p.marginAll[i-1]==="=")a.exact++;
      else a.other++;
    }
  }
  return a;
}
const names=["gamma","gammaAll","gammaPlain","pages","pagesTop","pagesAll","margin","marginTop","marginAll"];
export function audit(){
  const old=earlier(),reports={};
  for(const [key,ps]of Object.entries(groups)){
    if(!ps.length)continue;
    const r=reports[key]={...(key==="overall"||key==="allWords"?{}:old[key==="prior"?"overall":key==="priorWords"?"allWords":key])};
    for(const m of names)if(!r[m]&&ps.every(p=>p[m]))r[m]=recount(ps,"pages",m);
    r.change=recount(ps,"pages","margin");
    r.choices=recount(ps,"pagesAll","marginAll");
    r.review=recount(ps,"margin","marginAll");
    if(r.gamma){
      r.direct=recount(ps,"gamma","margin");
      r.candidates=recount(ps,"gammaAll","marginAll");
    }
    if(r.lift)r.published=recount(ps,"lift","margin");
    r.notes={...r.notes,dashes:ps.reduce((a,p)=>a+(p.endDash?.length??0),0),
      together:offers(ps),changes:ps.flatMap(p=>(p.marginChanges??[]).map(([i,why])=>[
        p.key,(p.index?.[i-1]??i-1)+1,why,p.kinds[i-1],p.pages[i-1],p.margin[i-1],
        p.pagesAll[i-1],p.marginAll[i-1]
      ]))};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.includes("--bundles")){
    const checked=verifyBuild();
    if(checked.qa===build.qa)assert.equal(checked.alignment,build.alignment);
    else{
      assert.equal(checked.margin,build.qa);
      assert.equal(checked.previous,sha(lock));
    }
  }
  const all=audit();
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const k of sets)assert(Object.hasOwn(all,k),"Unknown sample "+k);
  const output=sets.length?Object.fromEntries(sets.map(k=>[k,all[k]])):all;
  if(args.includes("--json"))console.log(JSON.stringify(output,null,2));
  else for(const [k,r]of Object.entries(output)){
    const v=r.margin.right;
    console.log("\n"+k+" · "+v.papers+" pairs · "+v.marks+" marks");
    console.table(["base","lift",...names].filter(m=>r[m]).map(method=>{
      const {right:s}=r[method],p=s.primary;
      return {method,exact:p.exact,near:p.near_only,other:p.other,held:p.held,failed:p.failed,
        joined:s.joined.exact,E:s.editorial.count-s.editorial.held-s.editorial.failed,
        U:s.unknown.placed_unknown,V:s.veto.bypassed};
    }));
    const {gained,lost,ahead,tied,behind}=r.change.right.difference;
    console.log("Automatic changes",{gained,lost,ahead,tied,behind});
    console.log("Changes after accepting suggestions",r.choices.right.difference);
    if(r.notes.together.groups)console.log("Review offers",r.notes.together);
  }
}
