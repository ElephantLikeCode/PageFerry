// Keep the earlier search budget independent: additional evidence can
// only consume this comparison's own allowance.
const pressIndexes=new WeakMap();
function pressIndex(book){
  if(!pressIndexes.has(book))pressIndexes.set(book,citation.passageIndex(book.pages.map(p=>p.text)));
  return pressIndexes.get(book);
}
function pressEligible(a,row,b,y,header=false,allowRepeated=false){
  const x=row.from;
  if(!typeEligible(a,row,b,y)||x.page!==y.page||(!header&&a.count!==b.count)||(!allowRepeated&&row.choices.length!==1)||
     !row.choices[0].exact||row.replies?.length||row.risks.length||row.status!=="same"||
     a.inkStamps.has(x.page)||b.inkStamps.has(y.page))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!equalView(p,q)||!p.offsets||!q.offsets||p.uncertain.length||q.uncertain.length)return false;
  if(sharedOwner(a,x,b,y,header))return true;
  // A period added to the caption can turn the *next*, unchanged line
  // into a section candidate. Only a verified identical body may override
  // that clue. A disagreement between explicit owners remains a veto.
  return header&&!ownerAt(a,x)&&!ownerAt(b,y)&&
    (citation.identicalBody(printSpan(p,x),printSpan(q,y))||
     (x.page===0&&citation.stableOpening(printSpan(p,x),printSpan(q,y))));
}
// Some writers paint the centered page number before any paragraph.
// Require both ends of this edition and the physical page count.
const footprintCache=new WeakMap();
async function numberedEnds(book,header){
  if(footprintCache.has(book))return footprintCache.get(book);
  const first=citation.stampStart(header,book.count);
  if(!first)return 0;
  const work=(async()=>{
    const front=await printedBase(book,0,true);
    const back=await printedBase(book,book.count-1,true);
    if(front&&back)return front===first&&back===first?first:0;
    if((front&&front!==first)||(back&&back!==first))return 0;
    for(const start of [0,book.count-5]){
      const series=citation.pageSeries(start,true);
      for(let i=start;i<start+5;i++){
        const p=book.pages[i];
        if(!p||!p.offsets||p.rotation||p.dynamic||p.uncertain.length)return 0;
        if(!citation.appendAtFoot(series,i,first,printLayout(p),await book.grid(i),p.view,p.unit))return 0;
      }
      if(citation.firstLabel(series)!==first)return 0;
    }
    return first;
  })();
  footprintCache.set(book,work);
  return work;
}
async function reprintEvidence(a,row,b,y,pair){
  const single=row.choices.length===1;
  if(!pressEligible(a,row,b,y,true,!single))return "";
  const x=row.from,p=a.pages[x.page],q=b.pages[y.page];
  if(single){
    const l=await printedBase(a,x.page,true);
    const r=await printedBase(b,y.page,true);
    const clue=l&&r&&citation.reprintEvidence(printSpan(p,x),printSpan(q,y),
      pressIndex(a),pressIndex(b),x.page,a.count,b.count,l,r,pair[0],pair[1]);
    if(clue)return clue;
  }
  if(x.page!==0||Math.min(a.count,b.count)<10||pair[0]!==pageLabel(p,0)||pair[1]!==pageLabel(q,0)||
     !pair[0].startsWith("Proceedings of the ")||!pair[1].startsWith("Proceedings of the "))return "";
  const u=await numberedEnds(a,pair[0]);
  if(!u)return "";
  const v=await numberedEnds(b,pair[1]);
  if(!v)return "";
  const args=[printSpan(p,x),printSpan(q,y),pressIndex(a),pressIndex(b),
    a.count,b.count,u,u,v,v,await a.grid(0),await b.grid(0)];
  if(single&&citation.completeImprint(...args))return "full_imprint";
  return citation.boundLeaf(...args)?"full_imprint":"";
}
function printTypeFrame(a,row,b,y){
  if(!pressEligible(a,row,b,y)||row.changedHeading||row.folioWitness)return false;
  const x=row.from;
  return citation.typeFrame(printSpan(a.pages[x.page],x),printSpan(b.pages[y.page],y),
    pressIndex(a),pressIndex(b));
}

// A hyphen was printed twice. Unlike a discretionary break, both
// selections must contain it. No changes to the section or text gates.
const compoundIndexes=new WeakMap(),compoundBooks=new WeakMap();
function compoundIndex(book){
  if(!compoundIndexes.has(book))compoundIndexes.set(book,citation.passageIndex(book.pages.map(p=>p.text)));
  return compoundIndexes.get(book);
}
async function keptCompound(a,row,b,y){
  const x=row.from;
  if(row.type!=="Highlight"||row.status!=="same"||row.risks.length||row.changedHeading||
     row.folioWitness||row.replies?.length||row.paper?.role||row.paper?.blocked||
     !typeEligible(a,row,b,y)||!row.choices[0].exact||a.inkStamps.has(x.page)||
     b.inkStamps.has(y.page)||Math.abs(x.page-y.page)>1||
     row.choices.slice(1).some(c=>!(row.choices[0].context_score-c.context_score>=24)))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const hasBreak=z=>/[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(z);
  if(!p.offsets||!q.offsets||!similarPaper(p,q)||
     hasBreak(clipText(a,x))===hasBreak(clipText(b,y))||wrapAlert(a,row,b,y)||
     !wrapOwner(a,x,b,y))return false;
  for(const [map,s] of [[p,x],[q,y]]){
    if(s.start<40||s.end+40>map.text.length||
       uncertainAt(map,{start:s.start-40,end:s.end+40}))return false;
  }
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
  return citation.keepsHyphen(printSpan(p,x),printSpan(q,y),compoundIndex(a),compoundIndex(b),
    wrapBook(a,compoundBooks).spelling,wrapBook(b,compoundBooks).spelling,g,h);
}
