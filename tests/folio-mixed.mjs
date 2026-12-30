// Compare the compiled MoonBit search against a small exhaustive oracle.
// Test strings are invented. Every explicitly marked line-end dash may be
// kept or removed. No possible reading can erase a mandatory inline dash.
import fs from "node:fs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {join} from "node:path";
import {strict as assert} from "node:assert";

const root=fileURLToPath(new URL("../",import.meta.url));
const compiled=join(root,"_build/js/release/build/bridge");
const {locateMixed}=await import(pathToFileURL(join(compiled,"mixed/mixed.js")));
const {locatePrinted}=await import(pathToFileURL(join(compiled,"locate/locate.js")));
const none=new Int32Array();
function variants(words,range){
  const paths=[];
  for(let value=0;value<range**(words.length-1);value++){
    let raw=words[0],complete=words[0],all=[words[0]],tail=value;
    const cuts=[];
    for(const next of words.slice(1)){
      const entry=tail%range;
      tail=Math.floor(tail/range);
      const dash=["","-","-","‐","‐"][entry];
      const optional=entry===2||entry===4;
      const keep=all.map(s=>s+dash+next);
      if(optional){
        cuts.push(raw.length);
        all=keep.concat(all.map(s=>s+next));
      }else all=keep;
      raw+=dash+next;
      complete+=(optional?"":dash)+next;
    }
    paths.push({raw,complete,cuts:Int32Array.from(cuts),all:new Set(all)});
  }
  return paths;
}

let tested=0,negative=0,extra=0;
function check(words,range){
  const paths=variants(words,range);
  for(const left of paths)for(const right of paths){
    const possible=[...left.all].some(s=>right.all.has(s));
    const prior=locatePrinted(left.raw,none,right.raw,"","").length>0||
      locatePrinted(left.raw,left.cuts,right.complete,"","").length>0;
    const hits=locateMixed(left.raw,left.cuts,right.raw,right.cuts,"","");
    assert.equal(prior||hits.length>0,possible);
    if(hits.length){
      assert(!prior);
      assert.deepEqual([...hits],[0,left.raw.length,0,0,1]);
      extra++;
    }
    if(!possible)negative++;
    tested++;
  }
}
check(["alpha","beta","gamma","theta"],5);
check(["north","east","port","west","river"],3);
assert.equal(tested,22186);
assert(extra>0&&negative>extra);
console.log({tested,negative,extra});
