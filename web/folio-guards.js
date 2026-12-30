// Look at both ends of a sheet. An otherwise aligned passage can sit
// below a different first line. Do not let a second change hide it.
function editionHazard(a,row,b,to){
  if(!row.from||row.from.pin||row.from.parts||to.parts||to.tail||row.from.tail||
     !row.anchored||row.issue||row.strokes||to.patch)return null;
  const x=row.from,p=a.pages[x.page],q=b.pages[to.page];
  if(!p.lines[1]||!q.lines[1]||Math.max(p.lines[1],q.lines[1])>130||
     p.lines[1]>x.start||q.lines[1]>to.start)return null;
  const l=pageLabel(p,0),r=pageLabel(q,0);
  if(l!==r&&/^\d{1,5}$/.test(l)&&/^\d{1,5}$/.test(r)){
    const broken=(book,i,label)=>{
      const prev=book.pages[i-1],next=book.pages[i+1];
      return prev?.lines?.length&&next?.lines?.length&&
        citation.interruptedNumber(i,pageLabel(prev,0),label,pageLabel(next,0));
    };
    if(broken(a,x.page,l)||broken(b,to.page,r))return [l,r];
  }
  return citation.headingAlert(l,r,x.page,to.page,a.count,b.count)?[l,r]:null;
}

// Extract text from identical normalized spans. A running range also
// needs a separate physical sequence at the bottom of each version.
async function stableTypesetting(a,row,b,y,heading){
  const x=row.from;
  if(!heading||x.page!==y.page||!typeEligible(a,row,b,y)||row.replies.length||
     !row.choices[0]?.exact||row.risks.length||row.status!=="same")return "";
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!equalView(p,q)||p.uncertain.length||q.uncertain.length||p.text.length<720||
     Math.max(p.text.length,q.text.length)>12000||a.inkStamps.has(x.page)||b.inkStamps.has(y.page))return "";
  const [l,r]=heading;
  const line=[0,1,2].find(i=>p.lines[i+1]<=x.start&&q.lines[i+1]<=y.start&&
    l===pageLabel(p,i)&&r===pageLabel(q,i));
  if(line===undefined||Math.min(p.text.length-x.end,q.text.length-y.end)<80)return "";
  const api=await typeChecks();
  const plan=citation.printPlan(l,r,x.page,line,a.count,b.count,x.start,y.start,
    p.lines[line+1],q.lines[line+1],hasTypeForm(l+r)&&api.typeLigatures(l,r));
  if(!plan.length)return "";
  if(!normalType(api,normalizeSpaces(clipText(a,x)),normalizeSpaces(clipText(b,y))))return "";
  const footer=pg=>pg.lines[pg.lines.length-1];
  const compare=(begin,end,next,stop)=>{
    if(end-x.end<64||stop-y.end<64||end-begin!==stop-next)return false;
    if(p.text.slice(begin,end)!==q.text.slice(next,stop))return false;
    const one=normalizeSpaces(describe(p,begin,end)),two=normalizeSpaces(describe(q,next,stop));
    return normalType(api,one,two);
  };
  if(plan.length===2){
    if(row.choices.length>1&&!citation.uniqueFrame(printSpan(p,x),printSpan(q,y),
       pressIndex(a),pressIndex(b)))return "";
    if(!compare(p.lines[1],footer(p),q.lines[1],footer(q))||
       plan[0]!==await printedBase(a,0,true)||plan[1]!==await printedBase(b,0,true))return "";
    return "folio_imprint";
  }
  if(compare(0,p.text.length,0,q.text.length))return "folio_print";
  for(const [book,pg,withNumber] of [[a,p,true],[b,q,false]]){
    const cut=footer(pg);
    if(!compare(0,withNumber?cut:p.text.length,0,withNumber?q.text.length:cut))continue;
    if(await printedBase(book,x.page,true))return "folio_print";
  }
  return "";
}

// A ligature can be split into two code points with one shared box.
// Preserve an existing boundary rather than re-quantising it. Only
// applicable to a single old highlight on an identical local glyph grid.
async function keepLigatureEdges(a,b,rows,signal){
  for(const row of rows){
    const x=row.from,y=chosen(row);
    if(row.sameQuadKey||row.transformedQuad||!x||!y||row.type!=="Highlight"||row.manual||
       row.status!=="same"||!row.preselect||row.chosen!==0||!row.choices[0].exact||
       row.replies?.length||row.quad?.length!==8||x.end-x.start<2||!typeEligible(a,row,b,y)||
       !checkQuads(b,y,row.quad))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const w=12;
    if(!equalView(p,q)||Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<w||
       !citation.ligatureEnding(p.text,x.start,x.end))continue;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(!citation.sharedBoundary(g,x.start,x.end,h,y.start,y.end,
       describe(p,x.start-w,x.end+w),describe(q,y.start-w,y.end+w)))continue;
    if(!citation.closeQuad(row.quad,quadFrom(b,y,h)))continue;
    const exact=(book,grid,span)=>{
      const restored=JSON.parse(book.core.selectGlyphs(grid,new Float64Array(row.quad)));
      return restored.start===span.start&&restored.end===span.end;
    };
    if(exact(a,g,x)&&exact(b,h,y))row.sameQuadKey=spanKey(y);
  }
}
