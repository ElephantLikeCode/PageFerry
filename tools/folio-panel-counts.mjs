// Recount the logged filters, including marks that were already on the
// automatic export list. The UI was exercised without an answer key.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {data} from "./folio-latest.mjs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url));
const sha=buf=>createHash("sha256").update(buf).digest("hex");
const source=read("docs/folio/panels.json");
assert.equal(sha(source),"06d6401c2832b079a4591ce7f7fa6f50d3b5f2655e02bd3347cf8a1888920708");
const log=JSON.parse(source);
assert.equal(log.format,"pageferry-panels-1");
assert.equal(log.study,sha(read("docs/folio/revisions.json")));
assert.equal(log.reader,JSON.parse(read("tests/benchmark/folio-passages-lock.json")).reader);
const papers=Object.values(data.revision.arms).flatMap(arm=>arm.papers);
assert.deepEqual(Object.keys(log.rows),papers.map(p=>p.key));
const totals={automatic:0,autoMultiple:0,autoRepeated:0,pairs:0,cases:0,fragments:0,
  multiple:0,repeated:0,withRepeats:0};
const byKind={};
for(const {key,kinds,desk,deskAll}of papers){
  const [num,places,repeat,tails]=log.rows[key];
  const present=i=>desk[i-1]!==".";
  assert.equal(num,Array.from(desk).filter(c=>c!==".").length);
  for(const values of [places,repeat,tails]){
    let prev=0;
    for(const i of values){
      assert(Number.isInteger(i)&&i>prev&&i<=kinds.length,key);
      prev=i;
    }
  }
  assert(repeat.every(i=>places.includes(i)));
  for(const i of repeat){
    const code=kinds[i-1]+desk[i-1];
    byKind[code]=(byKind[code]??0)+1;
  }
  for(const i of tails)assert.equal(kinds[i-1]+desk[i-1]+deskAll[i-1],"U.?");
  totals.pairs++;
  totals.cases+=kinds.length;
  totals.fragments+=tails.length;
  totals.automatic+=num;
  totals.multiple+=places.length;
  totals.autoMultiple+=places.filter(present).length;
  totals.repeated+=repeat.length;
  totals.autoRepeated+=repeat.filter(present).length;
  if(repeat.length)totals.withRepeats++;
}
assert.deepEqual(totals,log.totals);
console.log(totals,byKind);
