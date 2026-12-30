// Recount both tools from reopened PDFs. The all-first and the assisted
// outcomes are deliberately separate. Manual choices are never predictions.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {data as archive,groups as old,digest as parent,audit as previous} from "./folio-column.mjs";
import {recount,verifyBuild} from "./folio-reflow.mjs";
import {readerPaper,hyphenPapers} from "../web/folio-strata.js";

const raw=file=>readFileSync(new URL("../"+file,import.meta.url));
const sha=b=>createHash("sha256").update(b).digest("hex");
const sealed=(file,hash)=>{
  const b=raw(file);
  assert.equal(sha(b),hash,file);
  return JSON.parse(b);
};
const distance=sealed("docs/folio/distance.json","a4762f25bd53e68cab81ccab814499af9d63863c722cac3cb7650f35816da62b");
const build=sealed("tests/benchmark/folio-reader-lock.json","1381030c410dea32347df2d75d29ac828f5d6e915d899c6d0181697a19e5c050");
assert.equal(distance.format,"pageferry-distance-1");
assert.equal(distance.build,sha(raw("tests/benchmark/folio-reader-lock.json")));
assert.equal(distance.parent,parent);
assert.equal(distance.plan,build.studies.distance);
assert.deepEqual(distance.changes,[["fu65",51,"PPP","==="]]);
assert.deepEqual(distance.replayed,[old.extension.length,old.extension.reduce((a,p)=>a+p.kinds.length,0)]);
assert.equal(distance.papers.length,48);
for(const [filename,hash] of Object.entries({
  rectangles:"42a4534ef3240f2df7947dadc8010145f5eea3ca9dd7527554561929f51e4d3d",
  omissions:"2d34be6bf090a892465ddf99454d930fbedd1aae45ea45e06de01b9e0a56a261",
  witness:"4f48eed0bb69e48f0a59567a52be6cfd0c48e6dccc80d88dabaa3ac848577d0d",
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
  let i=0;
  for(const n of p.endDash??[]){
    assert(Number.isInteger(n)&&n>i&&"PJ".includes(p.kinds[n-1])&&p.gamma[n-1]==="P");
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

export const groups={...old,repair,distance:fresh,distanceWords:hyphenPapers(fresh,"joined")};
export const data={...archive,latest:distance};
export const digest=sha(JSON.stringify(data));
const studies=["repair","distance","distanceWords"];
export function audit(){
  const reports=previous();
  for(const group of studies){
    const ps=groups[group];
    const r=reports[group]={};
    for(const method of ["column","columnTop","columnAll","gamma","gammaPlain","gammaAll"]){
      r[method]=recount(ps,method.startsWith("column")?"gamma":"column",method);
    }
    r.direct=r.column;
    r.candidates=recount(ps,"gammaAll","columnAll");
    r.review=recount(ps,"column","columnAll");
    r.notes={dashes:ps.reduce((n,p)=>n+(p.endDash?.length??0),0)};
  }
  return reports;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.includes("--bundles")){
    assert.equal(verifyBuild().dist,build.dist);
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
    for(const method of ["column","gamma","columnAll","gammaAll"]){
      const {primary:p,editorial:e,unknown:u}=all[name][method].right;
      table[method]={count:p.count,exact:p.exact,near:p.near_only,other:p.other,held:p.held,
        failed:p.failed,edited:e.count,unknown:u.count,placed_unknown:u.placed_unknown};
    }
    console.table(table);
  }
}
