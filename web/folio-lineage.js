// Reorder just two alternatives on distinct pages. Keep undecided rows
// undecided. A user can still inspect or choose the other occurrence.
const lineageBooks=new WeakMap();
async function oldLineEndings(a,b,rows,signal){
  let budget=500;
  for(const row of rows){
    const x=row.from,items=row.choices;
    if(items.length!==2||row.batch||row.action||row.byRule||row.manual||row.chosen>0||
       row.changedHeading||row.folioWitness||row.invalidTargets||row.sameQuadKey||
       row.transformedQuad||row.status!=="review"||
       !["claimed","tie","typography","reused"].includes(row.reason)||
       !row.risks.length||row.risks.some(t=>!["claimed","tie","typography"].includes(t))||
       !wrapSource(a,row,b)||!items.every(c=>c.exact&&c.context_score>=90&&c.evidence==="quote"&&
          !c.readingChoice&&typeEligible(a,row,b,c.to))||
       items[0].to.page===items[1].to.page)continue;
    if(budget--<=0)return;
    signal?.throwIfAborted();
    const safe=(book,u)=>{
      const page=book.pages[u.page];
      return page.offsets&&!book.inkStamps.has(u.page)&&!page.dynamic&&!page.rotation&&
        !uncertainAt(page,{start:Math.max(0,u.start-96),end:Math.min(page.text.length,u.end+96)});
    };
    if(!safe(a,x)||items.some(c=>!safe(b,c.to)))continue;
    const p=wrapPage(a,x.page,lineageBooks);
    const check=({to:y})=>citation.sameLines(p,x.start,x.end,
      wrapPage(b,y.page,lineageBooks),y.start,y.end);
    if(check(items[0])||!check(items[1]))continue;
    const y=items[1].to;
    if(!a.core.reversible(await a.grid(x.page),x.start,x.end)||
       !b.core.reversible(await b.grid(y.page),y.start,y.end))continue;
    row.choices=[{...items[1],readingChoice:"lines"},items[0]];
  }
}
