import assert from "node:assert/strict";
import {hyphenPapers} from "../web/folio-strata.js";

const p={key:"example",set:"test",kinds:"PEPPPJP",rank:"=..====",lift:"=..====",
  baseAll:"==.P===",gamma:"=.Ppp==",press:[[1,2],[3,15],[4,1],[5,6],[7,2]],
  endDash:[3,4],paint:[1],moved:[[3,2],[6,3]]};
const before=JSON.stringify(p);
const [moved]=hyphenPapers([p],"relocated");
assert.deepEqual(moved.index,[2,4]);
assert.equal(moved.kinds,"PP");
assert.equal(moved.gamma,"Pp");
assert.equal(moved.baseAll,".=");
assert.deepEqual(moved.endDash,[1]);
assert.deepEqual(moved.paint,[]);
assert.deepEqual(moved.moved,[[1,2]]);
assert.deepEqual(hyphenPapers([p],"incoming")[0].index,[2]);
assert.deepEqual(hyphenPapers([p],"joined")[0].index,[5]);
assert.deepEqual(hyphenPapers([p],"ends")[0].index,[2,3]);
assert.deepEqual(hyphenPapers([p],"retained")[0].index,[0,2,4,6]);
assert.deepEqual(hyphenPapers([{...p,press:[]}],"retained"),[]);
assert.throws(()=>hyphenPapers([p],"constructor"));
assert.deepEqual(hyphenPapers([p],"joined",(_,n)=>n===6)[0].index,[5]);
assert.deepEqual(hyphenPapers([p],"joined",(_,n)=>n===5),[]);
assert.equal(JSON.stringify(p),before);
console.log("Verified overlapping strata and original observation numbers.");
