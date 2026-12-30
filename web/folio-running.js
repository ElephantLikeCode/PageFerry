// A page number printed in the upper margin can be the extractor's
// first line. Resolve only that particular alert, never a changed title.
const headSequences=new WeakMap(),headBooks=new WeakMap();
function headIndex(book){
  if(!headBooks.has(book))headBooks.set(book,citation.passageIndex(book.pages.map(p=>p.text)));
  return headBooks.get(book);
}
async function upperSequence(book,number){
  if(book.count<6||number<1||number>=book.count)return null;
  const start=Math.min(book.count-5,Math.max(1,number-2));
  let cache=headSequences.get(book);
  if(!cache){cache=new Map();headSequences.set(book,cache)}
  if(!cache.has(start))cache.set(start,(async()=>{
    const series=citation.runningHeads(start),first=book.pages[start];
    for(let i=start;i<start+5;i++){
      const p=book.pages[i];
      if(!p?.offsets||p.dynamic||p.rotation||p.lines.length<6||
         uncertainAt(p,{start:0,end:p.lines[2]})||
         !equalView(first,p)||![0,1].some(n=>pageLabel(p,n)===String(i+1)))return null;
      if(!citation.appendHead(series,i,printLayout(p),await book.grid(i),p.view,p.unit))return null;
    }
    return series;
  })());
  return cache.get(start);
}
async function confirmedNumberAboveText(a,row,b,y,pair){
  const x=row.from,c=row.choices[0];
  const scope=row.status==="review"&&row.reason==="scope"&&row.risks.length===1&&row.risks[0]==="scope";
  if(!x||!y||!pair||x.page===y.page||
     row.type!=="Highlight"||row.choices.length!==1||!c?.exact||
     c.evidence!=="quote"||!(c.context_score>=95)||row.replies?.length||
     (!scope&&(row.risks.length||row.status!=="same"))||!typeEligible(a,row,b,y)||
     a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||
     pair[0]!==String(x.page+1)||pair[1]!==String(y.page+1))return "";
  const p=a.pages[x.page],q=b.pages[y.page];
  // The full caption, number, marked passage and the complete two
  // flanks are checked. A distant formula on a neighbouring leaf
  // need not invalidate the printed number in its separate margin.
  const flank=Math.abs(x.page-y.page)>6||x.end-x.start<18?144:128;
  const clean=(page,t)=>t.start>=flank&&t.end+flank<=page.text.length&&
    !uncertainAt(page,{start:t.start-flank,end:t.end+flank});
  if(!clean(p,x)||!clean(q,y)||!equalView(p,q)||pageLabel(p,0)!==pair[0]||pageLabel(q,0)!==pair[1]||
     !sharedOwner(a,x,b,y,true)||headingConflict(a,x,b,y)||structuredChange(a,row,b,y))return "";
  const one=await upperSequence(a,x.page);
  if(!one)return "";
  const two=await upperSequence(b,y.page);
  if(!two||!citation.runningHeader(printSpan(p,x),printSpan(q,y),x.page,y.page,
    one,two,headIndex(a),headIndex(b)))return "";
  return a.core.reversible(await a.grid(x.page),x.start,x.end)&&
    b.core.reversible(await b.grid(y.page),y.start,y.end)?"folio_running":"";
}
