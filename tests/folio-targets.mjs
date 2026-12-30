// Test projection failures independently of the PDF library. The real
// reader and its completed downloads are tested by folio-paper.mjs.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const spanKey = x => [x.page, x.start, x.end].join("/");
const calls = [];
const source = fs.readFileSync(new URL("../web/folio-targets.js", import.meta.url), "utf8");
const {checkPrintableTargets, revisitTargets} = vm.runInNewContext(
  source + "\n;({checkPrintableTargets, revisitTargets})", {
    SUPPORTED: ["Highlight"], spanKey, validTarget: (_, x, y) => y.end > y.start,
    async destination(_, target) {
      calls.push(spanKey(target));
      if (target.error) throw target.error;
      if (target.blank) throw Object.assign(new Error("zero area"), {code:"folio_invalid_quad"});
    }
  });
function make(...spans) {
  return {type:"Highlight", body:"keep my comment", status:"same", chosen:0,
    batch:true, preselect:true, choices:spans.map(to => ({to}))};
}
const ok = {page:0, start:24, end:31};
const second = {page:1, start:6, end:19};
const bad = {page:2, start:2, end:5, blank:true};
const split = {...second, tail:bad};
const lone = make(bad);
const alternate = make(bad, ok);
const safe = make(ok, bad);
const invalidTail = make(split);
const empty = make({page:1, start:7, end:7});
const ink = {...make(bad), strokes:[{}]};
const patch = make({...bad, patch:2});
const untouched = make(ok, second);
untouched.chosen = 1;
await checkPrintableTargets({}, [lone, alternate, safe, invalidTail, empty, ink, patch, untouched]);
for (const item of [lone, invalidTail, empty]) {
  assert.equal(item.status,"missing");
  assert.equal(item.chosen,-1);
  assert.equal(item.choices.length,0);
  assert.equal(item.preselect,false);
  assert.equal(item.body,"keep my comment");
}
assert.equal(alternate.choices[0].to,ok);
assert.equal(alternate.chosen,-1);
assert.equal(alternate.batch,false);
assert.equal(alternate.status,"review");
assert(alternate.invalidTargets.has(spanKey(bad)));
assert.equal(safe.status,"same");
assert.equal(safe.chosen,0);
assert.equal(safe.choices.length,1);
assert.equal(untouched.chosen,1);
assert.equal(ink.choices.length,1);
assert.equal(patch.choices.length,1);
assert(calls.includes(spanKey(bad)));

// Old saved choices, including manual placements, must be rechecked.
// Keep intentional skips and leave the next healthy choice untouched.
function change(to, manual=false, action="keep") {
  return {action, manual, choices:[{to}], chosen:0, body:"my note", secondPage:true, byRule:true};
}
const changes = [change(bad), change(bad,true), change(bad,false,"skip"), change(ok,true)];
const count = await revisitTargets({b:{}, rows:[alternate, safe, lone, safe]}, changes);
assert.equal(count,2);
for (const c of changes.slice(0,3)) {
  assert.equal(c.chosen,-1);
  assert.equal(c.byRule,false);
  assert.equal(c.manual,false);
  assert.equal(c.secondPage,false);
  assert.equal(c.body,"my note");
}
assert.equal(changes[0].action,"");
assert.equal(changes[2].action,"skip");
assert.equal(changes[3].chosen,0);
assert.equal(changes[3].action,"keep");

const timeout = new Error("page unavailable");
const unreadable = make({...ok, error:timeout});
await assert.rejects(checkPrintableTargets({}, [unreadable]), e => e === timeout);
assert.equal(unreadable.invalidTargets,undefined);
const stop = new AbortController();
stop.abort();
const cancelled = make(bad);
await assert.rejects(checkPrintableTargets({}, [cancelled], stop.signal), {name:"AbortError"});
assert.equal(cancelled.invalidTargets,undefined);
console.log("Invalid target, split tail, alternate, restoration, skip, cancellation and I/O checks passed.");
