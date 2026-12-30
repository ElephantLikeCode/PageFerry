// Self-contained evidence explorer. No research PDFs, embedded tracking,
// document contents, or network runtime dependencies.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {audit,data,digest} from "./folio-quotation.mjs";

audit();
const file=s=>fileURLToPath(new URL("../"+s,import.meta.url));
const source=s=>fs.readFileSync(file(s),"utf8").replace(/\r\n/g,"\n");
const study=source("_build/js/release/build/study/study.js");
assert(study.includes("comparisonReport")&&study.includes("comparePaper"));
const code=gzipSync(study,{level:9}).toString("base64");
const script=source("web/folio-strata.js")+"\n"+source("web/evidence.js").replace("%%MOONBIT%%",()=>code);
assert(!script.includes("</script")&&!script.includes("%%MOONBIT%%"));
const syntax=spawnSync(process.execPath,["--input-type=module","--check"],{
  input:script,encoding:"utf8",windowsHide:true
});
assert.equal(syntax.status,0,syntax.stderr);
const records=JSON.stringify(data);
assert(!/[<>&]/.test(records));
const text=source("web/evidence.html")
  .replace("/*EVIDENCE_STYLE*/",()=>source("web/evidence.css"))
  .replace("%%DIGEST%%",()=>digest)
  .replace("%%RECORDS%%",()=>records)
  .replace("/*EVIDENCE_SCRIPT*/",()=>script);
assert(!/%%[A-Z]+%%|\/\*EVIDENCE_|window\.testing/i.test(text));
const target=file("dist/evidence.html"),root=path.dirname(target);
fs.mkdirSync(root,{recursive:true});
assert.equal(fs.realpathSync(root),root);
if(fs.existsSync(target))assert(fs.lstatSync(target).isFile());
fs.writeFileSync(target,text);
console.log("dist/evidence.html",createHash("sha256").update(text).digest("hex"),Buffer.byteLength(text));
