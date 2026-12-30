// Compare four passes on the same positions. Never count one position
// four times in the paper study. No PDFs or native packages are needed.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {data,groups} from "./folio-latest.mjs";
import {recount} from "./folio-reflow.mjs";
const blob=readFileSync(new URL("../docs/folio/markup.json",import.meta.url));
assert.equal(createHash("sha256").update(blob).digest("hex"),"c337c8fbc1b7a0f04bd109364830aabefd03a4a7fec137fdc60fb5bbb325d3e1");
const packet=JSON.parse(blob);
assert.equal(packet.format,"pageferry-markup-1");
assert.equal(packet.reader,data.latest.build);
assert.deepEqual(packet.marks,["Highlight","Underline","StrikeOut","Squiggly"]);
const reference=new Map(data.papers.filter(p=>/^p[cdelxyz]\d{3}$/.test(p.key)).map(p=>[p.key,p.kinds]));
assert.equal(reference.size,166);
const counts=packet.marks.map(()=>({before:0,after:0,recovered:0,regressed:0}));
for(const [key,[kind,a,b]]of Object.entries(packet.controls)){
  assert.equal(reference.get(key),kind);reference.delete(key);
  for(const s of [a,b]){
    assert.match(s,kind==="V"?/^[!.]{4}$/:/^[=.]{4}$/);
  }
  assert.equal(b,b[0].repeat(4));
  for(const [i,m] of counts.entries()){
    m.before+=Number(a[i]==="!");
    m.after+=Number(b[i]==="!");
    if(b[i]==="!")assert.equal(key,"pd104");
    m.recovered+=Number(a[i]==="."&&b[i]==="=");
    m.regressed+=Number(a[i]==="="&&b[i]!==a[i]);
  }
}
assert.equal(reference.size,0);
assert.deepEqual(counts.map(t=>t.before),[1,16,16,16]);
assert.deepEqual(counts.map(t=>t.recovered),[0,20,20,20]);
assert(counts.every(t=>t.after===1&&!t.regressed));
console.table(Object.fromEntries(packet.marks.map((s,i)=>[s,counts[i]])));

function checkCopies(a,name,expected,full){
  assert.equal(a.n,expected);
  assert.equal(Object.values(a.positions).reduce((n,t)=>n+t,0),a.located);
  assert.equal(a.styles[name]??0,a.copies);
  for(const field of ["note","style","color","contains",...(full?["alpha","author"]:[])])
    assert.equal(a[field],a.copies,name+" "+field);
  assert.equal(a.faithful,a.positions.exact??0);
}
for(const [label,study]of Object.entries(packet.sample)){
  for(const [mode,items]of Object.entries(study)){
    for(const name of packet.marks){
      const {all,nine}=items[name];
      checkCopies(all,name,351,label!=="gamma");checkCopies(nine,name,9,label!=="gamma");
      assert.equal(all.located,261);assert.equal(nine.located,9);
      const auto=mode==="raw";
      if(label==="gamma"){
        assert.equal(nine.faithful,9);assert.equal(all.faithful,243);
        assert.equal(all.author,0);
        assert.equal(all.alpha,name==="Highlight"?351:0);
      }else{
        const before=label==="before"&&name!=="Highlight";
        assert.equal(nine.faithful,auto?(before?0:6):(before?8:9));
        assert.equal(all.faithful,auto?(before?238:244):(before?260:261));
      }
    }
  }
}
for(const [group,arms]of Object.entries(packet.panels)){
  const rows=groups.repair.filter(p=>p.key.startsWith(group==="reports"?"ft":"fu"));
  for(const [mode,arm]of Object.entries(arms)){
    const m=mode==="raw"?"column":"columnAll";
    const score=recount(rows,"gamma",m).right;
    assert.equal(arm.same,score.marks);
    for(const mark of packet.marks){
      const a=arm.styles[mark];
      checkCopies(a,mark,score.marks,true);
      assert.equal(a.located,score.primary.count);
      assert.equal(a.faithful,score.primary.exact);
      assert.equal(a.positions.defer??0,score.primary.held);
      assert.equal(a.other.length,score.primary.other+score.primary.near_only);
      assert.equal(a.joined.exact,score.joined.exact);
      assert.equal(a.unresolved.unknown,score.unknown.placed_unknown);
      assert.equal(a.copies,a.located-(a.positions.defer??0)+a.unresolved.unknown+(a.unresolved.editorial??0));
      for(const [key,n]of a.other){
        const s=rows.find(p=>p.key===key);
        assert(s&&"PJ".includes(s.kinds[n-1])&&!"=.".includes(s[m][n-1]));
      }
    }
    console.log(group,mode,arm.same,"consistent across the four runs");
  }
}
