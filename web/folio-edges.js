async function measuredCell(book,page,x0,x1,base,em,signal){
  signal?.throwIfAborted();
  const {pdf}=await engine(),pg=await book.doc.getPage(page+1),v=pg.getViewport({scale:1});
  const [x,y]=v.convertToViewportPoint(x0,base);
  const [right,bottom]=v.convertToViewportPoint(x1,base-em);
  const sx=64/(right-x),sy=64/(bottom-y);
  if(!(sx>0&&sx<=36&&sy>0&&sy<=16&&x>=0&&right<=v.width&&y-32/sy>=0&&bottom+64/sy<=v.height))return null;
  const canvas=document.createElement("canvas");
  canvas.width=64;canvas.height=160;
  const ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  try{
    await pg.render({canvas,canvasContext:ctx,viewport:v,transform:[sx,0,0,sy,-x*sx,32-y*sy],
      annotationMode:pdf.AnnotationMode.DISABLE,background:"rgb(255,255,255)"}).promise;
    signal?.throwIfAborted();
    const raw=ctx.getImageData(0,0,64,160).data,mask=new Int32Array(64*160);
    for(let z=0;z<mask.length;z++){
      const i=z*4;
      mask[z]=raw[i]+2*raw[i+1]+raw[i+2]<720?1:0;
    }
    return mask;
  }finally{canvas.width=canvas.height=0}
}

// A PDF can paint an operator below the reported baseline. Very tall
// brackets and inline sums have different heights. Find one isolated
// silhouette on both pages instead of assuming a fixed box. The same
// test may disprove an accidental hit from the line immediately above.
async function keepMeasuredMarks(a,b,rows,signal){
  const large=t=>!!t&&"∑∏∐⋂⋃⋀⋁⨀⨁⊕⊗⨂⨄⨆∫∬∭∮()[]{}⟨⟩".includes(t);
  const hits=(book,g,s,shape)=>{
    const z=JSON.parse(book.core.selectGlyphs(g,new Float64Array(shape)));
    return !z.holes&&!z.missed&&z.used>0&&z.start===s.start&&z.end===s.end;
  };
  let allowance=28,work=2300000;
  for(const row of rows){
    if(allowance<=0||work<=0)break;
    const x=row.from,y=chosen(row);
    if(!x||!y||!row.batch||!row.preselect||row.chosen!==0||row.choices.length!==1||
       row.type!=="Highlight"||row.status!=="same"||row.manual||row.sameQuadKey||
       row.transformedQuad||!row.anchored||row.issue||row.strokes||row.patch||row.components||
       row.replyTo||row.replies?.length||row.brokenEdit||row.paper?.blocked||row.paper?.role||
       x.tail||x.parts||x.pin||y.tail||y.parts||y.pin||!safeQuad(row.quad)||
       row.quad.length>48||x.end-x.start<4||x.end-x.start>440||
       a.failed.length||b.failed.length||b.signed||b.outputUnavailable||
       a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||a.count+b.count>1200)continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p.offsets||!q.offsets||!equalView(p,q)||p.unit!==q.unit||p.rotation||q.rotation||
       p.dynamic||q.dynamic||b.existing.some(t=>t.page===y.page)||
       p.text.length-x.end<6||q.text.length-y.end<6||
       uncertainAt(p,{...x,end:x.end+6})||uncertainAt(q,{...y,end:y.end+6}))continue;
    const body=p.text.slice(x.start,x.end),ending=p.text[x.end-1];
    const after=p.text[x.end],n=row.quad.length-8;
    if(!large(after)&&!/[∑∏⋃⋂⊕⊗∫√]/u.test(body)&&
       !(n>0&&/[a-z]/u.test(ending)&&p.lines.includes(x.end)))continue;
    const cost=p.text.length+q.text.length;
    if(cost>work||cost>180000)continue;
    work-=cost;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(!hits(a,g,x,row.quad))continue;
    const end=g[(x.end-1)*8+2],right=row.quad[n+2],exact=row.choices[0].exact;
    const ok=t=>Math.abs(t)*p.unit<=0.04;
    const elevated=(layout,i)=>layout[8*i+1]-layout[8*i-7]>0.40*layout[8*i+5];
    let i=x.end,j=y.end,mode=0;
    if(large(after)&&ok(g[8*i+2]-right)&&elevated(g,i))mode=1;
    else if(n>0&&ending==="√"&&ok(g[8*x.end-14]-right)&&elevated(g,x.end-1)){
      mode=3;i--;j--;
    }else if(n>0&&p.lines.includes(x.end)&&right>end&&
             right-end>=0.40*g[(x.end-1)*8+5]&&right-end<=0.88*g[(x.end-1)*8+5]&&
             row.reason==="split_witness"&&ending===q.text[y.end-1]&&/[a-z]/u.test(ending)){
      mode=4;i--;j--;
    }else{
      const raised=[];
      for(let t=x.start+1;t<x.end-1;t++){
        if(/[∑∏⋃⋂⊕⊗∫]/u.test(p.text[t])&&elevated(g,t))raised.push(t);
      }
      if(raised.length!==1)continue;
      i=raised[0];j=y.start+i-x.start;mode=2;
    }
    if(p.text.slice(i-4,i+6)!==q.text.slice(j-4,j+6)||!validTarget(b,row,y))continue;
    if(mode!==4&&(!exact||!typeEligible(a,row,b,y)||!elevated(h,j)))continue;
    const delta=mode===1?1:mode===3?-1:0;
    const u=delta?{...x,end:x.end+delta}:x,v=delta?{...y,end:y.end+delta}:y;
    if(delta&&(!validTarget(b,row,v)||!typeEligible(a,{...row,from:u},b,v)||
       rows.some(r=>r!==row&&r.choices.some(c=>c.to&&spanKey(c.to)===spanKey(v)))))continue;
    const width=right-end;
    if(mode===4&&(x.end-x.start<10||y.end-y.start<10||
       p.text.slice(x.end-9,x.end+6)!==q.text.slice(y.end-9,y.end+6)||
       p.text[x.end]!==q.text[y.end]||h[8*y.end]<h[j*8+2]+width+0.08*h[j*8+5]))continue;
    if(mode===1&&(x.end-x.start>200||!p.lines.includes(i)||!q.lines.includes(j)))continue;
    const initial=quadFrom(b,y,h);
    if(!initial.length||initial.length>320||!hits(b,h,y,initial))continue;
    let piece=-1;
    if(mode===2||mode===3){
      for(let offset=0;offset<initial.length;offset+=8){
        if(ok(initial[offset]-h[j*8])&&ok(initial[offset+2]-h[j*8+2])){
          if(piece!==-1){piece=-1;break}
          piece=offset;
        }
      }
      if(piece<0)continue;
    }
    const measure=(book,page,grid,k)=>{
      const left=grid[k*8],edge=grid[k*8+2],base=grid[k*8+1],em=grid[k*8+5];
      return measuredCell(book,page,mode===4?edge:left,mode===4?edge+width:edge,base,em,signal);
    };
    allowance--;
    let oldInk,newInk;
    try{
      oldInk=await measure(a,x.page,g,i);
      newInk=await measure(b,y.page,h,j);
    }catch{signal?.throwIfAborted();continue}
    if(!oldInk||!newInk)continue;
    const patch=citation.measuredStrip(g,h,i,j,new Float64Array(row.quad),p.unit,oldInk,newInk,mode);
    if(patch.length!==8)continue;
    const output=[...initial];
    if(mode===2)output.splice(piece,8,...patch);
    else if(mode===3)output.splice(piece,8);
    else if(mode===4){
      // A separate quad containing only ink is unreadable in a text
      // layer. Join it only to a single, independently isolated cell.
      const last=output.length-8,edge=h[j*8+2];
      if(!ok(output[last]-h[j*8])||!ok(output[last+2]-edge)||
         !ok(output[last+4]-h[j*8])||!ok(output[last+6]-edge)||
         !ok(output[last+1]-output[last+3])||!ok(output[last+5]-output[last+7])||
         patch[1]>output[last+1]||patch[5]<output[last+5]-0.2*h[j*8+5])continue;
      output[last+2]=output[last+6]=patch[2];
      output[last+5]=output[last+7]=Math.min(output[last+5],patch[5]);
    }
    else output.push(...patch);
    if(!safeQuad(output)||!checkQuads(b,v,output)||!inBounds(q,output))continue;
    if(!hits(b,h,v,output)){
      if(mode===3||mode===4)continue;
      const calibrated=h.slice();
      calibrated[8*j+6]=0;calibrated[8*j+7]=-1;
      if(!hits(b,calibrated,v,output))continue;
    }
    if(delta){
      row.from=u;
      row.choices[0]={...row.choices[0],to:v};
    }
    row.measuredEdge=mode;
    row.transformedQuad={key:spanKey(v),q:output};
  }
}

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
  let budget=2800000,paint=24,overlays=4;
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
    const composite=Math.abs(g[x.start*8]-row.quad[0])*p.unit>0.06;
    if(composite&&(!included||!citation.accentedOrigin(g,h,x.start,y.start,
      p.text.slice(x.start,x.start+2),q.text.slice(y.start,y.start+2),row.quad[0],p.unit)))continue;
    const saved=new Float64Array(row.quad);
    if(!(composite?overlays:paint)||Math.abs(g[i*8+2]-row.quad[2])*p.unit>0.035)continue;
    if(composite)overlays--;else paint--;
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
