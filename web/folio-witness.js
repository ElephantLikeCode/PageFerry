// A page is immutable after PDF extraction. Reuse the validated projection
// on later highlights. No PDF bytes or annotation notes cross this interface.
const printCache=new WeakMap();
function printLayout(pg){
  if(!printCache.has(pg))printCache.set(pg,citation.printPage(pg.text,pg.raw,pg.offsets,pg.lines));
  return printCache.get(pg);
}
function printSpan(pg,span){
  return citation.printSpan(printLayout(pg),span.start,span.end);
}
function verifyWitness(a,src,b,dst,reason){
  const p=a.pages[src.page],q=b.pages[dst.page];
  if(a.failed.length||b.failed.length||p.uncertain.length||q.uncertain.length||dst.tail||
     !p.offsets||!q.offsets)return false;
  const result=citation.rawProof(printSpan(p,src),printSpan(q,dst),reason);
  if(result!==2)return result===1;
  // Repetition of the masthead is a book-wide check.
  const title=editionHeader(a,p,pageLabel(p,0));
  return !!title&&title===editionHeader(b,q,pageLabel(q,0));
}
