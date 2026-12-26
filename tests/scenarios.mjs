// A second adversarial set. Expectations refer to page, range and text, not
// the kind of algorithm to use. Run with: node tests/scenarios.mjs
import {prepare,resolve} from "../_build/js/release/build/bridge/bridge.js";
const fold=t=>t.normalize("NFKC").replace(/\s/g,"").toLowerCase();
const page=(rows)=>{
 let text="";const lines=[];
 for(const r of rows){if(!r)continue;lines.push(text.length);text+=fold(r)}
 return {text,lines};
};
function run(group,expected,old,pg,phrase,updated,dst,quote,occurrence=0,goal=0){
 const before=old.map(page),after=updated.map(page);
 const oldBook=prepare(JSON.stringify({pages:before}));
 const newBook=prepare(JSON.stringify({pages:after}));
 const q=fold(phrase),z=fold(quote);
 const src=before[pg].text;
 let pos=-1;
 do{pos=src.indexOf(q,pos+1)}while(occurrence--);
 if(pos<0)throw Error("bad source case");
 const res=JSON.parse(resolve(oldBook,newBook,pg,pos,pos+q.length));
 let target=-1;
 if(dst!==null){
   do{target=after[dst].text.indexOf(z,target+1)}while(goal--);
   if(target<0)throw Error("bad target case");
 }
 const rank=res.choices.findIndex(({to})=>to.page===dst&&to.start===target&&to.end===target+z.length);
 const hit=rank===0;
 const bad=res.status==="same"&&(!hit||expected!=="same");
 if(bad||(!hit&&expected==="same"))console.log("CHECK",group,phrase,res.status,res.reason,rank);
 const r=stats[group]||={all:0,ready:0,hit:0,any:0,bad:0};
 r.all++;r.ready+=res.status==="same";r.hit+=hit;r.any+=rank>=0;r.bad+=bad;
}
const stats={};
const cases=[
 ["All-day tenants","Hour-pass visitors","Entry ends at 5 pm.","Entry ends at 9 pm."],
 ["试用空间","团队空间","未使用的席位可以顺延。","未使用的席位不得顺延。"],
 ["Printed copies","Digital copies","One copy costs 4 credits.","One copy costs 13 credits."],
 ["老学员","新学员","参加展览免预约。","参加展览需提前预约。"],
 ["Domestic orders","Foreign orders","Allow 5 weeks.","Allow 10 weeks."],
 ["桥北仓库","桥南仓库","每箱不超过四十本。","每箱不超过四十斤。"],
 ["Art supplies","Garden supplies","Leave the label on the box.","Put the invoice inside."],
 ["二楼会议室","三楼会议室","工作日开放至晚上七点。","周二全天关闭。"],
];
const filler=["Please read the following guidelines before starting the registration process.",
 "Make sure that the most recent changes to the service schedule have been reviewed.",
 "Each participant must be able to present the information below to a member of staff."];
const tail=["Keep a copy of this notice for your own records.","Only the latest version of this document applies."];
for(const [a,b,q,z] of cases){
 let base=[a,...filler,q,...tail],decoy=[b,...filler,q,...tail],replacement=[a,...filler,z,...tail];
 const other=[b,"See the announcement at the entrance."];
 const spacer=["Publication notes","No updates to the introduction."];
 run("page_reorder","same",[base,other],0,q,[other,spacer,base],2,q);
 run("lost_heading","risk",[base,other],0,q,[decoy,spacer],null,"");
 run("old_quote_reassigned","risk",[base,other],0,q,[decoy,spacer,replacement],2,z);
 run("symmetric_twins","same",[base,decoy],0,q,[decoy,spacer,base],2,q);
 run("cut_into_new_lines","same",[base],0,q,[[a,...filler,q.slice(0,5),q.slice(5),...tail]],0,q);
 run("change_in_place","risk",[base],0,q,[replacement],0,z);
 run("edit_before_section_break","risk",[[a,...filler,q]],0,q,[[a,...filler,z]],0,z);
 run("two_identical_copies","risk",[base],0,q,[base,base],null,"");
 run("label_reuse_inline","risk",[[a+": "+q,...tail]],0,q,[[b+": "+q,...tail]],null,"");
}
console.table(stats);
if(process.argv.includes("--assert")){
  for(const [name,r] of Object.entries(stats)){
    if(r.bad)throw Error("unsafe automatic matches: "+name);
    if(["page_reorder","symmetric_twins","cut_into_new_lines"].includes(name)&&r.ready!==r.all)throw Error("coverage regression: "+name);
    if(["old_quote_reassigned","change_in_place","edit_before_section_break"].includes(name)&&r.hit!==r.all)throw Error("first choice regression: "+name);
  }
}
