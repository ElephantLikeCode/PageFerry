// The leading candidate has already passed the ordinary gates. If
// another literal copy on a different page preserves substantially
// more of the two flanks, the original decision needs a human reader.
// Do not change the order: a full quotation need not be the original.
function separateQuotations(a,b,rows){
  const plain=t=>t&&!t.pin&&!t.tail&&!t.patch&&!t.parts;
  for(const row of rows){
    if(!row.batch||!row.preselect||row.status!=="same"||row.chosen!==0||
       row.type!=="Highlight"||row.manual||row.issue||row.choices.length<2||
       row.strokes||row.patch||!plain(row.from))continue;
    const x=row.from,c=row.choices[0],y=c.to;
    if(!c.exact||!plain(y)||x.end-x.start<16||x.end-x.start>440)continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p.offsets||!q.offsets)continue;
    const find=row.choices.slice(1).find(other=>{
      const t=other.to;
      if(!other.exact||!plain(t)||t.page===y.page||!b.pages[t.page]?.offsets)return false;
      return citation.competingCopy(printSpan(p,x),printSpan(q,y),printSpan(b.pages[t.page],t));
    });
    if(find){
      row.batch=false;
      row.status="review";
      row.reason="parallel_quote";
      row.risks=[...row.risks,row.reason];
      row.quotedSpans=[spanKey(y),spanKey(find.to)];
    }
  }
}
