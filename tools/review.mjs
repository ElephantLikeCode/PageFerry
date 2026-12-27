// Reproduce a self-contained companion from the dated measurements.
// No external requests or live benchmark calls at packaging time.
import fs from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const input=p=>fs.readFileSync(p),txt=p=>input(p).toString("utf8").replace(/\r\n/g,"\n");
const digest=b=>createHash("sha256").update(b).digest("hex");
const data=JSON.parse(txt("docs/review04.json"));
const png=p=>"data:image/png;base64,"+input("docs/"+p+".png").toString("base64");
const screens={};
for(const k of ["home","laptop","mobile","mobile-home"]){
  screens["4-"+k]=png("v04/"+k);
  screens["1-"+k]=png("images/v01-"+k);
  screens["2-"+k]=png("images/"+k);
  screens["3-"+k]=png("v03/"+(k==="mobile-home"?"start-mobile":k));
}
for(const k of ["passage","context","index","index-mobile","twins","desk-original","desk-gamma","desk-pageferry"]){
  screens[k]=png("v03/"+k);
}
for(const k of ["inbox","inbox-mobile","desk-approved","desk-corrected"])screens[k]=png("v04/"+k);
const documents={};
for(const pair of ["inbox","desk"]){
  for(const [i,k] of ["old","new"].entries()){
    const name=pair+"-"+k;
    const pdf=input("examples/"+name+".pdf");
    assert.equal(digest(pdf),data.inputs[pair][i]);
    documents[name]=pdf.toString("base64");
  }
}
assert.equal(data.version,"0.4.0");
for(const [key,old,now,total] of [["fresh",321,358,416],["library",302,355,416],["middle",320,361,393],["inbox",169,308,360],["new_manuals",200,200,214]]){
  const set=data.bulk[key]||data.summary[key];
  assert.deepEqual([set.old.correct,set.current.correct,set.n],[old,now,total]);
}
for(const [key,correct,afterFix,reviewed,picked] of [
  ["fresh",371,409,416,413],["middle",365,389,393,391],["library",359,398,416,407],["inbox",43,203,328,328]]){
  const result=data.gamma_review[key].actions,ours=data.pending_review[key];
  assert.deepEqual([result.raw.outcomes.exact,result.flagged.outcomes.exact,result.all.outcomes.exact],[correct,afterFix,reviewed]);
  assert.equal(ours.after_preselected.outcomes.exact,picked);
  assert.equal(ours.after_choice.outcomes.exact,reviewed);
}
assert.equal(data.gamma_review.fresh.not_flagged_wrong+data.gamma_review.middle.not_flagged_wrong,11);
assert.equal(data.gamma_review.fresh.flags.plain+data.gamma_review.middle.flags.plain,741);
assert.equal(data.bulk.fresh.current.correct+data.bulk.middle.current.correct,719);
const review=data.gamma_review.revisions;
assert.deepEqual(["raw","suggested","flagged","all"].map(k=>review.actions[k].target_met),[3,3,18,32]);
assert.equal(review.not_flagged_wrong,14);
assert.equal(data.pageferry_reviewed["revision-offered-each"].exact,24);
assert.equal(data.pageferry_reviewed["revision-full-each"].exact,32);
assert.equal(data.audit.by_group.unchanged.auto,1063);
assert.equal(data.audit.all.auto,1125);
assert.equal(data.prose.all.batch.exact,255);
assert.equal(Object.values(data.shuffle).reduce((n,v)=>n+v.total.exact,0),619);
assert.equal(Object.values(data.shuffle).reduce((n,v)=>n+v.duplicate_pages.batch,0),0);
const serialize=o=>JSON.stringify(o).replaceAll("<","\\u003c");
const html=txt("tools/review.html").trimEnd()
  .replace("@@SCREENS@@",()=>serialize(screens))
  .replace("@@DATA@@",()=>serialize(data))
  .replace("@@DOCUMENTS@@",()=>serialize(documents));
assert.ok(!/@@[A-Z]+@@/.test(html));
fs.mkdirSync("dist",{recursive:true});
fs.writeFileSync("dist/PageFerry-review.html",html+"\n");
console.log("Built the offline review with",Object.keys(screens).length,"images and two example pairs.");
