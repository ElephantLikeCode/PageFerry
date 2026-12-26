// Reproduce a self-contained companion from the dated measurements.
// No external requests or live benchmark calls at packaging time.
import fs from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const input=p=>fs.readFileSync(p),txt=p=>input(p).toString("utf8").replace(/\r\n/g,"\n");
const digest=b=>createHash("sha256").update(b).digest("hex");
const data=JSON.parse(txt("docs/review03.json"));
const png=p=>"data:image/png;base64,"+input("docs/"+p+".png").toString("base64");
const screens={};
for(const k of ["home","laptop","mobile","mobile-home"]){
  screens["1-"+k]=png("images/v01-"+k);
  screens["2-"+k]=png("images/"+k);
  screens["3-"+k]=png("v03/"+(k==="mobile-home"?"start-mobile":k));
}
for(const k of ["passage","context","index","index-mobile","twins","desk-original","desk-gamma","desk-pageferry"]){
  screens[k]=png("v03/"+k);
}
const documents={};
for(const [i,name] of ["desk-old","desk-new"].entries()){
  const pdf=input("examples/"+name+".pdf");
  assert.equal(digest(pdf),data.original_files.desk[i]);
  documents[name]=pdf.toString("base64");
}
assert.equal(Object.keys(data.original_files).length,63);
assert.equal(data.manuals.all.batch.exact,255);
assert.equal(data.gamma["wrap-manual"].plain_exact,96);
assert.equal(data.audit.real_rewritten["pf03-all"].exact,32);
assert.equal(data.audit.real_unchanged.pageferry_batch.exact,1043);
assert.equal(data.audit.original_twelve.gamma_export.elsewhere_plain,12);
assert.equal(data.departments.gamma57.export.deleted.misplaced_plain,8);
assert.equal(data.other_tools.replace.manuals.exact,240);
assert.equal(data.neighbors.further["pf03-each"].exact,80);
assert.equal(data.ui["0.3"][1].all,104);
const serialize=o=>JSON.stringify(o).replaceAll("<","\\u003c");
const html=txt("tools/review.html").trimEnd()
  .replace("@@SCREENS@@",()=>serialize(screens))
  .replace("@@DATA@@",()=>serialize(data))
  .replace("@@DOCUMENTS@@",()=>serialize(documents));
assert.ok(!/@@[A-Z]+@@/.test(html));
fs.mkdirSync("dist",{recursive:true});
fs.writeFileSync("dist/PageFerry-review.html",html+"\n");
console.log("Built the offline review with",Object.keys(screens).length,"images and both source PDFs.");
