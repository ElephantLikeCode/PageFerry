// Whole heading lines are the only input to the review outline. Files,
// author names, note text and estimated confidence never enter this test.
const reportIndexes=new WeakMap();
function reportIndex(book){
  if(reportIndexes.has(book))return reportIndexes.get(book);
  let index=null;
  const pages=book.pages;
  if(pages.length<=4096&&pages.reduce((n,p)=>n+(p?.lines?.length??0),0)<=200000){
    const titles=pages.map(p=>{
      if(!p?.offsets||!p.raw||p.rotation||p.dynamic||!p.lines?.length)return [];
      return Array.from(p.lines,(lo,i)=>{
        const hi=p.lines[i+1]??p.text.length;
        if(hi-lo<2||hi-lo>92||p.offsets[hi]-p.offsets[lo]>190)return "";
        return normalizeSpaces(describe(p,lo,hi));
      });
    });
    index=citation.reviewOutline(titles);
  }
  reportIndexes.set(book,index);
  return index;
}
function reviewMove(a,x,b,y){
  if(!x||!y||x.pin||y.pin||x.parts||y.parts||x.patch||y.patch||
     !Number.isInteger(x.start)||!Number.isInteger(y.start))return;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!p||!q)return;
  const k=p.lines.findLastIndex(v=>v<=x.start);
  const l=q.lines.findLastIndex(v=>v<=y.start);
  if(k<0||l<0)return;
  const old=reportIndex(a),fresh=reportIndex(b);
  if(!old||!fresh)return;
  const change=citation.reviewChange(old,x.page,k,fresh,y.page,l);
  if(!change)return;
  return {
    change,
    before:JSON.parse(citation.reviewLabels(old,x.page,k)),
    after:JSON.parse(citation.reviewLabels(fresh,y.page,l))
  };
}
// An identical quote can move from a report into a letter responding to it.
// Preserve the proposal for inspection, but no longer allow batch export.
function guardReportedQuotes(a,b,rows){
  for(const row of rows){
    if(row.status!=="same"||!row.batch||row.chosen!==0||row.manual||row.action||
       (row.type!=="Highlight"&&!lineKind(row)))continue;
    const move=reviewMove(a,row.from,b,row.choices[0]?.to);
    if(!move)continue;
    row.batch=false;
    row.status="review";
    row.reason="review_context";
    row.risks=[...row.risks,row.reason];
  }
}
