// Recount anonymous classifications. Offline, no third-party dependencies.
// Pass --bundles when also checking locally rebuilt candidate HTML files.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {newComparison, comparePaper, comparisonReport} from "../_build/js/release/build/study/study.js";

const raw = name => readFileSync(new URL("../" + name, import.meta.url));
const sha = name => createHash("sha256").update(raw(name)).digest("hex");
const json = name => JSON.parse(raw(name).toString("utf8"));
export const digest = sha("docs/folio/reflow.json");
export const data = json("docs/folio/reflow.json");
const expected = {
  history:[83,4846], fifth:[32,1789], acl:[46,2616], preprint:[32,1435],
  held:[40,2057], replication:[47,2136], edges:[76,2026],
  priorChecks:[87,87], breakChecks:[55,55], topChecks:[24,24]
};
const prefixes = {
  fa:"history", fb:"history", fc:"history", fd:"fifth", fe:"acl", ff:"preprint", fg:"edges",
  fh:"held", fi:"replication", pc:"priorChecks", pd:"priorChecks", pl:"priorChecks",
  pe:"priorChecks", px:"breakChecks", py:"breakChecks", pz:"topChecks"
};
const original = new Map(json("docs/folio/marks.json").papers.map(p=>[p.key,p]));
const first = "tests/benchmark/folio-reflow-lock.json";
const second = "tests/benchmark/folio-replication-lock.json";
// One manifest and the last newline of six source files had CRLF. Git presents
// LF in a clean checkout. Reconstruct those historical bytes only for
// the known LF files, without normalizing arbitrary mixed line endings,
// parsed JSON, trailing spaces, or any other source.
const terminalCRLF=new Set([
  "grade.py","match.mjs","gold.py","acl_stage.py","acl_blind.py","acl_boundary.py"
].map(name=>"tests/benchmark/"+name));
export function frozenHash(name) {
  if(name!==second&&!terminalCRLF.has(name))return sha(name);
  const buf = raw(name);
  if (buf.includes(13)) return createHash("sha256").update(buf).digest("hex");
  const text = buf.toString("utf8");
  assert(Buffer.from(text).equals(buf));
  let original;
  if (name === second) original = text.replaceAll("\n","\r\n");
  else {
    assert(text.endsWith("\n"),name);
    original = text.slice(0,-1) + "\r\n";
  }
  return createHash("sha256").update(original).digest("hex");
}
const initial = json(first), last = json(second);
const external = ["acl","preprint","held","replication"];
const methods = ["base","reader","final","gamma","gammaPlain","gammaAll","baseAll","readerAll","finalAll",
                 "baseTop","readerTop","finalTop"];
const saved = [["fh21","baseAll"],["fh21","readerAll"],["fi43","baseAll"]];
const valid = /^(?:f[abcdefghi]\d{2}|p[cdelxyz]\d{3})$/;
function verifyPacket() {
  assert.equal(data.format,"pageferry-reflow-1");
  assert.equal(digest,"b02eac594beb5f282c73aca8e87b88136a1ff959e0dfdc7c4d97665ce3c2ef95");
  assert.deepEqual(data.readers,{base:initial.other, reader:initial.qa, final:last.qa});
  assert.equal(data.readers.base,last.public);
  assert.deepEqual(data.locks,{held:sha(first), replication:frozenHash(second)});
  assert.equal(data.plans["replication/plan"],last.selection);
  assert.equal(data.bundle,last.dist);
  assert.equal(data.alignment,last.alignment);
  assert.equal(last.grade, initial.grade);
  assert.equal(last.runner, initial.runner);
  assert.equal(frozenHash("tests/benchmark/grade.py"),last.grade);
  assert.equal(frozenHash("tests/benchmark/match.mjs"),last.runner);
  for (const [k, v] of Object.entries(initial.plans)) assert.equal(data.plans[k],v);
  assert.deepEqual(data.excluded,{fg25:"empty",fg27:"empty",fi23:"missing"});
  const keys=new Set(), reused=new Set(), prior=new Set();
  for (const p of data.papers) {
    assert.match(p.key,valid);
    assert(!keys.has(p.key) && !Object.hasOwn(data.excluded,p.key));
    keys.add(p.key);
    assert.equal(p.set,prefixes[p.key.slice(0,2)]);
    assert.match(p.inputs,/^[0-9a-f]{64}$/);
    assert.match(p.kinds,p.set.endsWith("Checks") ? /^[PJV]$/ : /^[PJEU]+$/);
    const hasWitness=external.includes(p.set);
    assert.equal(Boolean(p.witness),hasWitness);
    if (hasWitness) assert.deepEqual(Object.keys(p.witness).sort(),["final","gamma"]);
    if (p.set==="edges") {
      assert.match(p.reuses,/^f[ef]\d\d$/);
      assert(keys.has(p.reuses)&&!reused.has(p.reuses));
      reused.add(p.reuses);
    } else assert(!p.reuses);
    if (p.set==="held") assert(Object.hasOwn(initial.sample,p.key));
    if (original.has(p.key)) {
      const o=original.get(p.key);
      prior.add(p.key);
      for (const s of ["inputs","kinds","gamma","gammaPlain","gammaAll","supplement"]) {
        assert.equal(p[s],o[s],p.key+" "+s);
      }
      for (const s of ["","Top","All"]) assert.equal(p["base"+s],o["reader"+s],p.key+s);
    }
    for (const m of methods) {
      const required = m.startsWith("reader") ? !["replication","topChecks"].includes(p.set)
        : m.startsWith("gamma") ? !["breakChecks","topChecks"].includes(p.set) : true;
      assert.equal(Object.hasOwn(p,m),required,p.key+" "+m);
      if (!required) continue;
      assert.equal(p[m].length,p.kinds.length,p.key);
      const unavailable=saved.some(([k,n])=>k===p.key&&n===m);
      assert.equal(p[m].includes("#"),unavailable,p.key+" "+m);
      if (unavailable) assert.equal(p[m],"#".repeat(p.kinds.length));
    }
    for (const [m,n] of Object.entries(p.fragments??{})) {
      assert(["base","reader","final"].includes(m) && Object.hasOwn(p,m));
      assert(Number.isInteger(n) && n>0 && n<=p.kinds.length && !p[m+"All"].includes("#"));
    }
  }
  assert.equal(prior.size,original.size);
  assert.equal(keys.size,522);
  assert.equal(reused.size,76);
}
verifyPacket();

// The two new sample prefixes extend a file-name whitelist. Verify
// the exact original algorithm, allowing only those two extra letters.
function registeredScript(name,prior="hijklmnop]"){
  const path="tests/benchmark/"+name;
  if(name!=="folio_rectangles.py"&&name!=="folio_witness.py")return frozenHash(path);
  const source=raw(path).toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstu]");
  assert.equal(source.split("hijklmnopqrstu]").length,2);
  return createHash("sha256").update(source.replace("hijklmnopqrstu]",prior)).digest("hex");
}

export function verifyBuild(){
  // Keep the original experiment frozen. A newer reader can reuse the
  // source check without replacing historical inputs or output hashes.
  const path = "tests/benchmark/folio-order-lock.json";
  assert.equal(sha(path),"948e650847f7e754de382dd75c8dea4bb280500e92e341488dcd30864c9a2bd6");
  const newer = json(path);
  assert.equal(newer.public,last.qa);
  assert.equal(newer.grade,last.grade);
  assert.equal(newer.runner,last.runner);
  const pin="tests/benchmark/folio-transfer-lock.json";
  const ui="tests/benchmark/folio-presentation-lock.json";
  assert.equal(sha(pin),"47dc61eb266232eddccc8ee6fd9a4ae56b4a7b4b73d8044c4bb3f4d7c0d1b9f0");
  assert.equal(sha(ui),"caf0222c39dbb9421aa9fbbf491c9be3e7a14aef3d7baf5e3daca5a52346bcec");
  const transfer=json(pin),view=json(ui);
  assert.equal(transfer.public,newer.qa);
  assert.equal(transfer.grade,newer.grade);
  assert.equal(transfer.runner,newer.runner);
  assert.equal(view.parent,sha(pin));
  assert.equal(view.qa,transfer.qa);
  assert.equal(view.alignment,transfer.alignment);
  const qa=sha("qa/PageFerry-Folio.html");
  const dist=sha("dist/PageFerry-Folio.html");
  const proto="tests/benchmark/folio-next-lock.json", saved="tests/benchmark/folio-ink-lock.json";
  assert.equal(sha(proto),"0314b1825faa3cc624a328a33e4b343ffa3124e1b7cd280a6692f3450c8acfea");
  assert.equal(sha(saved),"1beb9d263951674ddb52b7ddfef3b0c4a0976d9919945e5b0bbb697c91718eaa");
  const draft=json(proto),ink=json(saved);
  assert.equal(ink.prototype,sha(proto));
  assert.equal(ink.public,transfer.qa);
  for(const field of ["public","grade","runner","selection","stress"])assert.equal(draft[field],ink[field]);
  for(const field of ["grade","runner"])assert.equal(transfer[field],ink[field]);
  assert.deepEqual(Object.keys(ink.sources),Object.keys(draft.sources));
  assert.deepEqual(Object.keys(ink.sources).filter(n=>ink.sources[n]!==draft.sources[n]),["citation/operator.mbt"]);
  const pressPath="tests/benchmark/folio-press-lock.json";
  assert.equal(sha(pressPath),"2e46afa1faf0adbb9333cd1ff8f98f80e56349d5523823fcb2f9e485739abba4");
  const press=json(pressPath);
  assert.equal(press.previous,sha(saved));
  assert.equal(press.anchor,ink.qa);
  for(const k of ["grade","runner","public"])assert.equal(press[k],ink[k]);
  for(const name of Object.keys(ink.sources))assert(Object.hasOwn(press.sources,name));
  for(const [name,hash] of Object.entries(press.benchmark)){
    assert.match(name,/^[a-z_]+\.(?:mjs|py)$/);
    assert.equal(registeredScript(name),hash,name);
  }
  const replyPath="tests/benchmark/folio-reply-lock.json";
  assert.equal(sha(replyPath),"bfeec57f0eea6c533ebd9195fe434f79cad0705155739b42fb8bc525cfebc289");
  const sample=json(replyPath);
  assert.equal(sample.press,sha(pressPath));
  assert.equal(sample.base,press.dist);
  assert.equal(sample.alignment,press.alignment);
  const proofPath="tests/benchmark/folio-proof-lock.json";
  assert.equal(sha(proofPath),"e45185992816ec1f3def86555653ae106261419208d53a407e6074c19658fcce");
  const proof=json(proofPath);
  assert.equal(proof.previous,sha(pressPath));
  assert.equal(proof.peer,press.qa);
  assert.equal(proof.press,sha("docs/folio/press.json"));
  for(const k of ["grade","runner","anchor","public"])assert.equal(proof[k],press[k]);
  for(const name of Object.keys(press.sources))assert(Object.hasOwn(proof.sources,name));
  for(const [name,hash] of Object.entries(proof.benchmark)){
    assert.match(name,/^[a-z_]+\.(?:mjs|py)$/);
    assert.equal(registeredScript(name),hash,name);
  }
  const quotationPath="tests/benchmark/folio-quotation-lock.json";
  assert.equal(sha(quotationPath),"0e2825a9adb2eee32faeaa90e81dd44e62b5826a0ce0babf8272fe272fdd0fa0");
  const pages=json(quotationPath);
  assert.equal(pages.previous,sha(proofPath));
  assert.equal(pages.proof,proof.qa);
  for(const k of ["grade","runner","public","anchor","peer"])assert.equal(pages[k],proof[k]);
  for(const name of Object.keys(proof.sources))assert(Object.hasOwn(pages.sources,name));
  for(const [name,hash] of Object.entries(pages.benchmark)){
    assert.match(name,/^[a-z_]+\.(?:mjs|py)$/);
    assert.equal(registeredScript(name,"hijklmnopqr]"),hash,name);
  }
  const marginPath="tests/benchmark/folio-margin-lock.json";
  assert.equal(sha(marginPath),"4169e1a7c235d38ed1894bedc270d0052093aeb8fbd86a30c8170c1be60df3f9");
  const margin=json(marginPath);
  assert.equal(margin.previous,sha(quotationPath));
  assert.equal(margin.pages,pages.qa);
  for(const k of ["grade","runner","public","anchor","peer","proof"])assert.equal(margin[k],pages[k]);
  for(const name of Object.keys(pages.sources))assert(Object.hasOwn(margin.sources,name));
  for(const [name,hash] of Object.entries(margin.benchmark)){
    assert.match(name,/^[a-z_]+\.(?:mjs|py)$/);
    assert.equal(registeredScript(name,"hijklmnopqrs]"),hash,name);
  }
  const columnPath="tests/benchmark/folio-column-lock.json";
  assert.equal(sha(columnPath),"0c217eb8d9bf0563b1b658a67d88f4c8b50ea46b300796e6706fd9572961d72f");
  const column=json(columnPath);
  assert.equal(column.previous,sha(marginPath));
  assert.equal(column.margin,margin.qa);
  for(const k of ["grade","runner","public","anchor","peer","proof","pages"])assert.equal(column[k],margin[k]);
  for(const name of Object.keys(margin.sources))assert(Object.hasOwn(column.sources,name));
  for(const [name,hash] of Object.entries(column.benchmark)){
    assert.match(name,/^[a-z_]+\.(?:mjs|py)$/);
    assert.equal(registeredScript(name,"hijklmnopqrstu]"),hash,name);
  }
  const deskPath="tests/benchmark/folio-slips-lock.json";
  assert.equal(sha(deskPath),"8e4f5d079a6e839b17b1469860346824544c7c4ec952803d88ba177522a7fddc");
  const desk=json(deskPath);
  assert.equal(desk.format,"pageferry-slips-1");
  assert.equal(desk.parent,sha(columnPath));
  assert.equal(desk.qa,column.qa);
  assert.equal(desk.base,column.dist);
  assert.equal(desk.alignment,column.alignment);
  const readerPath="tests/benchmark/folio-reader-lock.json";
  assert.equal(sha(readerPath),"1381030c410dea32347df2d75d29ac828f5d6e915d899c6d0181697a19e5c050");
  const reader=json(readerPath);
  assert.equal(reader.format,"pageferry-reader-1");
  assert.equal(reader.parent,sha(deskPath));
  assert.equal(reader.baseQA,column.qa);
  for(const [name,hash] of Object.entries(reader.scripts)){
    assert.match(name,/^[a-z_-]+\.(?:mjs|py)$/);
    const archived=raw("tests/benchmark/"+name).toString("utf8").replace("hijklmnopqrstuvwx]","hijklmnopqrstuv]");
    assert.equal(createHash("sha256").update(archived).digest("hex"),hash,name);
  }
  if(dist===reader.dist){
    assert.equal(sha("qa/PageFerry-Marks.html"),reader.qa);
    assert.equal(sha("dist/PageFerry-Marks.html"),reader.base);
    for(const name of ["qa/PageFerry-Marks.html","dist/PageFerry-Marks.html","dist/PageFerry-Folio.html"]){
      const text=raw(name).toString("utf8");
      const i=text.indexOf("const DATA = {"), j=text.indexOf("  return {a,b,rows,names};",i);
      assert(i>0&&j>i);
      assert.equal(createHash("sha256").update(text.slice(i,j)).digest("hex"),reader.alignment);
      if(name.startsWith("dist/"))assert(!text.includes("window.testing"));
    }
  }
  const active=dist===reader.dist?{...column,dist,sources:{...column.sources,...desk.sources,...reader.sources}}:
    dist===desk.dist?{...column,dist,sources:{...column.sources,...desk.sources}}:
    qa===column.qa?column:qa===margin.qa?margin:qa===pages.qa?pages:qa===proof.qa?proof:dist===sample.dist?{...press,dist,sources:{...press.sources,...sample.sources}}:
    qa===press.qa?press:qa===ink.qa?ink:qa===draft.qa?draft:qa===last.qa?last:qa===newer.qa?newer:dist===view.dist?
    {...transfer,dist,sources:{...transfer.sources,...view.sources}}:transfer;
  for (const [name, hash] of Object.entries(active.sources)) {
    assert.match(name,/^(?:bridge\/(?:folio|proofread|places|locate|overhang|strip)|citation|proofread|tools|web)\/[a-z0-9_-]+\.(?:mjs|js|mbt|css)$/);
    assert.equal(sha(name),hash,name);
  }
  assert.equal(sha("qa/PageFerry-Folio.html"),active.qa);
  assert.equal(sha("dist/PageFerry-Folio.html"),active.dist);
  return active;
}

export function recount(rows,left,right) {
  assert(rows.length>0);
  const book=newComparison();
  for (const p of rows) {
    assert.equal(typeof p[left],"string",p.key);
    assert.equal(typeof p[right],"string",p.key);
    assert(comparePaper(book,p.key,p.kinds,p[left],p[right],
      p.witness?.[left]??"-",p.witness?.[right]??"-"),p.key+" "+left+" "+right);
  }
  const result=JSON.parse(comparisonReport(book));
  const {joint:j,right:r,left:l}=result;
  const d=r.difference;
  assert.equal(j.papers_with_target,d.ahead+d.behind+d.tied);
  assert.equal(j.cells.reduce((n,v)=>n+v,0),r.primary.count);
  assert.equal(r.primary.exact-l.primary.exact,d.gained-d.lost);
  for (const [side,stats] of [["left",l],["right",r]]) {
    const w=j[side+"_witness"];
    assert.equal(Object.values(w).reduce((n,v)=>n+v,0),stats.unknown.count);
    if (!w.untested) assert.equal(w.agreed+w.conflicts+w.unresolved,stats.unknown.placed_unknown);
    assert.equal(stats.primary.count+stats.editorial.count+stats.unknown.count+stats.veto.count,stats.marks);
    for (const label of ["printed","joined","primary","editorial","unknown","veto"]) {
      const a=stats[label];
      assert.equal(a.exact+a.near_only+a.other+a.held+a.failed+a.placed_unknown+a.bypassed,a.count);
    }
  }
  return result;
}

export const groups = Object.fromEntries([...Object.keys(expected),"new","checks"].map(set=>[set,
  data.papers.filter(p=>set==="new" ? external.includes(p.set)
    : set==="checks" ? ["breakChecks","topChecks"].includes(p.set) : p.set===set)
]));
export function audit() {
  const result={};
  for (const [set,rows] of Object.entries(groups)) {
    const [papers,marks] = expected[set]??(set==="new" ? [165,8244] : [79,79]);
    assert.equal(rows.length,papers,set);
    const reports=result[set]={};
    for (const name of methods.filter(m=>rows.every(p=>Object.hasOwn(p,m)))) {
      const r=reports[name]=recount(rows,"base",name);
      assert.equal(r.right.papers,papers);
      assert.equal(r.right.marks,marks);
    }
    if (reports.gamma) reports.vsGamma=recount(rows,"gamma","final");
    const extra=rows.filter(p=>p.supplement);
    if (extra.length) {
      reports.pagewise=recount(extra,"base","final");
      reports.standard=recount(rows.filter(p=>!p.supplement&&!p.large),"base","final");
    }
  }
  return result;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2);
  if(args.includes("--bundles")) verifyBuild();
  const reports=audit(),selected=args.filter(x=>x!=="--bundles" && x!=="--json");
  for(const set of selected) assert(Object.hasOwn(reports,set),"Unknown cohort "+set);
  const subset=selected.length?Object.fromEntries(selected.map(x=>[x,reports[x]])):reports;
  if(args.includes("--json")) console.log(JSON.stringify(subset,null,2));
  else for(const [set,r]of Object.entries(subset)) {
    console.log("\n"+set+" · "+r.final.right.papers+" pairs · "+r.final.right.marks+
      " marks (primary = P + J)");
    console.table(methods.filter(m=>r[m]).map(method=>{
      const {right:v,joint:j}=r[method],{primary:t,difference:d}=v;
      return {method,exact:t.exact,near:t.near_only,other:t.other,held:t.held,failed:t.failed,
        E:v.editorial.count-v.editorial.held-v.editorial.failed,U:v.unknown.placed_unknown,
        V:v.veto.bypassed,gain:d.gained,loss:d.lost,papers:[d.ahead,d.tied,d.behind].join("/"),
        off:j.right_off};
    }));
  }
}
