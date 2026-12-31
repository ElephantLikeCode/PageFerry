// Require a unique plate heading and the complete leading portion of
// the caption, including any panel labels. An image or an ink annotation
// cannot be moved on this evidence, even if two figures share a title.
const captionIndexes=new WeakMap();
async function supportedFigure(a,row,b,y,form){
  const x=row.from,c=row.choices[0];
  if(!x||!y||!c||row.type!=="Highlight"||y.pin||y.parts||y.tail||y.patch||
     !(c.context_score>=95)||Math.abs(x.page-y.page)>8||row.replies?.length||
     row.folioWitness||row.changedHeading||row.transformedQuad||row.sameQuadKey||
     row.paper?.blocked||row.paper?.role||!wrapSource(a,row,b)||!validTarget(b,row,y)||
     b.inkStamps.has(y.page)||b.existing.some(t=>t.page===y.page)||
     wrapAlert(a,row,b,y)||ownerAt(a,x)||ownerAt(b,y)||reviewMove(a,x,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p.offsets||!q.offsets||p.uncertain.length||q.uncertain.length||
     !equalView(p,q)||q.dynamic||q.rotation)return false;
  const before=clipText(a,x),after=clipText(b,y);
  let verify;
  if(form==="break"){
    if(row.status!=="changed"||row.reason!=="slot"||row.risks.length!==1||
       row.risks[0]!=="revision"||c.evidence!=="anchors"||c.exact||row.choices.length!==1)return false;
    const complete=s=>/^[a-z]{6,32}$/.test(s);
    const divided=s=>/^[a-z]{2,24}[-‐]\n[a-z]{2,24}$/.test(s);
    if(!(divided(before)&&complete(after)||complete(before)&&divided(after)))return false;
    verify=citation.figureBreak;
  }else{
    if(!c.exact||c.evidence!=="quote"||row.choices.slice(1).some(v=>!(c.context_score-v.context_score>=24))||
       !typeEligible(a,row,b,y))return false;
    const local=row.status==="review"&&row.risks.length===1&&row.risks[0]===row.reason&&
       ["scope","surrounding"].includes(row.reason);
    if(form==="compound"){
      if(!(local||row.status==="same"&&row.reason==="aligned"&&!row.risks.length)||
         ![before,after].every(t=>/^[a-zA-Z]{2,24}[-‐]\n?[a-zA-Z]{2,24}$/u.test(t))||
         before===after||before.replace("\n","")!==after.replace("\n",""))return false;
      verify=citation.figureCompound;
    }else if(form==="passage"){
      if(!local||x.end-x.start<12||x.end-x.start>240||row.quad.length>64||
         normalizeSpaces(before)!==normalizeSpaces(after))return false;
      verify=citation.figurePassage;
    }else return false;
  }
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  const number=verify(wrapPage(a,x.page,captionIndexes),x.start,x.end,
      wrapPage(b,y.page,captionIndexes),y.start,y.end,g,h);
  if(number<=0)return false;
  row.printedFigure=number;
  return true;
}
