// Self-contained evidence explorer. No research PDFs, embedded tracking,
// document contents, or network runtime dependencies.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {audit,data,digest} from "./folio-latest.mjs";

audit();
const file=s=>fileURLToPath(new URL("../"+s,import.meta.url));
const source=s=>fs.readFileSync(file(s),"utf8").replace(/\r\n/g,"\n");
const study=source("_build/js/release/build/study/study.js");
assert(study.includes("comparisonReport")&&study.includes("comparePaper")&&study.includes("sourceReport"));
const code=gzipSync(study,{level:9}).toString("base64");
const script=source("web/folio-strata.js")+"\n"+source("web/folio-imprints.js")+"\n"+source("web/folio-studies.js")+"\n"+source("web/folio-source-study.js")+"\n"+source("web/evidence.js").replace("%%MOONBIT%%",()=>code);
assert(!script.includes("</script")&&!script.includes("%%MOONBIT%%"));
const syntax=spawnSync(process.execPath,["--input-type=module","--check"],{
  input:script,encoding:"utf8",windowsHide:true
});
assert.equal(syntax.status,0,syntax.stderr);
const records=JSON.stringify(data);
assert(!/[<>&]/.test(records));
const asHash=text=>createHash("sha256").update(text).digest("hex");
const saved=source("docs/folio/counters.json");
const pin=source("tests/benchmark/folio_counterresults.py").match(/^TABLE = "([a-f0-9]{64})"$/m);
assert(pin&&pin[1]===asHash(saved));
const sample=JSON.parse(saved);
assert.equal(sample.format,"pageferry-counters-1");
const studyData=JSON.stringify(sample.cohorts.test);
assert(!/[<>&]/.test(studyData));
const register=source("docs/folio/print.json");
const expected=source("tests/benchmark/folio_printstudy.py").match(/^TABLE = "([a-f0-9]{64})"$/m);
assert(expected&&expected[1]===asHash(register));
const book=JSON.parse(register);
assert.equal(book.format,"pageferry-print-1");
const printData=JSON.stringify(Object.fromEntries(["meetings","journal","sky","shelf"].map(k=>[k,book.cohorts[k]])));
assert(!/[<>&]/.test(printData));
function verified(name,program,constant,format){
  const raw=source("docs/folio/"+name+".json");
  const pattern=new RegExp('^'+constant+' = "([a-f0-9]{64})"$','m');
  const pin=source("tests/benchmark/"+program+".py").match(pattern);
  assert(pin&&pin[1]===asHash(raw),name);
  const record=JSON.parse(raw);
  assert.equal(record.format,format);
  return record;
}
const leaves=verified("leaves","folio_leafstudy","TABLE","pageferry-leaves-1");
const headings=verified("sections","folio_sections","PIN","pageferry-sections-1");
const paint=verified("appearance","folio_appearance_study","PIN","pageferry-appearance-1");
assert.equal(leaves.control,asHash(register));
assert.deepEqual(headings.tasks,leaves.stamps.fresh);
assert.equal(paint.words,headings.tasks.words);
assert.deepEqual(paint.scales,[3,5]);
// Publish the two complete-page readings separately. The isolated-ink
// check, including unavailable crops, is available in appearance.json.
const viewers={};
for(const [k,t]of Object.entries(paint.values)){
  const summary={};
  for(const field of ["page","viewer"]){
    assert.equal(paint.fields[field][5],"spill");
    summary[field]={};
    for(const [m,marks]of Object.entries(t[field])){
      assert.equal(marks.length,leaves.cohorts.fresh.words[k].kind.length);
      summary[field][m]=marks.map(pair=>!pair?".":pair.some(v=>!Array.isArray(v))?"?":
        pair.every(v=>v[5]>0)?"+":"-").join("");
    }
  }
  viewers[k]=summary;
}
const leafData=JSON.stringify({fresh:leaves.cohorts.fresh,roles:headings.roles,viewers});
assert(!/[<>&]/.test(leafData));
const grouped=verified("chapters","folio_chapterstudy","DATA","pageferry-grouped-1");
const sourcePlan=verified("chapter-plan","folio_chapterstudy","PLAN","pageferry-chapters-1");
const sourceRows=[],sourceIds={};
for(const [key,r]of Object.entries(grouped.jc)){
  const other=grouped.gamma[key],pair=sourcePlan.choices[key];
  assert(/^jc[0-9]{2}$/.test(key)&&/^[0-9]{4,7}$/.test(pair.article));
  if(r.status){assert.equal(other.status,r.status);continue}
  assert.deepEqual(r.classes,other.classes);
  const versions=Object.keys(pair.blobs).sort().join("");
  assert(["12","13","23"].includes(versions));
  sourceIds[key]=[pair.article,versions];
  for(const arm of [r.auto,r.group,other.auto,other.all]){
    assert.equal(arm.raw,arm.pdfium);
    assert.equal(arm.uncertain,0);
    assert(!arm.notes.includes("!"));
  }
  sourceRows.push({key,roles:r.classes,auto:r.auto.raw,group:r.group.raw,
    gamma:other.auto.raw,reviewed:other.all.raw,eligible:r.eligible,clicks:r.clicks});
}
assert.equal(sourceRows.length,66);
assert.equal(sourceRows.reduce((n,row)=>n+row.roles.length,0),360);
const sourceData=JSON.stringify({rows:sourceRows,papers:sourceIds});
assert(!/[<>&]/.test(sourceData));
const clip=name=>fs.readFileSync(file("docs/folio/edge-"+name+".png")).toString("base64");
const text=source("web/evidence.html")
  .replace("%%SOURCE_DIGEST%%",()=>asHash(sourceData))
  .replace("%%SOURCE_DATA%%",()=>sourceData)
  .replace("%%LEAF_DIGEST%%",()=>asHash(leafData))
  .replace("%%LEAF_DATA%%",()=>leafData)
  .replace("%%PRINT_DIGEST%%",()=>asHash(printData))
  .replace("%%PRINT_DATA%%",()=>printData)
  .replace("%%EDGE_OLD%%",()=>clip("earlier"))
  .replace("%%EDGE_NEW%%",()=>clip("corrected"))
  .replace("%%TEST_DIGEST%%",()=>asHash(studyData))
  .replace("%%IMPRINTS%%",()=>studyData)
  .replace("/*EVIDENCE_STYLE*/",()=>source("web/evidence.css"))
  .replace("%%DIGEST%%",()=>digest)
  .replace("%%RECORDS%%",()=>records)
  .replace("/*EVIDENCE_SCRIPT*/",()=>script);
assert(!/%%[A-Z_]+%%|\/\*EVIDENCE_|window\.testing/i.test(text));
const target=file("dist/evidence.html"),root=path.dirname(target);
fs.mkdirSync(root,{recursive:true});
assert.equal(fs.realpathSync(root),root);
if(fs.existsSync(target))assert(fs.lstatSync(target).isFile());
fs.writeFileSync(target,text);
console.log("dist/evidence.html",createHash("sha256").update(text).digest("hex"),Buffer.byteLength(text));
