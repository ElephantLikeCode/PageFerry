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
assert(study.includes("comparisonReport")&&study.includes("comparePaper"));
const code=gzipSync(study,{level:9}).toString("base64");
const script=source("web/folio-strata.js")+"\n"+source("web/folio-imprints.js")+"\n"+source("web/folio-studies.js")+"\n"+source("web/evidence.js").replace("%%MOONBIT%%",()=>code);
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
const clip=name=>fs.readFileSync(file("docs/folio/edge-"+name+".png")).toString("base64");
const text=source("web/evidence.html")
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
