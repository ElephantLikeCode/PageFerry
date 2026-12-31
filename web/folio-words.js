// A weak literal match can refer to a different paragraph. Check the
// complete word and two independent margins before offering an alternative.
const lostWords=new WeakMap(),wordBooks=new WeakMap();
function onePrintedWord(book,x){
  const s=clipText(book,x);
  return /^[A-Za-z]{6,40}$/.test(s)||/^[A-Za-z]{2,24}[-‐]\n?[A-Za-z]{2,24}$/u.test(s);
}
function wordEligible(a,b,r){
  const x=r.from;
  return !r.action&&!r.manual&&!r.batch&&!r.byRule&&!r.invalidTargets&&
    !r.folioWitness&&!r.sameQuadKey&&!r.transformedQuad&&!r.changedHeading&&
    !r.paper?.blocked&&!r.paper?.role&&r.chosen<=0&&x&&x.end-x.start>=6&&
    x.end-x.start<=49&&r.quad?.length<=16&&wrapSource(a,r,b)&&onePrintedWord(a,x);
}
async function offerWord(a,b,rows,signal){
  let free=144;
  for(const r of rows){
    const top=r.choices[0],x=r.from;
    if(!top||r.choices.length>6||top.to.pin||top.to.tail||top.to.parts||
       !["review","changed"].includes(r.status)||
       !["claimed","scope","weak","reused","tie","similar"].includes(r.reason)||
       !r.risks.length||r.risks.some(t=>!["claimed","scope","tie","weak","revision","typography","collision"].includes(t))||
       !wordEligible(a,b,r)||free--<=0)continue;
    signal?.throwIfAborted();
    const aSide=wrapPage(a,x.page,lostWords);
    const page=citation.wordPage(aSide,x.start,x.end,wrapBook(b,lostWords).spelling);
    if(page<0||page>=b.count||b.inkStamps.has(page))continue;
    const q=b.pages[page];
    if(!q?.offsets||q.dynamic||q.rotation||!similarPaper(a.pages[x.page],q))continue;
    const bSide=wrapPage(b,page,lostWords);
    const [start,end]=citation.wordSpan(aSide,x.start,x.end,bSide);
    const y={page,start,end};
    if(!Number.isInteger(start)||!Number.isInteger(end)||start>=end||
       !validTarget(b,r,y)||uncertainAt(q,y)||spanKey(y)===spanKey(top.to)||
       !onePrintedWord(b,y)||reviewMove(a,x,b,y))continue;
    // A clipped proposal can keep the suffix without its prefix.
    // For other cases preserve an already strong first proposal.
    const suffix=top.to.page===page&&top.to.start>start&&top.to.end===end&&
      clipText(a,x)===clipText(b,y).replace("\n","");
    if(!suffix){
      if(!(top.context_score<=52)||top.to.page===page&&top.to.start<end&&start<top.to.end)continue;
      const [i,j]=citation.wordSpan(bSide,start,end,aSide);
      if(i!==x.start||j!==x.end)continue;
    }
    if(!a.core.reversible(await a.grid(x.page),x.start,x.end)||
       !b.core.reversible(await b.grid(page),start,end))continue;
    const remaining=r.choices.filter(c=>spanKey(c.to)!==spanKey(y));
    const seen=rows.some(s=>s!==r&&s.choices[0]?.to&&spanKey(s.choices[0].to)===spanKey(y));
    if(seen)continue;
    r.choices=[{to:y,exact:false,evidence:"wrap_location"},...remaining];
    r.chosen=0;r.batch=false;r.status="review";
    r.changedHeading=wrapAlert(a,r,b,y);
    r.reason=r.changedHeading?"heading_change":"surrounding";
    r.risks=[...new Set([r.reason,...r.risks,"weak"])];
  }
}
async function pairedToken(a,r,b,y){
  const c=r.choices[0],x=r.from;
  if(r.status!=="changed"||r.reason!=="slot"||!c||c.exact||c.evidence!=="anchors"||
     !(c.context_score>=90&&c.text_score>=84)||!x||!y||y.pin||y.patch||y.tail||y.parts||
     !r.risks.includes("revision")||r.risks.some(t=>!["claimed","tie","weak","revision"].includes(t))||
     r.choices.length>6||r.choices.slice(1).some(d=>!(c.context_score-d.context_score>=28))||
     Math.abs(x.page-y.page)>2||!wordEligible(a,b,r)||!validTarget(b,r,y)||
     !onePrintedWord(b,y)||b.inkStamps.has(y.page)||b.existing.some(v=>v.page===y.page)||
     !wrapOwner(a,x,b,y)||reviewMove(a,x,b,y)||wrapAlert(a,r,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!q.offsets||q.rotation||q.dynamic||p.uncertain.length||q.uncertain.length||!similarPaper(p,q))return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  const old=wrapPage(a,x.page,wordBooks),fresh=wrapPage(b,y.page,wordBooks);
  if(citation.pairedWord(old,x.start,x.end,fresh,y.start,y.end,g,h))return true;
  if(r.choices.length<2||!c||c.context_score<95||!wrapOwner(a,x,b,y))return false;
  // The ordinary witness may already be complete when a second
  // occurrence competes. Verify that both flanks select each other.
  if(citation.compareWrap(old,x.start,x.end,fresh,y.start,y.end,g,h)!==2)return false;
  const [i,j]=citation.wordSpan(old,x.start,x.end,fresh);
  const [k,l]=citation.wordSpan(fresh,y.start,y.end,old);
  return i===y.start&&j===y.end&&k===x.start&&l===x.end;
}
