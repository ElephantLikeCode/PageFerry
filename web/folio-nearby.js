// The reader can show an uncertain comparison without recording a
// placement. Only the active record, two short pages, one explicit
// candidate. A page-only spelling index is NEVER used for auto approval.
function showHeldPhrase(r){
  if(!r||r!==rowAt()||!phrasePending(r)||visibleMargins.has(r)||!project||
     r.frame||r.patch||r.strokes||r.replyTo||r.components||r.changedHeading||
     r.manual||r.invalidTargets||r.type!=="Highlight"||r.choices.length!==1||
     !originalCandidate(r)||r.readerLocked||r.readerHold||r.action||r.byRule)return;
  const c=r.choices[0],x=r.from,y=chosen(r);
  if(!x||!y||c.to!==y||!c.exact||c.evidence!=="quote"||c.frame||c.readingChoice||
     x.tail||x.parts||y.tail||y.parts||x.end-x.start<56||x.end-x.start>268)return;
  const a=project.a.pages[x.page],b=project.b.pages[y.page];
  if([a,b].some(p=>!p?.offsets||p.dynamic||p.rotation||p.uncertain?.length||
       !p.raw||p.raw.length>80000||p.raw.length<140))return;
  const raw=a.raw.slice(a.offsets[x.start],a.offsets[x.end]);
  if(!/[a-z][-‐]\s+[a-z]/u.test(raw))return;
  try{
    const local=p=>transcript.literalPage(transcript.literalBook([p.raw]),0,p.text,p.raw,p.offsets,p.lines);
    const left=local(a),right=local(b);
    if(!left||!right)return;
    capturePhrase(project,r,c,x,y,left,right,{version:null},{version:null});
  }catch{/* an unavailable preview must not affect the decision */}
}
