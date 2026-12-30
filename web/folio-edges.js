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
    // A one-unit font in a drawing can turn a selected label into a
    // hairline. Check for demonstrated collapse before loading both grids.
    const collapsed=row.quad.length===8&&rebuilt.length===8&&
      p.uncertain.length===0&&q.uncertain.length===0&&
      (rebuilt[1]-rebuilt[5])*p.unit<=3&&row.quad[1]-row.quad[5]>=3*(rebuilt[1]-rebuilt[5]);
    if(!collapsed&&row.quad.length===rebuilt.length){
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
    const project=collapsed?citation.scaleLabel:citation.translateHighlight;
    const moved=project(g,h,x.start,x.end,y.start,saved,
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

// TeX extension fonts sometimes position a large operator at its top.
// Handle a single, fully painted final symbol only after an unambiguous
// match and the normal batch checks. The rest of the line is unmodified.
async function keepFinalOperators(a,b,rows,signal){
  const large=t=>t&&"∑∏∐⋂⋃⋀⋁⨀⨁⨂⨄⨆∫∬∭∮".includes(t);
  let budget=2800000,paint=24;
  for(const row of rows){
    const x=row.from,y=chosen(row);
    if(!x||!y||!row.batch||!row.preselect||row.chosen!==0||row.choices.length!==1||
       row.type!=="Highlight"||row.status!=="same"||row.manual||row.sameQuadKey||
       row.transformedQuad||row.quad?.length!==8||row.paper?.blocked||row.paper?.role||
       row.replies?.length||!row.choices[0].exact||!typeEligible(a,row,b,y)||
       a.inkStamps.has(x.page)||b.inkStamps.has(y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const included=large(p.text[x.end-1]),i=x.end-Number(included),j=y.end-Number(included);
    if(i-x.start<4||i-x.start>180||!large(p.text[i])||p.unit!==q.unit||
       p.text[i]!==q.text[j]||!p.lines.includes(i)||!q.lines.includes(j)||
       p.text.length-i<5||q.text.length-j<5||
       p.text.slice(i,i+5)!==q.text.slice(j,j+5))continue;
    const before={...x,end:i+1},after={...y,end:j+1};
    if(uncertainAt(p,{...before,end:i+5})||uncertainAt(q,{...after,end:j+5})||
       clipText(a,{...before,end:i+5})!==clipText(b,{...after,end:j+5})||
       !validTarget(b,row,after)||b.existing.some(t=>t.page===y.page)||
       (!included&&rows.some(r=>r!==row&&r.choices.some(c=>spanKey(c.to)===spanKey(after)))))continue;
    const cost=p.text.length+q.text.length;
    if(cost>180000||cost>budget)continue;
    budget-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(Math.abs(g[x.start*8]-row.quad[0])*p.unit>0.06)continue;
    const saved=new Float64Array(row.quad);
    if(!paint||Math.abs(g[i*8+2]-row.quad[2])*p.unit>0.035)continue;
    paint--;
    let oldInk,newInk;
    try{
      oldInk=await printedOperator(a,x.page,g,i,signal);
      newInk=await printedOperator(b,y.page,h,j,signal);
    }catch{signal?.throwIfAborted();continue}
    if(!oldInk||!newInk)continue;
    const box=citation.terminalOperator(g,h,i,j,saved,p.unit,oldInk,newInk);
    if(box.length!==8)continue;
    const cover=(book,grid,s,shape)=>{
      const z=JSON.parse(book.core.selectGlyphs(grid,new Float64Array(shape)));
      return z.used>0&&!z.holes&&!z.missed&&z.start===s.start&&z.end===s.end;
    };
    const body=quadFrom(b,{...y,end:j},h);
    if(!body.length||body.length>64||!cover(a,g,x,saved))continue;
    const points=[...body,...box];
    if(!checkQuads(b,after,points)||!inBounds(q,points))continue;
    if(!cover(b,h,after,points)){
      const calibrated=h.slice();
      calibrated[j*8+6]=0;
      calibrated[j*8+7]=-1;
      if(!cover(b,calibrated,after,points))continue;
    }
    if(!included){
      row.from=before;
      row.choices[0]={...row.choices[0],to:after};
    }
    row.transformedQuad={key:spanKey(after),q:points};
  }
}

// Inspect the printed operator, without annotations, at the same local
// scale in both files. Limit the readback to 64 x 96 luminance samples.
async function printedOperator(book,page,grid,index,signal){
  signal?.throwIfAborted();
  const {pdf}=await engine(),pg=await book.doc.getPage(page+1);
  const v=pg.getViewport({scale:1}),k=index*8,em=grid[k+5];
  const [x,y]=v.convertToViewportPoint(grid[k],grid[k+1]);
  const [right,bottom]=v.convertToViewportPoint(grid[k+2],grid[k+1]-em);
  const sx=64/(right-x),sy=64/(bottom-y);
  if(!(sx>0&&sx<=36&&sy>0&&sy<=16&&x>=0&&right<=v.width&&
     y-16/sy>=0&&bottom+16/sy<=v.height))return null;
  const canvas=document.createElement("canvas");
  canvas.width=64;canvas.height=96;
  const ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  try{
    await pg.render({canvas,canvasContext:ctx,viewport:v,
      transform:[sx,0,0,sy,-x*sx,16-y*sy],
      annotationMode:pdf.AnnotationMode.DISABLE,background:"rgb(255,255,255)"}).promise;
    signal?.throwIfAborted();
    const raw=ctx.getImageData(0,0,64,96).data,mask=new Int32Array(64*96);
    for(let z=0;z<mask.length;z++){
      const i=z*4;
      mask[z]=(raw[i]+2*raw[i+1]+raw[i+2])<720?1:0;
    }
    return mask;
  }finally{canvas.width=canvas.height=0}
}

// If the reader painted through the end of a raised symbol but its
// nominal center was skipped, the literal match can lose that symbol.
// Keep the candidate for inspection. Never silently shorten such a mark.
async function checkFinalSymbol(a,rows,signal){
  let limit=240;
  for(const row of rows){
    const x=row.from;
    if(!x||x.pin||x.tail||x.parts||row.manual||row.sameQuadKey||row.transformedQuad||
       row.type!=="Highlight"||row.quad?.length!==8||!row.batch||row.status!=="same"||
       !row.anchored||row.issue||row.strokes||row.patch||row.components||row.replyTo)continue;
    const page=a.pages[x.page],symbol=page.text[x.end];
    if(!symbol||!"∑∏∐⋂⋃⋀⋁⨀⨁⨂⨄⨆∫∬∭∮)]}⟩".includes(symbol)||
       page.dynamic||page.rotation||uncertainAt(page,{...x,end:x.end+1}))continue;
    if(limit--<=0)break;
    signal?.throwIfAborted();
    const g=await a.grid(x.page);
    if(!citation.missedEnd(g,x.end,new Float64Array(row.quad),page.unit))continue;
    row.batch=false;
    row.reason="symbol_boundary";
    row.status="review";
    row.risks=[...row.risks,row.reason];
  }
}
