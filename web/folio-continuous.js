// Only inspect pending decisions here. Keep the long or cross-page option
// in the list. A proposal may provide a better place to read a changed
// paragraph, without making that paragraph safe to transfer.
const editionReadings=new WeakMap();
async function recheckLongPassages(a,b,rows,signal){
  let remaining=160;
  for(const r of rows){
    const x=r.from,top=r.choices[0],old=top?.to;
    if(!old||r.action||r.manual||r.batch||r.chosen>0||r.changedHeading||
       r.choices.length>6||!wrapSource(a,r,b)||x.end-x.start<24)continue;
    const split=r.status==="review"&&r.reason==="split"&&r.risks.includes("split")&&
      old.tail&&r.choices.length>1;
    const extend=r.status==="changed"&&["slot","interval","sentence"].includes(r.reason)&&
      r.choices.length===1&&!old.tail&&!old.parts&&!old.pin&&!top.exact&&
      x.end-x.start>=48&&Math.abs(old.end-old.start-(x.end-x.start))>=2;
    if(!split&&!extend)continue;
    if(remaining--<=0)return;
    signal?.throwIfAborted();
    const u=wrapPage(a,x.page,editionReadings);
    const pages=split?[...new Set(r.choices.filter(c=>c.exact&&c.to&&!c.to.parts&&!c.to.tail&&!c.to.pin)
      .map(c=>c.to.page))]:[old.page];
    for(const page of pages){
      const p=a.pages[x.page],q=b.pages[page];
      if(!q?.offsets||q.rotation||q.dynamic||b.inkStamps.has(page)||!similarPaper(p,q))continue;
      const v=wrapPage(b,page,editionReadings);
      const [start,end]=citation.continuousQuote(u,x.start,x.end,v);
      if(start==null)continue;
      const to={page,start,end};
      const hit=r.choices.find(c=>c.exact&&c.to&&!c.to.tail&&!c.to.parts&&spanKey(c.to)===spanKey(to));
      if(split?!hit:(!nestedRanges(old,to)||spanKey(old)===spanKey(to)))continue;
      const [i,j]=citation.continuousQuote(v,start,end,u);
      const bad=(sheet,s)=>uncertainAt(sheet,{start:Math.max(0,s.start-36),end:Math.min(sheet.text.length,s.end+36)});
      if(i!==x.start||j!==x.end||bad(p,x)||bad(q,to)||!validTarget(b,r,to)||
         !a.core.reversible(await a.grid(x.page),i,j)||
         !b.core.reversible(await b.grid(page),start,end)||!await hasPrintableTarget(b,r,to))continue;
      if(split){
        r.choices=[{...hit,readingChoice:"original"},...r.choices.filter(v=>v!==hit)];
      }else{
        const hint=end-start<old.end-old.start?"crop":"extend";
        r.choices.unshift({to,exact:false,evidence:"wrap_location",readingChoice:hint});
      }
      r.changedHeading=wrapAlert(a,r,b,to);
      r.preselect=r.batch=false;r.chosen=-1;
      break;
    }
  }
}
