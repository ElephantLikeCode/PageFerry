// Structural checks stay separate from the location search. In particular,
// a valid date or a regular page number cannot create a new candidate.
const articlePassages=new WeakMap();
function articleIndex(book){
  if(!articlePassages.has(book)){
    articlePassages.set(book,citation.passageIndex(book.pages.map(p=>p.text)));
  }
  return articlePassages.get(book);
}
async function stampedArticle(a,r,b,y,pair){
  const x=r.from,c=r.choices[0];
  if(!pair||pair.length!==2||!x||!y||r.type!=="Highlight"||r.status!=="same"||
     r.risks.length||r.choices.length!==1||!c?.exact||c.evidence!=="quote"||
     !(c.context_score>=95)||x.end-x.start<18||x.end-x.start>300||!wrapSource(a,r,b)||
     !typeEligible(a,r,b,y)||r.folioWitness||r.sameQuadKey||r.transformedQuad||
     r.paper?.role||r.paper?.blocked||b.inkStamps.has(y.page)||b.existing.some(v=>v.page===y.page))return "";
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets||!equalView(p,q)||p.uncertain.length||q.uncertain.length||
     p.lines.length<6||q.lines.length<6||pair[0]!==pageLabel(p,0)||pair[1]!==pageLabel(q,0)||
     !sharedOwner(a,x,b,y,true)||structuredChange(a,r,b,y)||reviewMove(a,x,b,y))return "";
  const front=x.page===0&&y.page===0&&pair.every(s=>s.startsWith("Draft version "));
  const leaf=x.page!==y.page&&x.page>0&&y.page>0&&Math.abs(x.page-y.page)<=6&&
    pair[0]===String(x.page+1)&&pair[1]===String(y.page+1)&&!headingConflict(a,x,b,y);
  if(!front&&!leaf)return "";
  const before=await publicationId(a);
  if(!before)return "";
  const after=await publicationId(b);
  if(after!==before)return "";
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
     !shapeHits(a,g,x,r.quad))return "";
  const s=printSpan(p,x),t=printSpan(q,y);
  if(front){
    if(!citation.draftFront(s,t,before,after,articleIndex(a),articleIndex(b)))return "";
    r.manuscript="date";
    return "folio_dateline";
  }
  const u=await upperSequence(a,x.page);
  if(!u)return "";
  const v=await upperSequence(b,y.page);
  if(!v||!citation.sameDisplayTitles(printLayout(p),x.start,printLayout(q),y.start,g,h)||
     !citation.numberedBody(s,t,x.page,y.page,before,after,u,v,articleIndex(a),articleIndex(b)))return "";
  r.manuscript="leaves";
  return "folio_running";
}

// A complete printed token, in two directions. The footer exception
// requires two verified three-page sequences. Never drop a heading that
// merely looks like a counter.
const dashBooks=new WeakMap(),marginBooks=new WeakMap();
async function stablePair(a,r,b,y,hasDash){
  const x=r.from,c=r.choices[0];
  if(!x||!y||!c||r.type!=="Highlight"||r.choices.length>6||!(c.context_score>=92)||
     r.choices.slice(1).some(t=>!(c.context_score-t.context_score>=24))||
     y.pin||y.parts||y.tail||y.patch||!wordEligible(a,b,r)||!onePrintedWord(b,y)||
     Math.abs(x.page-y.page)>3||!validTarget(b,r,y)||b.inkStamps.has(y.page)||
     b.existing.some(v=>v.page===y.page)||reviewMove(a,x,b,y)||wrapAlert(a,r,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!q?.offsets||q.dynamic||q.rotation||!equalView(p,q)||p.uncertain.length||q.uncertain.length||
     ownerAt(a,x)||ownerAt(b,y))return false;
  if(hasDash){
    if(!c.exact||c.evidence!=="quote"||r.reason!=="aligned"||r.status!=="same"||r.risks.length||
       !typeEligible(a,r,b,y))return false;
    const l=clipText(a,x),s=clipText(b,y);
    if(l===s||l.replace("\n","")!==s.replace("\n","")||!l.match(/[-‐]/u))return false;
  }else if(c.exact||c.evidence!=="anchors"||!(c.text_score>=87)||r.status!=="changed"||r.reason!=="slot"||
      !r.risks.includes("revision")||r.risks.some(s=>!["revision","claimed","weak","tie"].includes(s)))return false;
  const left=nearSection(a,x),right=nearSection(b,y);
  const equal=identicalArray(left,right);
  if(!hasDash&&equal)return false;
  let lead=-1,tail=-1;
  if(!equal&&!await sameExceptLeaves(a,x,b,y)){
    if(!hasDash)return false;
    lead=proseStart(a,x,left,right);tail=proseStart(b,y,right,left);
    if(lead===null||tail===null)return false;
  }
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
     !shapeHits(a,g,x,r.quad))return false;
  const books=hasDash?dashBooks:marginBooks;
  const u=wrapPage(a,x.page,books),v=wrapPage(b,y.page,books);
  if(hasDash){
    if(!citation.printedPair(u,x.start,x.end,v,y.start,y.end,lead,tail,g,h))return false;
    r.printedPair=true;return true;
  }
  if(!citation.sameDisplayTitles(printLayout(p),x.start,printLayout(q),y.start,g,h)||
     !citation.wordPassage(u,x.start,x.end,v,y.start,y.end,-1,-1,g,h))return false;
  const recover=(src,s,dst,t,book)=>{
    const [page,i,j]=citation.reviewLocation(src,s.start,s.end,wrapBook(book,books).spelling);
    if(page!==t.page)return false;
    const [lo,hi]=citation.reviewInterval(dst,i,j);
    return lo===t.start&&hi===t.end;
  };
  if(!recover(u,x,v,y,b)||!recover(v,y,u,x,a))return false;
  r.wholePassage=true;return true;
}

// This changes only the outline used after a reader's explicit choice.
// A word can lose a visible hyphen when the text layer is horizontally
// displaced. Require the same pixels under both original rectangles.
async function keepTwoLines(a,b,rows,signal){
  let renders=6,units=480000;
  for(const r of rows){
    const x=r.from,c=r.choices[0],y=c?.to;
    if(r.type!=="Highlight"||r.status!=="review"||r.batch||r.choices.length!==1||
       r.sameQuadKey||r.transformedQuad||r.manual||r.action||r.byRule||r.quad?.length!==16||
       !x||!y||!c.exact||c.evidence!=="quote"||!(c.context_score>=90)||r.replies?.length||
       !typeEligible(a,r,b,y)||!wrapSource(a,r,b)||b.inkStamps.has(y.page)||
       b.existing.some(n=>n.page===y.page)||reviewMove(a,x,b,y))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const n=x.end-x.start;
    if(n<6||n>48||p.unit!==1||q.unit!==1||!equalView(p,q)||
       !p.offsets||!q.offsets||p.uncertain.length||q.uncertain.length||
       Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<24||
       p.text.slice(x.start-24,x.end+24)!==q.text.slice(y.start-24,y.end+24)||
       !/^[a-z]{2,24}[-‐]\n[a-z]{2,24}$/u.test(clipText(a,x))||
       clipText(a,x)!==clipText(b,y))continue;
    const cost=p.text.length+q.text.length;
    if(cost>units||cost>120000)continue;
    units-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    const saved=new Float64Array(r.quad),drawn=new Float64Array(quadFrom(b,y,h));
    if(drawn.length!==16||!(saved[2]-drawn[2]>=1)||
       !citation.constantSet(g,h,x.start-8,y.start-8,n+16,p.unit,true)||
       !a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
       !checkQuads(b,y,saved)||!inBounds(q,saved)||
       !shapeHits(a,g,x,saved)||!shapeHits(b,h,y,saved))continue;
    if(renders--<=0)return;
    let ok=true;
    try{
      for(const j of [0,8]){
        const quad=saved.slice(j,j+8);
        const u=await fixedCell(a,x,quad,signal),v=await fixedCell(b,y,quad,signal);
        if(!u||!v||u.width!==v.width||u.height!==v.height||
           !u.rgba.every((c,i)=>v.rgba[i]===c)||
           (j===0?!citation.preservedTail(saved,drawn,u.mask,v.mask,u.width,u.height):
             u.mask.reduce((sum,c)=>c+sum,0)<40)){
          ok=false;break;
        }
      }
    }catch{signal?.throwIfAborted();ok=false}
    if(ok){
      r.sameQuadKey=spanKey(y);
      r.twoLines=true;
    }
  }
}
