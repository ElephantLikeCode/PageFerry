// A footer can appear before the body in PDF extraction order. Check
// the page label before fetching the grid. MoonBit measures the literal
// counter and authenticates adjacent pages. Never change the page text.
const counterObservations=new WeakMap();
async function observedCounter(book,i){
  let records=counterObservations.get(book);
  if(!records){records=new Map();counterObservations.set(book,records)}
  if(records.has(i))return records.get(i);
  const p=book.pages[i],n=book.pages.length;
  if(!p||p.dynamic||p.rotation||!p.offsets||p.lines.length<6||p.lines.length>2400||
     p.uncertain.length||p.raw.length>80000||p.text.length>80000||n<4||records.size>=84)return;
  const title=(i+1)+" of "+n;
  if(!p.lines.some((_,k)=>(k<=4||k>=p.lines.length-4)&&pageLabel(p,k)===title))return;
  const item=citation.measureCounter(printLayout(p),i,n,await book.grid(i),p.view,p.unit);
  records.set(i,item);
  return item;
}
async function checkedCounter(book,i){
  const n=book.pages.length;
  if(n<4||i<0||i>=n)return;
  const s=Math.max(0,Math.min(i-1,n-3)),observations=[];
  for(let j=s;j<s+3;j++){
    const item=await observedCounter(book,j);
    if(!item)return;
    observations.push(item);
  }
  return citation.counterRun(i,...observations);
}
async function sameExceptLeaves(a,x,b,y){
  if(Math.abs(x.page-y.page)>3||!equalView(a.pages[x.page],b.pages[y.page])||
     ownerAt(a,x)||ownerAt(b,y))return false;
  const u=nearSection(a,x),v=nearSection(b,y);
  if(identicalArray(u,v)||
     !u.includes((x.page+1)+" of "+a.pages.length)&&!v.includes((y.page+1)+" of "+b.pages.length))return false;
  const first=await checkedCounter(a,x.page);
  if(!first)return false;
  const second=await checkedCounter(b,y.page);
  return !!second&&citation.onlyCounterChanged(first,u,second,v);
}
const numberPages=new WeakMap();
async function numberedMargins(a,row,b,y){
  const x=row.from,c=row.choices[0];
  if(!x||!y||Math.abs(x.page-y.page)>3||row.type!=="Highlight"||
     row.status!=="review"||row.risks.length!==1||row.risks[0]!==row.reason||
     !["scope","surrounding"].includes(row.reason)||row.choices.length!==1||
     !c.exact||c.evidence!=="quote"||!(c.context_score>=95)||row.replies?.length||
     row.folioWitness||row.changedHeading||row.transformedQuad||row.sameQuadKey||
     row.paper?.blocked||row.paper?.role||!wrapSource(a,row,b)||!typeEligible(a,row,b,y)||
     b.inkStamps.has(y.page)||b.existing.some(r=>r.page===y.page)||wrapAlert(a,row,b,y)||
     x.end-x.start<12||x.end-x.start>240||!await sameExceptLeaves(a,x,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(p.uncertain.length||q.uncertain.length||Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<140||
     normalizeSpaces(clipText(a,x))!==normalizeSpaces(clipText(b,y)))return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
     !citation.sameDisplayTitles(printLayout(p),x.start,printLayout(q),y.start,g,h))return false;
  return citation.unchangedInterval(wrapPage(a,x.page,numberPages),x.start,x.end,
    wrapPage(b,y.page,numberPages),y.start,y.end,g,h);
}

// Some readers classify a counter emitted on the very first line as a
// changed title. It may only be discounted if *both* full labels have
// the measured footer position, and all other title lines are the same.
function counterAlert(a,row,b,y){
  const x=row.from;
  if(row.reason!=="heading_change"||row.status!=="review"||
     !Array.isArray(row.changedHeading)||row.changedHeading.length!==2||
     !(row.choices[0].context_score>=95)||
     row.choices.slice(1).some(v=>!(v.context_score<=60))||
     editionHazard(a,row,b,y)||structuredChange(a,row,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const before=(x.page+1)+" of "+a.pages.length,after=(y.page+1)+" of "+b.pages.length;
  if(before===after||row.changedHeading[0]!==before||row.changedHeading[1]!==after||
     !nearSection(a,x).includes(before)||!nearSection(b,y).includes(after))return false;
  let n=0;
  for(let i=0;i<3;i++){
    if(!(p.lines[i+1]<=x.start&&q.lines[i+1]<=y.start))return false;
    const l=pageLabel(p,i),r=pageLabel(q,i);
    if(l===before&&r===after)n++;
    else if(l!==r)return false;
  }
  return n===1;
}
const footCompounds=new WeakMap(),literalPages=new WeakMap();
async function countCompound(a,row,b,y){
  const x=row.from,top=row.choices[0];
  if(!x||!y||Math.abs(x.page-y.page)>3||row.type!=="Highlight"||!top?.exact||
     row.folioWitness||row.transformedQuad||row.sameQuadKey||row.paper?.role||row.paper?.blocked||
     row.replies?.length||a.failed.length||b.failed.length||a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||
     b.existing.some(r=>r.page===y.page)||!(top.context_score>=85)||
     row.choices.slice(1).some(c=>!(top.context_score-c.context_score>=24))||
     !(row.status==="same"&&!row.risks.length||
       row.status==="review"&&row.risks.length===1&&row.risks[0]===row.reason&&["scope","surrounding","heading_change"].includes(row.reason))||
     !wrapSource(a,row,b)||!typeEligible(a,row,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets||!equalView(p,q)||p.uncertain.length||q.uncertain.length)return false;
  const side=[clipText(a,x),clipText(b,y)];
  if(!side.every(s=>/^[a-z]{2,24}[-‐]\n?[a-z]{2,24}$/u.test(s))||
     side[0]===side[1]||side[0].replace("\n","")!==side[1].replace("\n",""))return false;
  if(row.changedHeading||row.reason==="heading_change"){
    if(!counterAlert(a,row,b,y)||!await sameExceptLeaves(a,x,b,y))return false;
  }else if(wrapAlert(a,row,b,y)||!wrapOwner(a,x,b,y)&&!await sameExceptLeaves(a,x,b,y))return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
     !citation.sameDisplayTitles(printLayout(p),x.start,printLayout(q),y.start,g,h))return false;
  if(citation.wholeCompound(wrapPage(a,x.page,footCompounds),x.start,x.end,
    wrapPage(b,y.page,footCompounds),y.start,y.end,g,h))return true;
  // Without another printed occurrence, require an already undisputed
  // alignment as well as two independent context witnesses.
  if(row.status!=="same"||row.risks.length||row.changedHeading||!(top.context_score>=95))return false;
  return citation.literalCompound(wrapPage(a,x.page,literalPages),x.start,x.end,
    wrapPage(b,y.page,literalPages),y.start,y.end,g,h);
}
