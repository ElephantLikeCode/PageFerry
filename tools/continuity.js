// If another occurrence explains both sides much better, stop. A text
// match alone must never redirect a reviewer's note to an author's reply.
const contactDisputes=new WeakSet();
function holdContested(book){
  const {a,b}=book;
  const ordinary=s=>s&&!s.pin&&!s.tail&&!s.parts&&!s.patch;
  function edges(source,span){
    const text=source.pages[span.page]?.text;
    if(!text||!Number.isInteger(span.start)||!Number.isInteger(span.end))return;
    return [text.slice(Math.max(0,span.start-48),span.start),text.slice(span.end,span.end+48)];
  }
  for(const r of readyRows()){
    const x=r.from,c=r.choices[0],y=c?.to;
    if(r.type!=="Highlight"||r.choices.length<2||r.reason!=="aligned"||
       !ordinary(x)||!ordinary(y)||!c.exact||c.evidence!=="quote")continue;
    const left=edges(a,x),top=edges(b,y);
    if(!left||!top)continue;
    const print=(d,loc)=>clipText(d,loc).replace(/[\t\r\n ]+/gu," ").trim();
    const quote=print(a,x);
    if(!quote||quote!==print(b,y))continue;
    for(const alt of r.choices.slice(1)){
      const z=alt.to;
      if(!alt.exact||alt.evidence!=="quote"||!ordinary(z)||
         spanKey(z)===spanKey(y)||quote!==print(b,z))continue;
      const more=edges(b,z);
      if(more&&contestedLocation(...left,...top,...more)){
        contactDisputes.add(r);
        r.batch=false;r.status="review";r.reason="tie";r.risks=["tie"];
        break;
      }
    }
  }
}
// A changed publication date is not a changed section. Only the same
// bounding line we authenticate as a physical footer may be considered.
function verifiedIssueLine(book,row){
  if(row.reason!=="heading_change")return !row.changedHeading&&!wrapAlert(book.a,row,book.b,chosen(row));
  const mark=row.changedHeading,chosenAt=chosen(row);
  if(!Array.isArray(mark)||mark.length!==2||structuredChange(book.a,row,book.b,chosenAt))return false;
  const sansIssue=text=>text.replace(/\b(?:19|20)\d{2}\b/u,"").replace(/\.\d{1,2}$/u,"");
  return mark.every(t=>typeof t==="string"&&t.includes("https://doi.org/"))&&
    sansIssue(mark[0])===sansIssue(mark[1]);
}
function distinctWings(p,x,q,y,u,v,old,fresh){
  const before=p.text.slice(Math.max(0,x.start-52),x.start),after=p.text.slice(x.end,x.end+52);
  if(before.length!==52||after.length!==52||x.end-x.start<22||
     before!==q.text.slice(y.start-52,y.start)||after!==q.text.slice(y.end,y.end+52))return false;
  for(const w of [before,after]){
    const t=w.toLowerCase().replace(/[-‐\u00ad]/gu,"");
    if(!oneCitation(u.seen,t)||!oneCitation(v.seen,t))return false;
  }
  // Beyond the two local anchors also check sensitive signs, constraints and
  // quantities in the visible context. Do not hide a changed adjacent value.
  const qualifier=s=>JSON.stringify(s.toLowerCase().match(/\b(?:not|never|no|without|except|only|unless|nor|neither|cannot|before|after|less|more|increase|decrease|left|right|lower|upper|north|south|east|west|under|over)\b|\d+(?:[.,]\d+)?|[<>≤≥=±−%不否无未仅非]/gu)||[]);
  return qualifier(old[0])===qualifier(fresh[0])&&qualifier(old[2])===qualifier(fresh[2]);
}

// Extra automatic choices are never added to the manual batch list.
// Evidence is bound to this comparison and this exact source/target pair.
const contactProofs=new WeakMap();
function contactPending(book,row){
  const {a,b,rows}=book,x=row.from,c=row.choices?.[0],y=chosen(row);
  if(book!==project||book.readOnly||book.isDemo||riskyContact(row)||
     !x||!y||!c||c.to!==y||row.chosen!==0||!originalCandidate(row)||
     row.choices.length!==1||!c.exact||c.evidence!=="quote"||c.readingChoice||
     !(c.context_score>=82)||row.type!=="Highlight"||row.action||row.byRule||
     row.status!=="review"||row.patch||row.readerLocked||
     row.readerHold||row.folioWitness||row.sameQuadKey||row.transformedQuad||
     row.invalidTargets||row.paper?.blocked||row.paper?.role||row.replyTo||
     row.replies?.length||row.components||row.brokenEdit||row.manual||
     x.end-x.start<10||x.end-x.start>320||Math.abs(x.page-y.page)>12||
     row.body?.length>2000||rows[row.index]!==row||plateFor(row)||marginNote(row)||
     frontWarnings.has(row)||frontReviewFacts.has(row)||wordBalances.has(row)||
     a.signed||b.signed||a.failed.length||b.failed.length||b.outputUnavailable||
     b.inkStamps.has(y.page)||b.existing.some(u=>u.page===y.page)||
     !wrapSource(a,row,b)||!typeEligible(a,row,b,y)||!separatePlate(rows,row,y)||
     !reportIndex(a)||!reportIndex(b)||ownerAt(a,x)||ownerAt(b,y)||
     partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y)||!verifiedIssueLine(book,row)||
     prefixPreview(row)||excerptChange(row))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  return !!(p?.offsets&&q?.offsets&&equalView(p,q)&&!p.dynamic&&!q.dynamic&&
    !p.uncertain.length&&!q.uncertain.length&&!p.rotation&&!q.rotation&&
    p.unit===1&&q.unit===1&&row.quad.length<=96);
}
function riskyContact(row){
  const ok=t=>t==="typography"||t==="scope"||t==="surrounding"||t==="heading_change";
  return !ok(row.reason)||!row.risks?.length||!row.risks.every(ok);
}
function liveContact(book,row){
  const record=contactProofs.get(row);
  return !!(record&&book===record.book&&record.c===row.choices[0]&&
    spanKey(row.from)===record.x&&spanKey(chosen(row))===record.y&&
    row.body===record.body&&contactPending(book,row));
}
function oneCitation(text,needle){
  const at=text.indexOf(needle);
  return at>=0&&at===text.lastIndexOf(needle);
}
async function checkContacts(book,signal){
  if(book!==project||book.isDemo||book.readOnly||book.rows.length>1800)return;
  const {a,b,rows}=book;
  try{
    const pending=rows.filter(r=>contactPending(book,r));
    if(!pending.length||pending.length>80)return;
    const u=await samePhraseBook(a,pending,0,signal);if(!u)return;
    const v=await samePhraseBook(b,pending,1,signal);
    if(!v||u.ref.key!==v.ref.key||u.ref.version>=v.ref.version)return;
    const accepted=[];
    for(const r of pending){
      signal.throwIfAborted();
      if(project!==book)return;
      const x=r.from,y=chosen(r),c=r.choices[0];
      if(!u.at(x.page)||!v.at(y.page))continue;
      if(r.reason==="heading_change"&&(r.changedHeading[0]!==u.ref.text||r.changedHeading[1]!==v.ref.text))continue;
      const old=proofWindow(a,x),fresh=proofWindow(b,y);
      if(!old||!fresh||old[1]!==clipText(a,x)||fresh[1]!==clipText(b,y))continue;
      const certificate=checkContinuity(...old,...fresh);
      if(!certificate)continue;
      const p=a.pages[x.page],q=b.pages[y.page];
      if(certificate===3&&(r.reason==="surrounding"||!distinctWings(p,x,q,y,u,v,old,fresh)))continue;
      const key=p.text.slice(x.start,x.end).toLowerCase().replace(/[-‐\u00ad]/gu,"");
      if(key.length<10||!oneCitation(u.seen,key)||!oneCitation(v.seen,key))continue;
      const left=a.pages[x.page].text.slice(Math.max(0,x.start-42),x.start),right=p.text.slice(x.end,x.end+42);
      if(left.length<42||right.length<42||left!==q.text.slice(y.start-42,y.start)||right!==q.text.slice(y.end,y.end+42))continue;
      const g=await a.grid(x.page),h=await b.grid(y.page);
      if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
         !shapeHits(a,g,x,r.quad))continue;
      const quad=quadFrom(b,y,h);
      if(!safeQuad(quad)||!shapeHits(b,h,y,quad))continue;
      accepted.push([r,{book,c,x:spanKey(x),y:spanKey(y),body:r.body,certificate}]);
    }
    signal.throwIfAborted();
    if(project!==book)return;
    for(const [r,fact]of accepted)contactProofs.set(r,fact);
  }catch(error){signal.throwIfAborted()}
}
