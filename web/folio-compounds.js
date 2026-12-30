// Optional, manual search. Keep every earlier result in its original
// position. A new variant can only append a preview, never a decision.
function withCompounds(book,row,q,base){
  if(q.damaged||base.limited||!q.raw.match(/[-‐]/u))return base;
  const x=row.from,src=project.a.pages[x.page];
  const omitted=Int32Array.from(physicalDashes(src).filter(i=>i>=x.start+2&&i+2<x.end),i=>i-x.start);
  const prior=new Set(base.list.map(hit=>spanKey(hit.s)));
  const extra=[];
  let limited=false,seen=0,units=0;
  for(const [page,p]of book.pages.entries()){
    units+=p.text.length;
    if(units>5000000){limited=true;break}
    if(!p.offsets||!p.raw||p.text.length>240000){limited=true;continue}
    const cuts=physicalDashes(p);
    if(cuts.length+omitted.length<2)continue;
    if(cuts.length>8192){limited=true;continue}
    const more=mixedEngine(p.text,cuts,q.raw,omitted,q.left,q.right);
    if(more.length>=405)limited=true;
    for(let i=0;i<more.length;i+=5){
      if(++seen>500)break;
      const s={page,start:more[i],end:more[i+1]};
      if(!quoteBoundary(p,s.start)||!quoteBoundary(p,s.end)||!validTarget(book,row,s))continue;
      const key=spanKey(s);
      if(prior.has(key))continue;
      prior.add(key);
      extra.push({s,left:more[i+2],right:more[i+3],flags:5});
    }
    if(seen>500){limited=true;break}
  }
  extra.sort((a,b)=>Math.min(b.left,b.right)-Math.min(a.left,a.right)||
    (b.left+b.right)-(a.left+a.right)||Math.abs(q.page-a.s.page)-Math.abs(q.page-b.s.page)||
    a.s.page-b.s.page||a.s.start-b.s.start);
  const list=base.list.concat(extra);
  return {list:list.slice(0,40),limited:limited||list.length>40};
}
