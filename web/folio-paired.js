// A paragraph that has rewrapped can acquire different *short lines*.
// Keep genuine outline nodes, section labels, table headers, page stamps
// and structure changes as vetoes. A dedicated index avoids spending
// another test's occurrence-search budget.
const marginsBooks=new WeakMap();
function marginLabels(book,span){
  return nearSection(book,span).filter(line=>
    /^(?:\d|[(]?\d+[.)]|[A-Z][.)]|[IVX]+[.) ]|[A-Z][A-Z ]{3,}$|[A-Z][a-z]+ [A-Z]|Figure|Tab(?:le)?[ .]|Appendix|Supplement|Chapter|Section|Part|Algorithm|[\p{Script=Han}])/u.test(line)||
    /[:：]$/u.test(line)||line.split(" ").length<4
  );
}
async function verifyLongMargins(a,row,b,y){
  const x=row.from,c=row.choices[0];
  if(!y||y.tail||y.parts||y.pin||!x||x.page!==y.page||
    row.risks.length!==1||row.choices.length!==1||!c||row.changedHeading||
    row.transformedQuad||row.sameQuadKey||row.paper?.blocked||row.paper?.role||
    !wrapSource(a,row,b)||b.inkStamps.has(y.page)||b.existing.some(r=>r.page===y.page))return false;
  const joint=row.status==="changed"&&row.reason==="slot"&&row.risks[0]==="revision"&&
    c.evidence==="anchors"&&!c.exact;
  const near=row.status==="review"&&row.risks[0]===row.reason&&
    ["scope","surrounding"].includes(row.reason)&&c.evidence==="quote"&&c.exact;
  if(!joint&&!near)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p?.offsets||!q?.offsets||p.rotation||q.rotation||p.dynamic||q.dynamic||
    !similarPaper(p,q)||p.unit!==q.unit||p.text.length+q.text.length>36000||
    (!nearbyDash(p,x)&&!nearbyDash(q,y))||!validTarget(b,row,y)||wrapAlert(a,row,b,y)||
    ownerAt(a,x)||ownerAt(b,y)||!identicalArray(marginLabels(a,x),marginLabels(b,y)))return false;
  const clear=(p,t)=>t.start>=96&&t.end+96<p.text.length&&
    !uncertainAt(p,{start:Math.max(0,t.start-180),end:Math.min(p.text.length,t.end+180)});
  if(!clear(p,x)||!clear(q,y))return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  return citation.pairedMargins(wrapPage(a,x.page,marginsBooks),x.start,x.end,
    wrapPage(b,y.page,marginsBooks),y.start,y.end,g,h);
}
