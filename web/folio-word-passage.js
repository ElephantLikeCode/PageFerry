// A paragraph rewrapped in another column can turn the first half of
// a sentence into a false heading. Keep structural titles as vetoes.
// Ask MoonBit to prove the entire disputed passage, including what
// comes immediately before each unmatched line.
function wordSheetPair(p,q){
  if(similarPaper(p,q))return true;
  // Only reconstructed text, not coordinates, is carried across a
  // change from portrait Letter to A4. Both grids are checked below.
  const kind=t=>{
    if(t.unit!==1||t.view[0]!==0||t.view[1]!==0)return "";
    const [, ,w,h]=t.view;
    if(Math.abs(w-612)<1&&Math.abs(h-792)<1)return "letter";
    if(Math.abs(w-595.28)<1&&Math.abs(h-841.89)<1)return "a4";
    return "";
  };
  const before=kind(p),after=kind(q);
  return !!before&&!!after&&before!==after;
}
const passageBooks=new WeakMap();
function possibleProse(s){
  // PageFerry's broad title detector also returns sentences and numbered
  // measurements. Only exempt lines that visibly continue into the next.
  if(/^(?:(?:\d{1,2}(?:\.\d+){0,4}|[A-Z])\.? [A-Z]|(?:figure|table|section|chapter|appendix|part|reviewer|response|supplement)\b)/u.test(s))return false;
  return s.length>=20&&(
    /[-‐–]$/u.test(s)||/^(?:[a-z]|\d{3,} |\d{1,2} [a-z])/u.test(s)||
    /[,.;)]\s+\S/u.test(s)||/\b(?:is|are|was|were|will|should|could|have|has|we)\b/u.test(s)||
    s.split(" ").length>=11);
}
function proseStart(book,span,headings,other){
  headings=headings.filter(t=>!possibleProse(t));
  other=other.filter(t=>!possibleProse(t));
  const own=headings.filter(s=>other.includes(s));
  if(!identicalArray(own,other.filter(s=>headings.includes(s))))return null;
  const missing=headings.filter(s=>!other.includes(s));
  if(!missing.length)return -1;
  if(missing.some(t=>t.length<16||/^[A-Z ]+$/u.test(t)||
    /[:：]$|^(?:[0-9]+(?:\.[0-9]+){0,4}\.? |[A-Z]\. |(?:chapter|figure|table|section|appendix|part|reviewer|reply) )/iu.test(t)))return null;
  const p=book.pages[span.page],k=p.lines.findLastIndex(i=>i<=span.start);
  let first=null,count=0;
  for(let line=k-1;line>=0&&line>=k-24;line--){
    if(missing.includes(pageLabel(p,line))){
      first=p.lines[line];count++;
    }
  }
  return count===missing.length?first:null;
}
async function passageWord(a,r,b,y){
  const x=r.from,c=r.choices[0];
  if(!x||!y||!c||r.status!=="changed"||r.reason!=="slot"||c.exact||c.evidence!=="anchors"||
     y.pin||y.tail||y.parts||y.patch||!wordEligible(a,b,r)||!onePrintedWord(b,y)||
     !(c.context_score>=88&&c.text_score>=87)||r.choices.length>6||
     !r.risks.includes("revision")||r.risks.some(k=>!["revision","claimed","weak","tie"].includes(k))||
     r.choices.slice(1).some(t=>!(c.context_score-t.context_score>=24))||
     b.inkStamps.has(y.page)||b.existing.some(v=>v.page===y.page)||
     !validTarget(b,r,y)||Math.abs(x.page-y.page)>3||reviewMove(a,x,b,y)||wrapAlert(a,r,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!q?.offsets||q.dynamic||q.rotation||!wordSheetPair(p,q)||p.uncertain.length||q.uncertain.length)return false;
  const u=ownerAt(a,x),v=ownerAt(b,y);
  if((u||v)&&(!u||!v||u.title!==v.title||u.chapter!==v.chapter||u.key!==v.key))return false;
  const left=nearSection(a,x),right=nearSection(b,y);
  const lead=proseStart(a,x,left,right),tail=proseStart(b,y,right,left);
  if(lead===null||tail===null)return false;
  const old=wrapPage(a,x.page,passageBooks),next=wrapPage(b,y.page,passageBooks);
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
     !citation.wordPassage(old,x.start,x.end,next,y.start,y.end,lead,tail,g,h))return false;
  const [dest,i,j]=citation.reviewLocation(old,x.start,x.end,wrapBook(b,passageBooks).spelling);
  const [src,k,l]=citation.reviewLocation(next,y.start,y.end,wrapBook(a,passageBooks).spelling);
  if(dest!==y.page||src!==x.page)return false;
  const [lo,hi]=citation.reviewInterval(next,i,j);
  const [one,two]=citation.reviewInterval(old,k,l);
  if(lo!==y.start||hi!==y.end||one!==x.start||two!==x.end)return false;
  r.wholePassage=true;
  return true;
}
