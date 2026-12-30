// Keep the physical end of a selected ligature across a column move.
// No new match or status. An ordinary single-text-glyph ending is not
// sufficient. The reader must already have matched a single exact run.
async function carryLigatures(a,b,rows,signal){
  let work=480000;
  for(const r of rows){
    if(!simpleAligned(a,b,r)||r.choices.length!==1)continue;
    const x=r.from,y=chosen(r),n=x.end-x.start;
    if(!y||y.pin||y.parts||y.tail||y.end-y.start!==n||n<8||n>440||
       !typeEligible(a,r,b,y)||b.inkStamps.has(y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(p.unit!==q.unit||!p.offsets||!q.offsets||!equalView(p,q)||
       !citation.ligatureEnding(p.text,x.start,x.end)||
       !citation.ligatureEnding(q.text,y.start,y.end))continue;
    const flank=s=>({start:s.start-12,end:s.end+12});
    if(uncertainAt(p,flank(x))||uncertainAt(q,flank(y))||
       p.text.slice(x.start-12,x.end+12)!==q.text.slice(y.start-12,y.end+12)||
       clipText(a,x)!==clipText(b,y))continue;
    const cost=p.text.length+q.text.length;
    if(cost>work||cost>160000)continue;
    work-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page),saved=new Float64Array(r.quad);
    if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
       !shapeHits(a,g,x,saved))continue;
    const draw=quadFrom(b,y,h);
    if(draw.length!==8)continue;
    const out=ligatureProjection(g,h,x.start,x.end,y.start,saved,new Float64Array(draw),p.unit);
    if(out.length!==8||!shapeHits(b,h,y,out))continue;
    const points=Array.from(out);
    if(!safeQuad(points)||!checkQuads(b,y,points)||!inBounds(q,points))continue;
    r.transformedQuad={key:spanKey(y),q:points};
    r.ligatureEdge=true;
  }
}
