// The last, detached proof mark has its own text run. A deep
// preceding stripe can catch its top even though the user stopped
// at the period on the last line. Only shorten an existing exact
// batch match when the physical and text evidence agree.
async function removeStrayClosers(a,b,rows,signal){
  let allowance=48;
  const hits=(book,grid,t,shape)=>{
    const span=JSON.parse(book.core.selectGlyphs(grid,new Float64Array(shape)));
    return span.used>0&&!span.holes&&!span.missed&&span.start===t.start&&span.end===t.end;
  };
  for(const row of rows){
    const x=row.from,c=row.choices[0],y=c?.to;
    if(!row.batch||row.status!=="same"||row.reason!=="aligned"||!row.preselect||
        row.chosen!==0||row.choices.length!==1||row.quad?.length!==16||
        !c?.exact||c.evidence!=="quote"||!y||row.manual||row.action||row.byRule||
        row.transformedQuad||row.sameQuadKey||row.paper?.blocked||row.paper?.role||
        !wrapSource(a,row,b)||!typeEligible(a,row,b,y)||x.end-x.start!==y.end-y.start||
        b.inkStamps.has(y.page)||b.existing.some(r=>r.page===y.page))continue;
    const l=a.pages[x.page],r=b.pages[y.page];
    if(!r.offsets||!equalView(l,r)||r.dynamic||r.rotation||r.unit!==l.unit||
       uncertainAt(r,y)||l.text.slice(x.end-2,x.end)!==r.text.slice(y.end-2,y.end))continue;
    const end=l.text.slice(x.end-2,x.end);
    if(!/^[.。][■□∎]$/u.test(end)||clipText(a,x)!==clipText(b,y))continue;
    const interior=(p,t)=>Array.from(p.lines).filter(i=>t.start<i&&i<t.end);
    const s=interior(l,x),t=interior(r,y);
    if(s.length!==2||t.length!==2||s[1]!==x.end-1||t[1]!==y.end-1||
       s[0]-x.start!==t[0]-y.start||!l.lines.includes(x.end)||!r.lines.includes(y.end))continue;
    if(allowance--<=0)return;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(!hits(a,g,x,row.quad)||!citation.detachedCloser(g,h,x.start,s[0],x.end,y.start,
         new Float64Array(row.quad),l.unit,end))continue;
    const u={...x,end:x.end-1},v={...y,end:y.end-1};
    if(!validTarget(b,row,v)||!a.core.reversible(g,u.start,u.end)||
       !b.core.reversible(h,v.start,v.end)||
       rows.some(z=>z!==row&&z.type===row.type&&z.choices.some(it=>it.to&&spanKey(it.to)===spanKey(v))))continue;
    const output=quadFrom(b,v,h);
    if(!output.length||!safeQuad(output)||!checkQuads(b,v,output)||!inBounds(r,output)||
       !hits(b,h,v,output)||!hits(a,g,u,quadFrom(a,u,g)))continue;
    row.from=u;
    row.choices[0]={...c,to:v};
    row.closingMark=end.slice(-1);
    row.transformedQuad={key:spanKey(v),q:output};
  }
}
