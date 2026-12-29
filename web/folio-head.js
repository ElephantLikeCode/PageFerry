// The portable checker owns the line order, body alignment and section
// swap. Only Unicode script recognition and document-level stamps remain
// in the host. Keep a raw mismatch visible when a projection is invalid.
function headingConflict(a,x,b,y){
  if(!x||!y||x.pin||y.pin||x.parts||y.parts||y.tail||x.tail)return null;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets)return null;
  const one=printSpan(p,x),two=printSpan(q,y);
  for(let i=0;i<3;i++){
    if(p.lines[i+1]==null||q.lines[i+1]==null||p.lines[i+1]>x.start||q.lines[i+1]>y.start)return null;
    const l=pageLabel(p,i),r=pageLabel(q,i);
    const action=citation.headingStep(one,two,i,/\p{Letter}/u.test(l+r),l!==r&&renumberCandidate(l,r),false);
    if(action===0)return null;
    if(action===2)continue;
    if(action===1)return [l,r];
    if(!i){
      const old=editionHeader(a,p,l);
      if(old&&old===editionHeader(b,q,r))continue;
      const stamp=marginEdition(p,l);
      if(stamp&&stamp===marginEdition(q,r))continue;
    }else{
      const kind=versionLine(a,p,l);
      if(kind&&kind===versionLine(b,q,r))continue;
    }
    return citation.headingStep(one,two,i,false,false,true)===1?[l,r]:null;
  }
  return null;
}
function structuredChange(a,row,b,y){
  const x=row.from;
  if(!x||x.pin||x.parts||x.tail||y.pin||y.parts||y.tail||!row.anchored||row.issue||row.strokes||y.patch)return null;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets)return null;
  const line=citation.secondaryHeading(printSpan(p,x),printSpan(q,y),!x.page&&!y.page);
  return line<0?null:[pageLabel(p,line),pageLabel(q,line)];
}
