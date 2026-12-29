import path from "node:path";
import {fileURLToPath}from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash}from "node:crypto";
const dir=path.dirname(fileURLToPath(import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const get=name=>fs.readFileSync(path.join(dir,name),"utf8").replace(/\r\n/g,"\n");
let s=get("../../qa/PageFerry-Proof.html");
assert.equal(sha(s),"44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8");
const change=(old,add)=>{
 assert(s.includes(old)&&s.indexOf(old)===s.lastIndexOf(old),old);
 s=s.replace(old,()=>add+old);
};
change("async function typeChecks(){",get("counter.js")+"\n");
change('    if(row.status==="same"&&!fact.uncertain){\n      const g=await b.grid(target.page);',
 '    if(await counterEligible(a,row,b,fact,target,signal)){\n'+
 '      row.reason=fact.reason="verified_footer";row.status=fact.status="same";row.risks=fact.risks=[];\n    }\n');
s=s.replace("window.testing={typeTitleLines,","window.testing={counterEligible,counterProof,counterLine,counterBox,printedCounter,typeTitleLines,");
assert(s.includes("window.testing={counterEligible"));
const name=path.join(dir,"Counter.html");
if(!fs.existsSync(name))fs.writeFileSync(name,s,{flag:"wx"});
assert.equal(get("Counter.html"),s);console.log(sha(s));
