// Resolve competing word matches by their verified printed paragraph.
// Word strings never grant permission on their own. Keep the existing
// spelling and layout proofs, edition vetoes and whole-file collision pass.
const termBooks=new WeakMap();
function wholeTerm(book,x){
  const p=book.pages[x.page],i=p.offsets[x.start],j=p.offsets[x.end];
  if(!(i>=0&&j>i&&j-i<=53))return;
  const text=clipText(book,x);
  const fence=ch=>!ch||/^[ \t\r\n.,;:?!()[\]"]$/u.test(ch);
  if(p.raw.slice(i,i+text.length)!==text||!fence(p.raw[i-1])||!fence(p.raw[i+text.length]))return;
  if(!/^[a-z]{2,32}(?:[-‐]\n[a-z]{2,30})?$/u.test(text))return;
  const name=text.replace(/[-‐]\n/u,"");
  if(name.length<6||name.length>32)return;
  return {text,name};
}
async function competingTerm(a,r,b,y){
  const x=r.from,c=r.choices[0];
  if(r.status!=="changed"||r.reason!=="slot"||!x||!y||x.page!==y.page||x.end-x.start<6||
     x.end-x.start>36||y.end-y.start<6||y.end-y.start>36||y.tail||y.parts||y.pin||y.patch||
     r.choices.length<2||c.exact||c.evidence!=="anchors"||!(c.context_score>=85)||
     r.choices.slice(1).some(t=>!(c.context_score-t.context_score>=24))||
     r.risks.some(k=>!["revision","weak","claimed","scope","tie"].includes(k))||
     !r.risks.includes("revision")||!wrapSource(a,r,b)||!validTarget(b,r,y)||
     b.inkStamps.has(y.page)||b.existing.some(m=>m.page===y.page)||
     r.sameQuadKey||r.transformedQuad||r.paper?.role||r.paper?.blocked)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets||q.dynamic||q.rotation||!equalView(p,q)||p.unit!==q.unit||
     p.uncertain.length||q.uncertain.length||!sharedOwner(a,x,b,y)||wrapAlert(a,r,b,y))return false;
  const one=wholeTerm(a,x),two=wholeTerm(b,y);
  if(!one||!two||one.name!==two.name||one.text===two.text)return false;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  return citation.compareWrap(wrapPage(a,x.page,termBooks),x.start,x.end,
    wrapPage(b,y.page,termBooks),y.start,y.end,g,h)===2;
}
