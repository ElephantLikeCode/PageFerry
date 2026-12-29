// A bad glyph elsewhere on the page is not evidence about this mark.
// The fallback cannot relocate a span, remove a conflict, override a
// heading mismatch, or act on an ambiguous page. It can corroborate
// an already exact location using the physical original of a full book.
function physicalWitness(a,b,signal){
  let pairs,ordered;
  const checked=new Map();
  function prepare(){
    const key=p=>p.text.length>=80&&new Set(p.text.slice(0,2048)).size>=13?p.text:"";
    pairs=pairPages(a.core,a.pages.map(key),b.pages.map(key));
    // Require one embedding by raw sheet text. Do not rely on order
    // to choose between identical target pages, even with a full match.
    ordered=JSON.parse(a.core.orderedSurfaces(
      JSON.stringify(a.pages.map(p=>"!"+p.raw)),JSON.stringify(b.pages.map(p=>"!"+p.raw))));
    if(ordered.length!==a.count||!ordered.every((j,i)=>{
      const p=a.pages[i],q=b.pages[j];
      return q&&p.text===q.text&&p.raw===q.raw&&p.rotation===q.rotation&&equalView(p,q);
    }))ordered=[];
  }
  return async (row,top)=>{
    const from=row.from,to=top?.to;
    if(!from||!to||!top.exact||to.tail||to.parts||row.issue||row.brokenEdit||!row.anchored||
       row.paper?.blocked||row.paper?.role||!SUPPORTED.includes(row.type)||row.status!=="same"||
       row.risks.length||b.signed||b.outputUnavailable||a.failed.length||b.failed.length||
       b.existing.length||from.start!==to.start||from.end!==to.end||!checkQuads(b,to,row.quad))return false;
    const i=from.page,j=to.page,p=a.pages[i],q=b.pages[j];
    if(!(p.uncertain.length||q.uncertain.length)||uncertainAt(p,from)||uncertainAt(q,to)||
       !identicalArray(p.lines,q.lines)||!identicalArray(p.offsets,q.offsets))return false;
    if(!pairs)prepare();
    if(pairs[i]!==j||ordered[i]!==j)return false;
    if(!checked.has(i)){
      try{checked.set(i,await proveSheet(a,i,b,j,signal))}
      catch{signal?.throwIfAborted();checked.set(i,false)}
    }
    return checked.get(i);
  };
}
