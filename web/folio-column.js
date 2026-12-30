// A short phrase in a repeated caption can be assigned to the wrong
// page if more than one long caption starts with exactly the same words.
// Reconsider a choice only when the other occurrence is on the original
// page and has both longer context and the same glyph positions.
function localRun(book,t){
  const p=book.pages[t.page];
  if(!p?.raw||!p?.offsets||p.dynamic||p.rotation||
     t.start<40||t.end+40>p.text.length||
     uncertainAt(p,{start:t.start-40,end:t.end+40}))return;
  const a=p.offsets[t.start],b=p.offsets[t.end];
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>=b||b>p.raw.length||b-a>32)return;
  const left=p.raw.slice(Math.max(0,a-512),a).replace(/\s+/gu," ");
  const mid=clipText(book,t),right=p.raw.slice(b,b+512).replace(/\s+/gu," ");
  if(!mid||mid.length<6||mid.length>=16||/[\n\r]/.test(mid))return;
  return {s:left+mid+right,i:left.length,j:left.length+mid.length,mid};
}
function shapeHits(book,g,t,quad){
  const a=JSON.parse(book.core.selectGlyphs(g,new Float64Array(quad)));
  return !a.holes&&!a.missed&&a.used>0&&a.start===t.start&&a.end===t.end;
}
function simpleAligned(a,b,row){
  return row.type==="Highlight"&&row.status==="same"&&row.preselect&&row.batch&&
    row.reason==="aligned"&&!row.risks.length&&row.chosen===0&&!row.manual&&!row.byRule&&!row.action&&
    !row.transformedQuad&&!row.sameQuadKey&&!row.changedHeading&&!row.paper?.role&&!row.paper?.blocked&&
    row.quad?.length===8&&row.choices[0]?.exact&&wrapSource(a,row,b);
}
async function preferLocalRun(a,b,rows,signal){
  let left=64;
  for(const r of rows){
    if(!simpleAligned(a,b,r)||r.choices.length!==2)continue;
    const x=r.from,y=r.choices[0].to,z=r.choices[1].to,n=x.end-x.start;
    if(n<6||n>=16||!y||!z||y.page===x.page||z.page!==x.page||
       !r.choices.every(c=>c.exact&&c.evidence==="quote"&&!c.to.tail&&!c.to.pin&&!c.to.parts&&
        c.to.end-c.to.start===n)||!(r.choices[1].context_score>r.choices[0].context_score)||
       b.inkStamps.has(z.page)||b.existing.some(t=>t.page===z.page))continue;
    const p=a.pages[x.page],q=b.pages[z.page];
    if(!equalView(p,q)||p.unit!==q.unit||!sharedOwner(a,x,b,z)||wrapAlert(a,r,b,z)||
       !typeEligible(a,r,b,z)||!validTarget(b,r,z)||!validTarget(b,r,y)||
       rows.some(t=>t!==r&&t.type===r.type&&t.choices.some(c=>c.to&&spanKey(c.to)===spanKey(z))))continue;
    const one=localRun(a,x),two=localRun(b,y),three=localRun(b,z);
    if(!one||!two||!three||one.mid!==two.mid||one.mid!==three.mid||
       !citation.strongerRun(one.s,one.i,one.j,two.s,two.i,three.s,three.i))continue;
    if(left--<=0)return;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(z.page);
    if(!shapeHits(a,g,x,r.quad)||!a.core.reversible(g,x.start,x.end)||
       !b.core.reversible(h,z.start,z.end)||!citation.constantSet(g,h,x.start-4,z.start-4,n+8,p.unit,false))continue;
    const qz=quadFrom(b,z,h);
    if(!qz.length||!safeQuad(qz)||!checkQuads(b,z,qz)||!inBounds(q,qz)||!shapeHits(b,h,z,qz))continue;
    // Both copies are retained. The selected span follows the move.
    r.choices=[r.choices[1],r.choices[0]];
    r.localCaption=true;
  }
}
// Inspect only the small patch covered by the original quadrilateral.
// Optional content and annotations must not supply evidence for an operator.
async function fixedCell(book,t,saved,signal){
  const {pdf}=await engine(),pg=await book.doc.getPage(t.page+1),v=pg.getViewport({scale:1});
  const [l,top]=v.convertToViewportPoint(saved[0],saved[1]);
  const [r,bottom]=v.convertToViewportPoint(saved[2],saved[5]);
  const k=4,width=Math.round((r-l)*k),height=Math.round((bottom-top)*k);
  if(!(width>=28&&width<=384&&height>=24&&height<=200&&l>=0&&r<=v.width&&
    top>=0&&bottom<=v.height))return;
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  try{
    const ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
    await pg.render({canvas,canvasContext:ctx,viewport:v,transform:[k,0,0,k,-k*l,-k*top],
      annotationMode:pdf.AnnotationMode.DISABLE,background:"rgb(255,255,255)"}).promise;
    signal?.throwIfAborted();
    const rgba=ctx.getImageData(0,0,width,height).data,mask=new Int32Array(width*height);
    for(let i=0;i<mask.length;i++){
      const j=4*i;
      mask[i]=rgba[j]+2*rgba[j+1]+rgba[j+2]<772?1:0;
    }
    return {width,height,mask,rgba};
  }finally{canvas.width=canvas.height=0}
}
async function keepUnlistedSign(a,b,rows,signal){
  let paint=10,work=1400000;
  for(const row of rows){
    if(!simpleAligned(a,b,row)||!row.choices[0].to||row.choices[0].context_score!==100)continue;
    const x=row.from,y=chosen(row),n=x.end-x.start;
    if(!y||y.parts||y.tail||y.pin||x.page!==y.page||n<2||n>24||
       y.end-y.start!==n||b.inkStamps.has(y.page)||b.existing.some(v=>v.page===y.page)||
       !typeEligible(a,row,b,y)||!validTarget(b,row,y))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p.offsets||!q.offsets||!equalView(p,q)||p.rotation||q.rotation||p.dynamic||q.dynamic||
       p.unit!==1||q.unit!==1||x.start<28||y.start<28||
       x.end+28>p.text.length||y.end+28>q.text.length||
       p.text.slice(x.start-28,x.end+28)!==q.text.slice(y.start-28,y.end+28)||
       !/[ˆ^˜¯ˇˉ]/u.test(p.text.slice(x.start,x.end)))continue;
    const around=s=>({...s,start:s.start-6,end:s.end+6});
    if(uncertainAt(p,around(x))||uncertainAt(q,around(y))||
       clipText(a,around(x))!==clipText(b,around(y)))continue;
    const cost=p.text.length+q.text.length;
    if(cost>work||cost>160000)continue;
    work-=cost;signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page),saved=new Float64Array(row.quad);
    if(!citation.constantSet(g,h,x.start-3,y.start-3,n+6,1,true)||
       !shapeHits(a,g,x,saved)||!shapeHits(b,h,y,saved)||
       !a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
       !checkQuads(b,y,saved)||!inBounds(q,saved))continue;
    const near=(u,v)=>Math.abs(u-v)<=.035;
    if(!near(saved[0],saved[4])||!near(saved[1],saved[3])||!near(saved[2],saved[6])||
       !near(saved[5],saved[7])||!near(saved[2],g[8*x.end-6]))continue;
    let begin=Infinity;
    for(let i=x.start;i<x.end;i++)begin=Math.min(begin,g[8*i]);
    const em=g[8*x.start+5],gap=begin-saved[0];
    if(!(em>=6&&em<=28&&gap>=.5*em&&gap<=2*em&&g[x.start*8-6]<saved[0]))continue;
    if(paint--<=0)return;
    let u,v;
    try{
      u=await fixedCell(a,x,saved,signal);
      v=await fixedCell(b,y,saved,signal);
    }catch{signal?.throwIfAborted();continue}
    if(!u||!v||u.width!==v.width||u.height!==v.height||
       !u.rgba.every((c,i)=>v.rgba[i]===c)||
       !citation.unlistedSign(u.mask,v.mask,u.width,u.height,Math.round(gap*4)))continue;
    row.transformedQuad={key:spanKey(y),q:Array.from(saved)};
    row.paintGap=true;
  }
}
