// Shared by the offline browser and the command-line recount. Preserve
// original ordinal numbers in the CSV and remap only the local indices.
export const hyphenArms={ends:1,retained:2,relocated:4,incoming:8,joined:0};
export function hyphenPapers(papers,name){
  if(!Object.hasOwn(hyphenArms,name))throw Error("Unknown spelling stratum");
  const output=[];
  for(const p of papers){
    const index=name==="joined"?Array.from(p.kinds,(_,i)=>i).filter(i=>p.kinds[i]==="J"):
      (p.press??[]).filter(([,mask])=>mask&hyphenArms[name]).map(([n])=>n-1);
    if(!index.length)continue;
    const item={key:p.key,set:p.set,index};
    for(const [field,s]of Object.entries(p)){
      if(field==="kinds"||/^(?:base|final|rank|lift|reader|gamma)(?:Plain|Top|All)?$/.test(field)){
        item[field]=index.map(i=>s[i]).join("");
      }
    }
    const map=n=>index.indexOf(n-1)+1;
    for(const key of ["endDash","paint"]){
      if(p[key])item[key]=p[key].map(map).filter(n=>n>0);
    }
    if(p.moved)item.moved=p.moved.map(([n,v])=>[map(n),v]).filter(([n])=>n>0);
    output.push(item);
  }
  return output;
}
