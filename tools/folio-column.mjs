// Reconstruct the frozen reader from sparse changes and a held-out
// pair of independent revision cohorts. Never mix a shared review with automatic output.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as prior,digest as parent,groups as previous,audit as earlier} from "./folio-margin.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {hyphenPapers,hyphenArms,inkPapers,inkArms} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const lock=raw("tests/benchmark/folio-column-lock.json"),build=JSON.parse(lock);
assert.equal(sha(lock),"0c217eb8d9bf0563b1b658a67d88f4c8b50ea46b300796e6706fd9572961d72f");
const bytes=raw("docs/folio/column.json"),patch=JSON.parse(bytes);
assert.equal(sha(bytes),"c8fc6f5825b6d41d79cc93ca1752b8b0e52a46b9f1584efbb398c4171001bd6e");
assert.equal(patch.format,"pageferry-column-1");
assert.equal(patch.parent,parent);
assert.equal(patch.lock,sha(lock));
assert.equal(build.margin,prior.readers.margin);
assert.equal(build.alignment,patch.alignment);
assert.deepEqual(patch.plans,build.plans);
assert.equal(build.previous,"4169e1a7c235d38ed1894bedc270d0052093aeb8fbd86a30c8170c1be60df3f9");
assert.equal(build.plans.proceedings,"d877b484ee76fff986b3c65788ae92245084bf98ac34d7a4edaddf1acda885b0");
assert.equal(build.plans.reports,"05218a60b574c9a6e2f17d06fef2ec17fb47728855e82e195d9597b2565f0448");
assert.equal(build.plans.editions,"b5a0408e0946f96204308ba74afb71a65799ab126bb497b4f0904911ca811130");
assert.equal(sha(raw("tests/benchmark/folio_reports.py")),"c0349ef0706ad9eff3dc78b24dd1b23a7064e3f3038ff26191e0453f9b492b0c");
assert.equal(sha(raw("tests/benchmark/folio_editions.py")),"78b92c0f378997dab2c5e3eeb7c6b804cb724c350cd3202cd87b8629f5835400");
assert.equal(sha(raw("tests/benchmark/folio_proceedings.py")),"217ddb476566a591cfeff39b5799884c08bff5721ec4ccf8efd9e3f578818316");
assert.equal(patch.letters,sha(raw("tests/benchmark/folio_hyphens.py")));
assert.equal(patch.omissions,sha(raw("tests/benchmark/folio_omissions.py").toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]")));
assert.deepEqual(patch.readers,{...prior.readers,column:build.qa});
assert.deepEqual(patch.checked,[prior.papers.length,prior.papers.reduce((n,p)=>n+p.kinds.length,0)]);
const changes=new Map(patch.edits.map(([key,seal,edits])=>[key,{seal,edits}]));
assert.equal(changes.size,patch.edits.length);
const variants=["","Top","All"];
function ordered(indices,n){
  assert(indices.every((i,j)=>Number.isInteger(i)&&i>=1&&i<=n&&(!j||i>indices[j-1])));
}
const segments=new Map(Object.entries(patch.segments));
const rows=prior.papers.map(p=>{
  const edit=changes.get(p.key),item={...p};
  delete item.together;
  const values=variants.map(t=>Array.from(p["margin"+t]));
  const corroboration=Array.from(p.witness?.margin??"");
  if(edit){
    assert.equal(edit.seal,p.inputs);
    assert(edit.edits.length);
    item.columnChanges=edit.edits.map(([id,reason,result])=>{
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
  variants.forEach((t,i)=>item["column"+t]=values[i].join(""));
  if(segments.has(p.key)){
    const n=segments.get(p.key);
    assert(Number.isInteger(n)&&n>0&&n<=p.kinds.length);
    item.fragments={...p.fragments,column:n};
    segments.delete(p.key);
  }
  if(p.witness)item.witness={...p.witness,column:corroboration.join("")};
  return item;
});
assert.equal(changes.size,0);
assert.equal(segments.size,0);
const selected=new Map();
for(const [prefix,group,n]of [["ft","reports",60],["fu","editions",98]]){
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
  assert.deepEqual(Object.keys(p.witness).sort(),["column","gamma","margin"]);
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
  for(const m of ["margin","column","gamma"]){
    for(const t of (m==="gamma"?["","Plain","All"]:variants))assert.equal(p[m+t].length,n);
  }
  rows.push(p);
}
assert(!selected.size);
const together=new Map(Object.entries(patch.groups));
for(const p of rows){
  const n=p.kinds.length;
  const moves=new Map(p.columnChanges??[]);
  ordered((p.columnChanges??[]).map(([i])=>i),n);
  for(const [i,reason]of moves){
    assert.match(reason,/^[RSQAM]$/);
    if(reason==="R")assert.equal(p.column[i-1],".");
  }
  for(const t of variants){
    const a=p["margin"+t],b=p["column"+t];
    assert.equal(b.length,n);
    for(let i=0;i<n;i++)assert(a[i]===b[i]||moves.has(i+1),p.key);
  }
  if(together.has(p.key)){
    const groups=together.get(p.key);
    const numbers=groups.flat();
    assert(groups.length&&groups.every(g=>g.length>=2&&g.length<=12));
    ordered([...numbers].sort((a,b)=>a-b),n);
    assert(numbers.every(i=>p.column[i-1]==="."));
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
  if(["freshWords","spelling","followWords","findingWords","retestWords","allWords","priorWords","conferenceWords"].includes(name)||Object.hasOwn(hyphenArms,name)||Object.hasOwn(inkArms,name))continue;
  groups[name]=list.map(p=>lookup.get(p.key));
  assert(groups[name].every(v=>v));
}
for(const name of Object.keys(hyphenArms))groups[name]=hyphenPapers(groups.expanded,name);
for(const name of Object.keys(inkArms))groups[name]=inkPapers(groups.ink,name);
groups.reports=rows.filter(p=>p.set==="reports");
groups.editions=rows.filter(p=>p.set==="editions");
groups.extension=[...groups.reports,...groups.editions];
groups.exposed=groups.overall;
groups.overall=[...groups.exposed,...groups.extension];
assert.equal(groups.exposed.length,809);
assert.equal(groups.overall.length,967-Object.keys(patch.excluded).length);
assert.equal(new Set(groups.overall.map(p=>p.inputs)).size,groups.overall.length);
for(const [key,from]of Object.entries({
  spelling:"combined",freshWords:"blind",followWords:"follow",retestWords:"retest",
  findingWords:"findings",priorWords:"prior",allWords:"overall",conferenceWords:"proceedings",
  exposedWords:"exposed",extensionWords:"extension",reportWords:"reports",editionWords:"editions"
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
      else if(p.columnAll[i-1]==="=")a.exact++;
      else a.other++;
    }
  }
  return a;
}
const names=["gamma","gammaAll","gammaPlain","pages","pagesTop","pagesAll","margin","marginTop","marginAll","column","columnTop","columnAll"];
export function audit(){
  const old=earlier(),reports={};
  for(const [key,ps]of Object.entries(groups)){
    if(!ps.length)continue;
    const r=reports[key]={...(key==="overall"||key==="allWords"?{}:old[key==="exposed"?"overall":key==="exposedWords"?"allWords":key])};
    for(const m of names)if(!r[m]&&ps.every(p=>p[m]))r[m]=recount(ps,"margin",m);
    r.change=recount(ps,"margin","column");
    if(ps.every(p=>p.pages))r.beforeParagraph=recount(ps,"pages","column");
    r.choices=recount(ps,"marginAll","columnAll");
    r.review=recount(ps,"column","columnAll");
    if(r.gamma){
      r.direct=recount(ps,"gamma","column");
      r.candidates=recount(ps,"gammaAll","columnAll");
    }
    if(r.lift)r.published=recount(ps,"lift","column");
    r.notes={...r.notes,dashes:ps.reduce((a,p)=>a+(p.endDash?.length??0),0),
      together:offers(ps),changes:ps.flatMap(p=>(p.columnChanges??[]).map(([i,why])=>[
        p.key,(p.index?.[i-1]??i-1)+1,why,p.kinds[i-1],p.margin[i-1],p.column[i-1],
        p.marginAll[i-1],p.columnAll[i-1]
      ]))};
  }
  return reports;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.includes("--bundles")){
    const checked=verifyBuild();
    assert.equal(checked.qa,build.qa);
    assert.equal(checked.alignment,build.alignment);
  }
  const all=audit();
  const sets=args.filter(s=>!["--bundles","--json"].includes(s));
  for(const k of sets)assert(Object.hasOwn(all,k),"Unknown sample "+k);
  const output=sets.length?Object.fromEntries(sets.map(k=>[k,all[k]])):all;
  if(args.includes("--json"))console.log(JSON.stringify(output,null,2));
  else for(const [k,r]of Object.entries(output)){
    const v=r.column.right;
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
