// A single highlight may be redrawn as several runs at a subscript.
// Keep its original outline only when the entire line moved together.
async function retainSharedLine(a,b,rows,signal){
  let budget=480000;
  const shares=(p,x)=>{
    for(let k=x.start-1;k<x.end;k++){
      if(p.offsets[k]===p.offsets[k-1]&&p.text[k-1]==="f"&&"fil".includes(p.text[k]))return true;
    }
    return false;
  };
  for(const r of rows){
    if(!simpleAligned(a,b,r)||r.type!=="Highlight"||r.choices.length!==1||
       r.choices[0].evidence!=="quote"||!(r.choices[0].context_score>=85))continue;
    const x=r.from,y=chosen(r),n=x.end-x.start;
    if(!y||n<8||n>320||y.patch||!typeEligible(a,r,b,y)||b.inkStamps.has(y.page)||
       b.existing.some(note=>note.page===y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(p.unit!==q.unit||!p.offsets||!q.offsets||!equalView(p,q)||
       x.start<4||x.end+4>p.text.length||y.start<4||y.end+4>q.text.length||
       !shares(p,x)||!shares(q,y)||p.text.slice(x.start-4,x.end+4)!==q.text.slice(y.start-4,y.end+4)||
       uncertainAt(p,{start:x.start-4,end:x.end+4})||uncertainAt(q,{start:y.start-4,end:y.end+4}))continue;
    const text=clipText(a,x);
    if(!text||text.includes("\n")||text!==clipText(b,y))continue;
    const cost=p.text.length+q.text.length;
    if(cost>budget||cost>120000)continue;
    budget-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page),saved=new Float64Array(r.quad);
    if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
       !shapeHits(a,g,x,saved))continue;
    const draw=quadFrom(b,y,h);
    const line=sharedLine(g,h,x.start,x.end,y.start,saved,new Float64Array(draw),p.unit);
    if(line.length!==8||!shapeHits(b,h,y,line))continue;
    const points=Array.from(line);
    if(!safeQuad(points)||!inBounds(q,points)||!checkQuads(b,y,points))continue;
    r.transformedQuad={key:spanKey(y),q:points};
  }
}
