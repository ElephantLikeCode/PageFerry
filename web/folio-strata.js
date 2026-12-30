// Shared by the offline browser and the command-line recount. Preserve
// original ordinal numbers in the CSV and remap only the local indices.
export const hyphenArms={ends:1,retained:2,relocated:4,incoming:8,joined:0};
export function hyphenPapers(papers,name,accept){
  if(!Object.hasOwn(hyphenArms,name))throw Error("Unknown spelling stratum");
  const output=[];
  for(const p of papers){
    const index=name==="joined"?Array.from(p.kinds,(_,i)=>i).filter(i=>p.kinds[i]==="J"&&(!accept||accept(p,i+1))):
      (p.press??[]).filter(([,mask])=>mask&hyphenArms[name]).map(([n])=>n-1);
    if(!index.length)continue;
    const item={key:p.key,set:p.set,index};
    for(const [field,s]of Object.entries(p)){
      if(field==="kinds"||/^(?:base|final|rank|lift|reader|gamma|anchor|draft|peer|proof|pages|margin|column)(?:Plain|Top|All)?$/.test(field)){
        item[field]=index.map(i=>s[i]).join("");
      }
    }
    const map=n=>index.indexOf(n-1)+1;
    for(const key of ["endDash","paint"]){
      if(p[key])item[key]=p[key].map(map).filter(n=>n>0);
    }
    if(p.moved)item.moved=p.moved.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.effect)item.effect=p.effect.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.upgrades)item.upgrades=p.upgrades.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.proofChanges)item.proofChanges=p.proofChanges.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.reordered)item.reordered=p.reordered.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.marginChanges)item.marginChanges=p.marginChanges.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    if(p.columnChanges)item.columnChanges=p.columnChanges.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    output.push(item);
  }
  return output;
}

// Typesetting challenges use the original paper again with new marks.
// The U-only witness string is indexed differently from placement results.
export const inkArms={raised:"R",kept:"K",scale:"S",inside:"I"};
export function inkPapers(papers,name){
  if(!Object.hasOwn(inkArms,name))throw Error("Unknown typesetting stratum");
  const out=[];
  for(const p of papers){
    const index=Array.from(p.strata,(_,i)=>i).filter(i=>p.strata[i]===inkArms[name]);
    if(!index.length)continue;
    const item={key:p.key,parent:p.parent,set:p.set,index};
    for(const [field,s]of Object.entries(p)){
      if(field==="kinds"||field==="strata"||/^(?:lift|draft|anchor|gamma|peer|proof|pages|margin|column)(?:Plain|Top|All)?$/.test(field)){
        item[field]=index.map(i=>s[i]).join("");
      }
    }
    const unknown=Array.from(p.kinds,(_,i)=>i).filter(i=>p.kinds[i]==="U");
    const slots=unknown.map((_,j)=>j).filter(j=>index.includes(unknown[j]));
    item.witness=Object.fromEntries(Object.entries(p.witness).map(([key,v])=>[key,slots.map(i=>v[i]).join("")]));
    if(p.effect)item.effect=p.effect.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    if(p.upgrades)item.upgrades=p.upgrades.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    if(p.proofChanges)item.proofChanges=p.proofChanges.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    if(p.reordered)item.reordered=p.reordered.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    if(p.marginChanges)item.marginChanges=p.marginChanges.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    if(p.columnChanges)item.columnChanges=p.columnChanges.map(([n,v])=>[index.indexOf(n-1)+1,v]).filter(([n])=>n>0);
    out.push(item);
  }
  return out;
}

// In the new studies "column" always denotes the current automatic PDF.
// Older snapshots retain their original method labels and byte strings.
export function readerPaper(p,edits=[]){
  const {key,kinds,inputs,gamma,gammaAll,gammaPlain,endDash}=p;
  const row={key,kinds,inputs,gamma,gammaAll,gammaPlain};
  if(endDash)row.endDash=endDash;
  if(p.witness)row.witness={column:p.witness.column,gamma:p.witness.gamma};
  for(const [slot,ending] of ["","Top","All"].entries()){
    let marks=p[(p.desk?"desk":"column")+ending];
    for(const [id,num,before,after] of edits)if(id===key){
      if(marks[num-1]!==before[slot])throw Error("Unexpected previous grade for "+key);
      marks=marks.slice(0,num-1)+after[slot]+marks.slice(num);
      if(!slot)(row.columnChanges??=[]).push([num,"F"]);
    }
    row["column"+ending]=marks;
  }
  return row;
}

// Each source pair contributes once. The old headline excludes the
// extra typography passes, stress fixtures and early pilot inputs.
export function readerGroups(earlier,distance,revision,splits){
  const {fw,fx}=revision.arms;
  const conference=fw.papers.map(p=>readerPaper(p));
  const workshops=conference.filter(p=>+p.key.slice(2)<=27);
  const annual=conference.filter(p=>+p.key.slice(2)>27);
  const later=fx.papers.map(p=>readerPaper(p));
  const current=[...earlier.map(p=>readerPaper(p,distance.changes)),
    ...distance.papers.map(p=>readerPaper(p)),...conference,...later];
  if(new Set(current.map(p=>p.key)).size!==current.length||
     new Set(current.map(p=>p.inputs)).size!==current.length)throw Error("Duplicate paper");
  const currentWords=hyphenPapers(current,"joined");
  // A joined reference can refer to a word outside the selection, or
  // to the same printed text in more than one place. Show them apart.
  const scope=name=>hyphenPapers(current,"joined",(p,n)=>
    splits.entries[p.key]?.find(item=>item[0]===n)?.[1]===name);
  const insideWords=scope("inside"),contextWords=scope("context");
  return {workshops,annual,later,current,currentWords,insideWords,contextWords};
}
