const paragraphBooks=new WeakMap();
async function unchangedParagraph(a,row,b,y){
  if(!y||row.status!=="review"||!["scope","surrounding"].includes(row.reason)||
    row.risks.length!==1||row.risks[0]!==row.reason||row.choices.length!==1||
    !row.choices[0].exact||row.choices[0].evidence!=="quote"||!(row.choices[0].context_score>=95)||
    !wrapSource(a,row,b)||!typeEligible(a,row,b,y)||row.sameQuadKey||row.transformedQuad||
    row.paper?.blocked||row.paper?.role||row.changedHeading||b.inkStamps.has(y.page)||
    b.existing.some(m=>m.page===y.page))return false;
  const x=row.from,p=a.pages[x.page],q=b.pages[y.page];
  if(x.page!==y.page||!equalView(p,q)||!q.offsets||q.rotation||q.dynamic||
      x.end-x.start<8||row.quad.length>64||p.text.length+q.text.length>36000||
      normalizeSpaces(clipText(a,x))!==normalizeSpaces(clipText(b,y))||
      wrapAlert(a,row,b,y)||!sharedOwner(a,x,b,y))return false;
  const clear=(page,t)=>t.start>=96&&t.end+96<page.text.length&&
    !uncertainAt(page,{start:Math.max(0,t.start-304),end:Math.min(page.text.length,t.end+304)});
  if(!clear(p,x)||!clear(q,y))return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  return citation.unchangedInterval(wrapPage(a,x.page,paragraphBooks),x.start,x.end,
    wrapPage(b,y.page,paragraphBooks),y.start,y.end,g,h);
}
