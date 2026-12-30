// A separate budget for recovering a lost or badly cropped quotation.
// Only add suggestions after all automatic decisions are complete.
// Save the former passage as an alternative even when it looks too long.
const bracketBooks=new WeakMap();
function nestedRanges(x,y){
  return x.page===y.page&&(
    x.start<=y.start&&y.end<=x.end||y.start<=x.start&&x.end<=y.end
  );
}
async function inspectQuoteEdges(a,row,b){
  const x=row.from,c=row.choices[0],old=c?.to;
  if(x.end-x.start<56||row.choices.length>1)return;
  const absent=!c&&row.status==="missing"&&row.reason==="no_hit"&&!row.risks.length;
  const revised=!!old&&!old.parts&&!old.tail&&!old.pin&&!c.exact&&
    row.status==="changed"&&["slot","sentence"].includes(row.reason)&&
    row.risks.length===1&&row.risks[0]==="revision"&&
    Math.abs((x.end-x.start)-(old.end-old.start))>=5;
  if(!absent&&!revised)return;
  const p=a.pages[x.page],u=wrapPage(a,x.page,bracketBooks);
  const book=wrapBook(b,bracketBooks).spelling;
  let page=citation.bracketPage(u,x.start,x.end,book),fit=citation.bracketRange;
  if(page<0&&revised){
    page=citation.curlyPage(u,x.start,x.end,book);
    fit=citation.curlyRange;
  }
  if(page<0||old&&old.page!==page||b.inkStamps.has(page))return;
  const q=b.pages[page];
  if(!q?.offsets||q.dynamic||q.rotation)return;
  const v=wrapPage(b,page,bracketBooks);
  const [start,end]=fit(u,x.start,x.end,v);
  if(start==null)return;
  const to={page,start,end};
  if(old&&(!nestedRanges(old,to)||Math.abs((end-start)-(old.end-old.start))<5))return;
  const [i,j]=fit(v,start,end,u);
  const unclear=(f,l,h)=>uncertainAt(f,{start:Math.max(0,l-40),end:Math.min(f.text.length,h+40)});
  if(i!==x.start||j!==x.end||!validTarget(b,row,to)||
     unclear(p,i,j)||unclear(q,start,end)||!nearbyDash(p,x)&&!nearbyDash(q,to)||
     !a.core.reversible(await a.grid(x.page),i,j)||
     !b.core.reversible(await b.grid(page),start,end)||
     !await hasPrintableTarget(b,row,to))return;
  const hint=old?end-start<old.end-old.start?"crop":"extend":"gap";
  row.choices.unshift({to,exact:false,evidence:"wrap_location",readingChoice:hint});
  row.changedHeading=wrapAlert(a,row,b,to);
  if(absent){
    row.status="review";
    row.reason=row.changedHeading?"heading_change":"surrounding";
    row.risks=[row.reason,"weak"];
  }
  // A previous decision to review a changed sentence must survive.
  row.preselect=row.batch=false;
  row.chosen=-1;
}

function displayNumber(book,s){
  const p=book.pages[s.page];
  if(!p.offsets||p.rotation||p.dynamic||book.inkStamps.has(s.page)||
     uncertainAt(p,{start:s.start,end:Math.min(p.text.length,s.end+1)}))return;
  const at=p.offsets[s.end];
  const text=p.raw.slice(at,at+64);
  if(!/^=\s/u.test(text))return;
  // A matrix may contain glyphs from a symbol font. Require clean
  // glyphs for the equation name, equals sign and printed tag itself.
  const found=text.match(/\n(\((?:[A-Z]\.)?\d{1,3}(?:\.\d{1,3})?\))\n/u);
  if(!found)return;
  const start=p.offsets.indexOf(at+found.index+1,s.end),label=found[1];
  const end=start+label.length;
  if(start<0||end>p.text.length||p.text.slice(start,end).toUpperCase()!==label||
     p.offsets[end-1]!==at+found.index+label.length||uncertainAt(p,{start,end}))return;
  return label;
}
function sameDisplay(a,row,b){
  const x=row.from,[left,right]=row.choices;
  if(row.status!=="review"||row.reason!=="claimed"||row.changedHeading||
     row.risks.some(r=>r!=="claimed")||x.end-x.start>44||
     !row.choices.every(c=>c.exact&&c.evidence==="quote"&&c.context_score>=86&&
        !c.readingChoice&&typeEligible(a,row,b,c.to))||
     left.to.page===x.page||right.to.page!==x.page)return;
  const n=displayNumber(a,x),other=displayNumber(b,left.to);
  if(!n||!other||other===n||displayNumber(b,right.to)!==n)return;
  const y=right.to;
  if(!citation.displayFrame(wrapPage(a,x.page,bracketBooks),x.start,x.end,
        wrapPage(b,y.page,bracketBooks),y.start,y.end))return;
  row.choices=[{...right,readingChoice:"display",number:n,alternate:other},left];
  row.chosen=-1;
  row.preselect=false;
}

// A revision in one section and a verbatim quote in another can both
// be reasonable places to read. Prefer a unique, fully supported quote
// for inspection, but preserve the conflict and the other position.
const citationVisits=new WeakMap();
async function earlierQuotation(a,row,b){
  const x=row.from,items=row.choices,first=items[0];
  if(items.length<2||items.length>6||row.changedHeading||row.quotedSpans||
     !["claimed","reused","slot"].includes(row.reason)||
     !["changed","review"].includes(row.status)||
     !row.risks.length||row.risks.some(r=>!["scope","revision","many","claimed","typography","tie"].includes(r))||
     items.some(c=>c.readingChoice)||!first.to||first.to.pin||first.to.parts||first.to.tail||
     !["quote","anchors","revision"].includes(first.evidence)||
     !items.slice(1).some(c=>c.exact&&c.evidence==="quote"&&c.context_score>=84))return;
  const book=wrapPage(a,x.page,citationVisits);
  let best=null;
  for(const c of items){
    const y=c.to;
    if(!c.exact||c.evidence!=="quote"||!y||!typeEligible(a,row,b,y))continue;
    const q=b.pages[y.page];
    if(!q?.offsets||b.inkStamps.has(y.page)||q.rotation||q.dynamic||uncertainAt(q,y))continue;
    const view=wrapPage(b,y.page,citationVisits);
    if(!citation.supportedQuotation(book,x.start,x.end,view,y.start,y.end)&&
       !citation.reviewQuote(book,x.start,x.end,view,y.start,y.end))continue;
    if(best||c===first)return;
    best=c;
  }
  if(!best||best.context_score<84||best.context_score+6<first.context_score)return;
  const y=best.to;
  if(!a.core.reversible(await a.grid(x.page),x.start,x.end)||
     !b.core.reversible(await b.grid(y.page),y.start,y.end))return;
  row.choices=[{...best,readingChoice:"original"},...items.filter(c=>c!==best)];
  row.chosen=-1;
  row.preselect=false;
}
async function reconsiderEdges(a,b,rows,signal){
  let left=320;
  for(const row of rows){
    if(row.batch||row.action||row.manual||row.byRule||row.chosen>0||row.invalidTargets||
       row.folioWitness||row.sameQuadKey||row.transformedQuad||
       row.status==="same"||row.choices.length>6||!wrapSource(a,row,b))continue;
    if(left--<=0)return;
    signal?.throwIfAborted();
    if(row.choices.length===2)sameDisplay(a,row,b);
    if(row.choices.length>=2)await earlierQuotation(a,row,b);
    else await inspectQuoteEdges(a,row,b);
  }
}
