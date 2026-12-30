// Do not construct any index for a page with a changed operating
// condition or for a candidate that doesn't contain a line-end dash.
const spellingCatalogues=new WeakMap();
function spellingCatalogue(book){
  if(!spellingCatalogues.has(book)){
    spellingCatalogues.set(book,citation.spellingBook(book.pages.map(p=>p.raw)));
  }
  return spellingCatalogues.get(book);
}
async function adjoiningWrap(a,row,b,y){
  const x=row.from;
  if(row.reason!=="aligned"||row.type!=="Highlight"||!x||!y||x.tail||x.parts||x.pin||
     y.tail||y.parts||y.pin||row.strokes||row.patch||row.issue||!row.anchored)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets)return false;
  const before=printSpan(p,x),after=printSpan(q,y);
  if(!citation.adjacentWrap(before,after))return false;
  if(!wrapSource(a,row,b)||!equalView(p,q)||q.rotation||q.dynamic||!validTarget(b,row,y))return true;
  return !citation.retainedCompound(before,after,wrapBook(a,relatedBooks).spelling,
    wrapBook(b,relatedBooks).spelling,await a.grid(x.page),await b.grid(y.page));
}
async function checkedLineBreak(a,row,b,y){
  const x=row.from,c=row.choices[0];
  if(!x||!y||x.pin||x.parts||x.tail||y.pin||y.parts||y.tail||x.page!==y.page||
     row.choices.length!==1||row.risks.length!==1||!row.anchored||row.issue||
     row.replyTo||row.replies?.length||row.patch||row.strokes||row.brokenEdit||row.components||
     row.type!=="Highlight"||!safeQuad(row.quad)||a.failed.length||b.failed.length||
     b.signed||b.outputUnavailable||a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||
     a.count+b.count>1200||!validTarget(b,row,y))return false;
  const nearby=c.exact&&row.status==="review"&&["scope","surrounding"].includes(row.reason)&&
    row.risks[0]===row.reason;
  const inner=!c.exact&&row.status==="changed"&&row.reason==="slot"&&row.risks[0]==="revision"&&
    c.text_score>=95&&c.context_score>=66&&x.end-x.start>=50;
  if(!nearby&&!inner)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets||!equalView(p,q)||p.rotation||q.rotation||p.dynamic||q.dynamic||
     p.uncertain.length||q.uncertain.length||!sharedOwner(a,x,b,y))return false;
  const broken=(pg,s)=>/[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(
    pg.raw.slice(Math.max(0,pg.offsets[s.start]-118),pg.offsets[s.end]+118));
  if(!broken(p,x)&&!broken(q,y))return false;
  if(headingConflict(a,x,b,y)||editionHazard(a,row,b,y)||structuredChange(a,row,b,y))return false;
  return citation.lineWitness(printSpan(p,x),printSpan(q,y),spellingCatalogue(a),
    spellingCatalogue(b),await a.grid(x.page),await b.grid(y.page));
}
