// Preserve an old painted edge when reconstruction would shorten its
// line. The decision to export has already been made by the review gate.
async function keepPrintedEdges(a,b,rows,signal){
  const pages=new Map();
  let remaining=4000000;
  for(const row of rows){
    const x=row.from,y=chosen(row);
    if(!x||!y||row.sameQuadKey||row.transformedQuad||row.manual||row.type!=="Highlight"||
       row.status!=="same"||!row.preselect||row.chosen!==0||!row.choices[0].exact||
       row.replies?.length||row.quad?.length>128||!typeEligible(a,row,b,y)||
       x.start!==y.start||x.end!==y.end||!checkQuads(b,y,row.quad)||
       a.inkStamps.has(x.page)||b.inkStamps.has(y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const cost=p.text.length*(row.quad.length/8);
    if(cost>160000||cost>remaining)continue;
    const key=x.page+"/"+y.page;
    if(!pages.has(key))pages.set(key,
      !p.uncertain.length&&!q.uncertain.length&&equalView(p,q)&&
      p.text===q.text&&p.raw===q.raw&&identicalArray(p.lines,q.lines)&&
      p.offsets&&q.offsets&&identicalArray(p.offsets,q.offsets));
    if(!pages.get(key))continue;
    remaining-=cost;
    signal?.throwIfAborted();
    const left=await a.grid(x.page),right=await b.grid(y.page);
    const saved=new Float64Array(row.quad);
    if(!citation.keepPrintedEdges(left,right,x.start,x.end,saved,quadFrom(b,y,right),p.unit))continue;
    const full=(book,g)=>{
      const z=JSON.parse(book.core.selectGlyphs(g,saved));
      return z.start===x.start&&z.end===x.end&&z.missed===0&&z.holes===0;
    };
    if(full(a,left)&&full(b,right))row.sameQuadKey=spanKey(y);
  }
}

// A single formula may get broken into several font runs, or a line
// may lose its rightmost painted margin. Keep the reader's own box
// only if *every* endpoint moved together. Do not change any decisions.
async function keepTranslatedEdges(a,b,rows,signal){
  let budget=4000000,lookups=1800;
  for(const row of rows){
    if(budget<=0||lookups<=0)break;
    const x=row.from,y=chosen(row);
    if(!x||!y||row.type!=="Highlight"||!row.batch||row.sameQuadKey||
       row.transformedQuad||row.manual||row.status!=="same"||!row.preselect||
       row.chosen!==0||!row.choices[0].exact||row.replies?.length||
       row.quad?.length>64||row.paper?.blocked||row.paper?.role||
       !typeEligible(a,row,b,y)||a.inkStamps.has(x.page)||b.inkStamps.has(y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p.offsets||!q.offsets||p.unit!==q.unit||x.end-x.start<4||x.end-x.start>512||
       clipText(a,x)!==clipText(b,y))continue;
    const cost=(p.text.length+q.text.length)*(row.quad.length/8);
    if(cost>240000||cost>budget)continue;
    lookups--;
    signal?.throwIfAborted();
    const h=await b.grid(y.page),rebuilt=quadFrom(b,y,h);
    if(!rebuilt.length||rebuilt.length>128)continue;
    if(row.quad.length===rebuilt.length){
      // A translation cannot change width. Avoid another grid lookup
      // for ordinary text, especially in dense annotation lists.
      let wider=false;
      for(let i=0;i<rebuilt.length;i+=8){
        if(row.quad[i+2]-row.quad[i]-(rebuilt[i+2]-rebuilt[i])>0.20/p.unit)wider=true;
      }
      if(!wider)continue;
    }else if(row.quad.length!==8)continue;
    budget-=cost;
    const g=await a.grid(x.page),saved=new Float64Array(row.quad);
    const moved=citation.translateHighlight(g,h,x.start,x.end,y.start,saved,
      new Float64Array(rebuilt),p.unit);
    if(!moved.length)continue;
    const verify=(book,grid,t,shape)=>{
      const z=JSON.parse(book.core.selectGlyphs(grid,shape));
      return z.used>0&&!z.holes&&!z.missed&&z.start===t.start&&z.end===t.end;
    };
    const points=Array.from(moved);
    if(checkQuads(b,y,points)&&inBounds(q,points)&&verify(a,g,x,saved)&&verify(b,h,y,moved)){
      row.transformedQuad={key:spanKey(y),q:points};
    }
  }
}
