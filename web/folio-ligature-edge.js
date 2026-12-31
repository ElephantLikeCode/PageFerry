// A two-letter ending can have one printed origin. Preserve an existing
// two-line highlighter if the whole word, its neighbours and every box
// moved together. Never extend an edge by a guessed character width.
async function preserveLastGlyph(a,b,rows,signal){
  let remaining=550000;
  for(const r of rows){
    const x=r.from,y=chosen(r),c=r.choices[0];
    if(r.type!=="Highlight"||r.status!=="same"||!r.preselect||!r.batch||
       r.reason!=="aligned"||r.risks.length||r.chosen!==0||r.manual||r.byRule||r.action||
       r.transformedQuad||r.sameQuadKey||r.changedHeading||r.paper?.role||r.paper?.blocked||
       r.quad?.length!==16||!x||!y||!c?.exact||c.evidence!=="quote"||
       !(c.context_score>=95)||r.choices.slice(1).some(t=>!(c.context_score-t.context_score>=28))||
       y.pin||y.parts||y.tail||y.patch||x.end-x.start<6||x.end-x.start>48||
       x.end-x.start!==y.end-y.start||!wrapSource(a,r,b)||!typeEligible(a,r,b,y)||
       b.inkStamps.has(y.page)||b.existing.some(v=>v.page===y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const whole=clipText(a,x);
    if(!q?.offsets||q.dynamic||q.rotation||p.unit!==q.unit||!similarPaper(p,q)||
       !/^[A-Za-z]{2,24}[-‐]\n[A-Za-z]{2,24}$/u.test(whole)||whole!==clipText(b,y)||
       !citation.ligatureEnding(p.text,x.start,x.end)||!citation.ligatureEnding(q.text,y.start,y.end)||
       p.offsets[x.end-1]!==p.offsets[x.end-2]||q.offsets[y.end-1]!==q.offsets[y.end-2]||
       p.text.slice(x.start-12,x.end+12)!==q.text.slice(y.start-12,y.end+12)||
       uncertainAt(p,{start:x.start-12,end:x.end+12})||uncertainAt(q,{start:y.start-12,end:y.end+12}))continue;
    const cost=p.text.length+q.text.length;
    if(remaining<cost||cost>120000)continue;
    remaining-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page),saved=new Float64Array(r.quad);
    if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
       !shapeHits(a,g,x,saved))continue;
    const draw=quadFrom(b,y,h);
    if(draw.length!==16)continue;
    const out=citation.wrappedLigature(g,h,x.start,x.end,y.start,saved,new Float64Array(draw),p.unit);
    if(out.length!==16||!shapeHits(b,h,y,out))continue;
    const points=Array.from(out);
    if(!checkQuads(b,y,points)||!inBounds(q,points)||!safeQuad(points))continue;
    r.transformedQuad={key:spanKey(y),q:points};
  }
}
