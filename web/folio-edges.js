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
