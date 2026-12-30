// Reuse the registered spelling and geometry checks on independent
// text markup. Do not share their bounded lookup caches with highlights.
// A strikeout in a PDF editing instruction stays on its original path.
import {createHash} from "node:crypto";
import {readFileSync, writeFileSync, realpathSync, existsSync, lstatSync} from "node:fs";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";

const file=s=>new URL("../"+s,import.meta.url);
const bytes=s=>readFileSync(file(s));
const sha=s=>createHash("sha256").update(s).digest("hex");
const lockFile=bytes("tests/benchmark/folio-slips-lock.json");
assert.equal(sha(lockFile),"8e4f5d079a6e839b17b1469860346824544c7c4ec952803d88ba177522a7fddc");
const lock=JSON.parse(lockFile);
const original=bytes("web/folio-reflow.js").toString("utf8").replace(/\r\n/g,"\n").trimEnd();
const fields="wrapBook,wrapPage,wrapSource,nearbyDash,similarPaper,wrapSection,wrapOwner,withinTitle,wrapAlert,wrapEvidence,surplusDash,relatedBooks";
const rule='row.type!=="Highlight"||!safeQuad(row.quad)';
assert.equal(original.split(rule).length,2);
const factory=`function makeWrapChecks(markup){
${original.replace(rule,'(markup?!lineKind(row):row.type!=="Highlight")||!safeQuad(row.quad)')}
return {${fields},recoverWrap,pairedWrap,suggestPassage};
}
function lineKind(row){
  return (row.type==="Underline"||row.type==="Squiggly"||row.type==="StrikeOut")&&
    !row.patch&&!row.byRule&&!row.readerLocked&&!row.readerHold&&!row.components&&!row.brokenEdit&&
    !row.transformedQuad&&!row.sameQuadKey&&!row.strokes&&!row.replyTo&&!row.replies?.length;
}
const highlighterChecks=makeWrapChecks(false);
const {${fields.replace("wrapSource,","")}}=highlighterChecks;
const lineChecks=makeWrapChecks(true);
const checksFor=row=>lineKind(row)?lineChecks:highlighterChecks;
const wrapSource=(a,row,b)=>checksFor(row).wrapSource(a,row,b);
const recoverWrap=(a,row,b)=>checksFor(row).recoverWrap(a,row,b);
const pairedWrap=(a,row,b,t)=>checksFor(row).pairedWrap(a,row,b,t);
const suggestPassage=(a,row,b)=>checksFor(row).suggestPassage(a,row,b);`;
// The veto must run for the same classes as the recovery. Reuse the
// independently verified page-number proof only for plain text marks.
const patch=(name,subs)=>{
  const base=bytes("web/"+name).toString("utf8").replace(/\r\n/g,"\n").trimEnd();
  let source=base;
  for(const [from,to,n=1]of subs){
    assert.equal(source.split(from).length,n+1);
    source=source.split(from).join(to);
  }
  return [base,source];
};
const applicable='(row.type!=="Highlight"&&!lineKind(row))';
const lib=bytes("_build/js/release/build/bridge/overhang/overhang.js").toString("utf8").replace(/\r\n/g,"\n").trimEnd();
const alias=lib.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+ligatureQuad\s*;?\s*};?$/);
assert(alias&&!/^(?:import|export)\b/m.test(lib.slice(0,alias.index)));
const projection="const ligatureProjection=(()=>{\n"+lib.slice(0,alias.index)+"\nreturn "+alias[1]+";\n})();";
const carry=bytes("web/folio-overhang.js").toString("utf8").replace(/\r\n/g,"\n").trimEnd();
const insert="  await keepUnlistedSign(a,b,rows,signal);";
const changes=[
  [insert,insert+"\n  await carryLigatures(a,b,rows,signal);"],
  [original,factory],
  patch("folio-lines.js",[
    ['row.type!=="Highlight"',applicable,2],
    ['wrapBook(a,relatedBooks).spelling','wrapBook(a,checksFor(row).relatedBooks).spelling'],
    ['wrapBook(b,relatedBooks).spelling','wrapBook(b,checksFor(row).relatedBooks).spelling']
  ]),
  patch("folio-running.js",[['row.type!=="Highlight"',applicable]]),
  // Keep glyph bounds at the margins and test the on-page alternative
  // when several captions start with the same words.
  patch("folio-column.js",[
    ['row.type==="Highlight"&&row.status','(row.type==="Highlight"||lineKind(row))&&row.status']
  ]),
  patch("folio-copies.js",[['row.type!=="Highlight"',applicable]]),
  patch("folio-reprint.js",[['row.type!=="Highlight"',applicable]]),
  patch("folio-edges.js",[['row.type!=="Highlight"',applicable,5]]),
  patch("folio-guards.js",[['row.type!=="Highlight"',applicable]]),
  ["function localRun(book,t){",projection+"\n"+carry+"\nfunction localRun(book,t){"],
];
function align(text){
  const i=text.indexOf("const DATA = {");
  const j=text.indexOf("  return {a,b,rows,names};",i);
  assert(i>0&&j>i);
  return sha(text.slice(i,j));
}
function derive(s,hash){
  const text=bytes(s).toString("utf8");
  assert.equal(sha(text),hash);
  assert.equal(align(text),lock.alignment);
  let baked=text;
  for(const [a,b] of changes){
    assert.equal(baked.split(a).length,2);
    baked=baked.replace(a,()=>b);
  }
  let reverted=baked;
  for(const [a,b] of changes.slice().reverse())reverted=reverted.replace(b,()=>a);
  assert.equal(sha(reverted),hash);
  return baked;
}
const qa=derive("qa/PageFerry-Folio.html",lock.qa);
const dist=derive("dist/PageFerry-Folio.html",lock.dist);
assert.equal(align(qa),align(dist));
assert(!dist.includes("window.testing"));
for(const [name,buf]of [["qa/PageFerry-Marks.html",qa],["dist/PageFerry-Marks.html",dist]]){
  const p=file(name);
  assert.equal(realpathSync(new URL(".",p)),fileURLToPath(new URL(".",p)).replace(/[\\/]$/,""));
  if(existsSync(p))assert(lstatSync(p).isFile()&&realpathSync(p)===fileURLToPath(p));
  if(process.argv.includes("--check"))assert.equal(sha(bytes(name)),sha(buf));
  else writeFileSync(p,buf);
}
console.log(JSON.stringify({qa:sha(qa),dist:sha(dist),alignment:align(qa)}));
