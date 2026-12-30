// Local, immutable PDF views only. Do not spend the earlier witness's
// search allowance on a fallback, or turn a previously automatic item
// into a review item when many notes share a book.
const wrapBooks=new WeakMap();
const suggestionBooks=new WeakMap();
const relatedBooks=new WeakMap();
const offsetBooks=new WeakMap();
const islandBooks=new WeakMap();
function wrapBook(book,cache){
  let entry=cache.get(book);
  if(!entry){
    const spelling=citation.spellingBook(book.pages.map(p=>p.raw));
    entry={spelling,pages:new Map()};
    cache.set(book,entry);
  }
  return entry;
}
function wrapPage(book,number,cache=wrapBooks){
  const entry=wrapBook(book,cache);
  if(!entry.pages.has(number)){
    entry.pages.set(number,citation.reflowPage(entry.spelling,number,printLayout(book.pages[number])));
  }
  return entry.pages.get(number);
}

function wrapSource(a,row,b){
  const x=row.from;
  if(!x||x.pin||x.parts||x.tail||x.end-x.start<3||x.end-x.start>440||
     !row.anchored||row.issue||row.replyTo||row.replies?.length||row.patch||row.strokes||
     row.brokenEdit||row.components||row.type!=="Highlight"||!safeQuad(row.quad)||
     a.failed.length||b.failed.length||b.signed||b.outputUnavailable||
     a.inkStamps.has(x.page)||a.count+b.count>1200)return false;
  const p=a.pages[x.page];
  return p?.offsets&&!p.rotation&&!p.dynamic&&!uncertainAt(p,x);
}
function nearbyDash(p,s){
  return /[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(
    p.raw.slice(Math.max(0,p.offsets[s.start]-144),p.offsets[s.end]+144));
}

// Comparison of independently reconstructed text highlights only.
// The image and original-quad paths still require equalView. In this
// branch both grids are checked and no source coordinate is copied.
function similarPaper(p,q){
  if(equalView(p,q))return true;
  const a=p.view,b=q.view;
  return p.unit===1&&q.unit===1&&a.length===4&&b.length===4&&
    a[0]===b[0]&&a[1]===b[1]&&[2,3].every(i=>{
      const before=a[i]-a[i-2],after=b[i]-b[i-2];
      return before>=250&&after>=250&&Math.abs(before-after)<=Math.min(1,.002*before,.002*after);
    });
}

// A reflowed numbered section may now start on the preceding page.
// Do not bridge headings with different numbers, linked outlines,
// missing titles, or a new unnumbered subheading.
function wrapSection(book,s){
  const p=book.pages[s.page],offset=p.offsets[s.start];
  const prior=s.page?book.pages[s.page-1]:null;
  const tail=(prior&&!prior.dynamic&&!prior.rotation?prior.raw.slice(-3600)+"\n":"")+p.raw.slice(0,offset);
  const titles=tail.slice(-5200).split("\n").slice(0,-1).reverse();
  const label=titles.find(t=>/^(?:\d+|[A-Z])(?:\.\d+){1,3} [A-Z][^\n]{4,82}$/u.test(t));
  if(!label)return "";
  for(const hint of nearSection(book,s)){
    if(hint===label)break;
    if(!/^[a-z].*[-\u2010]$/u.test(hint))return "";
  }
  return label;
}
function wrapOwner(a,x,b,y){
  if(sharedOwner(a,x,b,y))return true;
  if(ownerAt(a,x)||ownerAt(b,y))return false;
  if(x.page===y.page){
    const p=a.pages[x.page],q=b.pages[y.page];
    // Only the existing, physically verified edition stamp can be
    // omitted here. Keep the full list of other section candidates.
    const mark=marginEdition(p,pageLabel(p,0));
    if(mark&&mark===marginEdition(q,pageLabel(q,0))&&sharedOwner(a,x,b,y,true))return true;
    return false;
  }
  const label=wrapSection(a,x);
  return !!label&&label===wrapSection(b,y);
}
// The oldest line in the look-back window may be a running number,
// caption or prose before this section. Require an unambiguous numbered
// heading as the most recent signal in both documents and verify the
// entire passage from the heading. A different first line, a competing
// candidate or a linked outline blocks this path.
const titleBooks=new WeakMap();
function withinTitle(a,x,b,y){
  if(x.page!==y.page||ownerAt(a,x)||ownerAt(b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const title=nearSection(a,x)[0];
  if(!title||title!==nearSection(b,y)[0]||
     !/^[1-9]\d?(?:\.\d+){0,3}\.? [A-Z][A-Za-z ,()–-]{14,80}$/u.test(title)||
     !pageLabel(p,0)||pageLabel(p,0)!==pageLabel(q,0)||!equalView(p,q)||
     uncertainAt(p,{start:0,end:Math.min(p.text.length,x.end+128)})||
     uncertainAt(q,{start:0,end:Math.min(q.text.length,y.end+128)}))return false;
  return citation.sameTitleRun(wrapPage(a,x.page,titleBooks),x.start,x.end,
    wrapPage(b,y.page,titleBooks),y.start,y.end,title);
}
function wrapAlert(a,row,b,y){
  return headingConflict(a,row.from,b,y)||editionHazard(a,row,b,y)||structuredChange(a,row,b,y);
}
async function wrapEvidence(a,row,b,y,reviewOnly=false){
  const x=row.from;
  if(!y||y.pin||y.parts||y.tail||Math.abs(x.page-y.page)>1||
     b.inkStamps.has(y.page)||!validTarget(b,row,y))return 0;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!q.offsets||q.rotation||q.dynamic||!similarPaper(p,q)||
     row.sameQuadKey||row.transformedQuad||
     uncertainAt(p,{start:Math.max(0,x.start-144),end:Math.min(p.text.length,x.end+144)})||
     uncertainAt(q,{start:Math.max(0,y.start-144),end:Math.min(q.text.length,y.end+144)})||
     (!nearbyDash(p,x)&&!nearbyDash(q,y))||
     (!reviewOnly&&wrapAlert(a,row,b,y)))return 0;
  const byTitle=!wrapOwner(a,x,b,y);
  if(byTitle&&(reviewOnly||row.choices.length!==1||!withinTitle(a,x,b,y)))return 0;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return 0;
  if(byTitle)return citation.compareWrap(wrapPage(a,x.page,titleBooks),x.start,x.end,
    wrapPage(b,y.page,titleBooks),y.start,y.end,g,h)===2?2:0;
  const proof=citation.compareWrap(wrapPage(a,x.page),x.start,x.end,
    wrapPage(b,y.page),y.start,y.end,g,h);
  if(!reviewOnly&&proof!==2&&x.page===y.page&&row.choices.length===1&&
     !uncertainAt(p,{start:Math.max(0,x.start-164),end:Math.min(p.text.length,x.end+164)})&&
     !uncertainAt(q,{start:Math.max(0,y.start-164),end:Math.min(q.text.length,y.end+164)})&&
     citation.offsetWrap(wrapPage(a,x.page,offsetBooks),x.start,x.end,
       wrapPage(b,y.page,offsetBooks),y.start,y.end,g,h))return 2;
  if(proof||reviewOnly||x.page!==y.page||!equalView(p,q)||row.choices.length!==1||
     row.reason!=="slot"||row.status!=="changed"||x.end-x.start<30||
     row.choices[0].text_score<95||row.choices[0].context_score<90)return proof;
  return citation.familyWrap(wrapPage(a,x.page,relatedBooks),x.start,x.end,
    wrapPage(b,y.page,relatedBooks),y.start,y.end,g,h)?3:0;
}

// A two-anchor match can include a printed continuation dash at an edge.
// Only that one surplus glyph can be removed. An arbitrary one-character
// difference might be a sign, digit, amendment, etc.
function surplusDash(p,span,start,end){
  let k;
  if(span.start===start-1&&span.end===end)k=span.start;
  else if(span.start===start&&span.end===end+1)k=end;
  else return false;
  const at=p.offsets[k];
  return at>=2&&/^[a-z]{2}[-\u2010]\n[a-z]{2}$/u.test(p.raw.slice(at-2,at+4));
}

// Recover a missing selection from its two neighbours. Both projections
// must point at the same glyphs. A short matching frame is review-only.
async function recoverWrap(a,row,b){
  const n=row.choices.length,c=row.choices[0];
  const absent=!n&&row.status==="missing"&&row.reason==="no_hit"&&!row.risks.length;
  const edge=n===1&&row.status==="changed"&&row.reason==="slot"&&!c.exact&&
    row.risks.length===1&&row.risks[0]==="revision"&&c.evidence==="anchors";
  const fragment=n===1&&row.status==="review"&&c.exact&&c.evidence==="quote"&&
    c.context_score<55&&row.risks.includes("weak")&&
    row.risks.every(k=>["scope","short","weak","claimed"].includes(k));
  if(!(absent||edge||fragment)||!wrapSource(a,row,b))return;
  const x=row.from,p=a.pages[x.page],q=b.pages[x.page];
  if(!absent&&(!c.to||c.to.pin||c.to.parts||c.to.tail||c.to.page!==x.page))return;
  if(!q?.offsets||q.rotation||q.dynamic||!similarPaper(p,q)||
     !nearbyDash(p,x)&&!/[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(q.raw))return;
  if(fragment&&(x.end-x.start>24||
     !/[a-z]{2}[-\u2010]\n$/u.test(p.raw.slice(Math.max(0,p.offsets[x.start]-4),p.offsets[x.start]))))return;
  const u=wrapPage(a,x.page),v=wrapPage(b,x.page);
  const [start,end]=citation.suggestWrap(u,x.start,x.end,v);
  if(start==null||edge&&!surplusDash(q,c.to,start,end)||
     fragment&&start<c.to.end&&end>c.to.start)return;
  const [i,j]=citation.suggestWrap(v,start,end,u);
  if(i!==x.start||j!==x.end)return;
  const to={page:x.page,start,end};
  const proof=await wrapEvidence(a,row,b,to,true);
  if(!proof||!absent&&proof!==2)return;
  const choice={to,exact:false,evidence:"split_witness"};
  // A literal occurrence elsewhere is still a choice for the reader.
  // Do not make an automatic decision in the face of that conflict.
  row.choices=fragment?[choice,c]:[choice];
  row.changedHeading=wrapAlert(a,row,b,to);
  row.reason=row.changedHeading?"heading_change":"surrounding";
  row.risks=fragment?[row.reason,"weak"]:[row.reason];
  row.status="review";
}
async function pairedWrap(a,row,b,y){
  const c=row.choices[0];
  if(!c||c.evidence==="wrap_location"||row.risks.length!==1||!wrapSource(a,row,b))return false;
  const nearby=row.status==="review"&&row.risks[0]===row.reason&&
    ["scope","surrounding"].includes(row.reason)&&(c.exact||c.evidence==="split_witness");
  const inner=row.status==="changed"&&!c.exact&&row.reason==="slot"&&row.risks[0]==="revision";
  if(!nearby&&!inner)return false;
  if(row.choices.length>1){
    if(!c.exact||c.context_score<85||row.choices.slice(1).some(other=>
        !(c.context_score-other.context_score>=24)))return false;
  }
  const proof=await wrapEvidence(a,row,b,y);
  if(proof===3)row.relatedSpelling=true;
  return proof===2||proof===3;
}

// Reader-only alternative. A lost or weak choice may be restorable
// when the paragraph has moved several pages or the nearest literal
// occurrence belongs to a different paragraph. Require both directions.
// No spelling or section evidence is implied by this location.
async function suggestPassage(a,row,b){
  const lost=row.status==="missing"&&row.reason==="no_hit"&&
    !row.risks.length&&!row.choices.length;
  const revised=row.status==="changed"&&["similar","reused"].includes(row.reason)&&
    row.risks.includes("revision")&&row.risks.every(k=>["scope","revision"].includes(k));
  if(!(lost||revised)||row.choices.length>4||!wrapSource(a,row,b))return;
  const x=row.from,p=a.pages[x.page];
  let cache=suggestionBooks,fit=citation.suggestWrap;
  let u=wrapPage(a,x.page,cache);
  let page=citation.suggestWrapPage(u,x.start,x.end,wrapBook(b,cache).spelling);
  // For a long missing quote only, allow one space *outside* the
  // highlighted passage to change. Keep this search on its own budget.
  if(page<0&&lost&&x.end-x.start>=56){
    cache=islandBooks;
    u=wrapPage(a,x.page,cache);
    page=citation.islandPage(u,x.start,x.end,wrapBook(b,cache).spelling);
    fit=citation.fitIsland;
  }
  if(page<0||b.inkStamps.has(page))return;
  const q=b.pages[page];
  if(!q?.offsets||q.rotation||q.dynamic)return;
  const v=wrapPage(b,page,cache);
  const [start,end]=fit(u,x.start,x.end,v);
  if(start==null)return;
  const to={page,start,end};
  if(!validTarget(b,row,to)||uncertainAt(q,to)||
     !nearbyDash(p,x)&&!nearbyDash(q,to)||
     row.choices[0]&&spanKey(row.choices[0].to)===spanKey(to))return;
  const [i,j]=fit(v,start,end,u);
  if(i!==x.start||j!==x.end||
     !a.core.reversible(await a.grid(x.page),i,j)||
     !b.core.reversible(await b.grid(page),start,end))return;
  const choices=row.choices.filter(c=>spanKey(c.to)!==spanKey(to));
  row.choices=[{to,exact:false,evidence:"wrap_location"},...choices];
  row.changedHeading=wrapAlert(a,row,b,to);
  row.status="review";
  row.reason=row.changedHeading?"heading_change":"surrounding";
  row.risks=[row.reason,"weak"];
}
