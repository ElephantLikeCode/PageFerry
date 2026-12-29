// For print-to-PDF editions, move page-bound ink in page space. Even
// when font extraction marks an uncertain character, the drawing program
// and painted appearance may be provably unchanged. This route never
// derives replacement text from a glyph or imports a source dictionary.
const sheetRouteProofs=new WeakMap();
function sheetPageCandidates(a,i,b){
  const p=a.pages[i];
  if(!p||p.text.length<80||p.text.length>50000||p.dynamic||p.rotation||p.unit!==1||
     new Set(p.text.slice(0,2048)).size<13||a.inkStamps.has(i))return -1;
  let j=-1;
  for(let n=0;n<a.count;n++)if(n!==i&&a.pages[n].text===p.text)return -1;
  for(let n=0;n<b.count;n++)if(b.pages[n].text===p.text){
    if(j!==-1)return -1;
    j=n;
  }
  if(j<0||b.inkStamps.has(j)||b.existing.some(t=>t.page===j))return -1;
  const q=b.pages[j];
  if(p.raw!==q.raw||q.rotation||q.unit!==1||q.dynamic||
     !identicalArray(p.lines,q.lines)||!identicalArray(p.offsets,q.offsets)||
     !identicalArray(p.uncertain,q.uncertain))return -1;
  // The same projected codepoints might reflect two unrelated custom
  // fonts. Verify structural identity in addition to these checks.
  return j;
}
async function sheetRoute(a,i,b,signal){
  if(a.failed.length||b.failed.length||b.outputUnavailable||b.signed||
     a.count+b.count>320||a.bytes.length+b.bytes.length>72*1024*1024)return;
  if(!sheetRouteProofs.has(a))sheetRouteProofs.set(a,new WeakMap());
  const all=sheetRouteProofs.get(a);
  if(!all.has(b))all.set(b,new Map());
  const cache=all.get(b);
  if(cache.has(i))return cache.get(i);
  const j=sheetPageCandidates(a,i,b);
  if(j<0||cache.size>=60)return;
  const run=async()=>{
    const p=a.pages[i],q=b.pages[j];
    const {left,right}=await sheetMap(a,b,null,signal);
    const paired=pairPages(a.core,left,right);
    if(paired[i]===-2||paired[i]>=0&&paired[i]!==j||
       paired.some((k,l)=>l!==i&&k===j)||mountedPair(a,i,b,left,right,true)!==j)return;
    if(!left[i]?.startsWith("full/")||!right[j]?.startsWith("full/")||
       left.indexOf(left[i])!==left.lastIndexOf(left[i])||right.indexOf(right[j])!==right.lastIndexOf(right[j]))return;
    if(identicalArray(p.view,q.view)&&identicalArray(await a.grid(i),await b.grid(j))){
      if(!await pageProgram(a,i,b,j,signal)){
        const {lib}=await engine(),src=await a.programSource,dst=await b.programSource;
        if(!src||!dst||!samePageProgram(lib,src,i,dst,j,null,null,null,false,false,true,new Set()))return;
      }
      for(const width of [1024,1664]){
        signal?.throwIfAborted();
        if(!await stablePrint(a,i,b,j,width,false,null,signal))return;
      }
      return {page:j,stationary:true,verified:true};
    }
    const trace=await mountProgram(a,i,b,j,signal,false,true);
    if(!trace?.matrix||trace.matrix.length!==3)return;
    // In addition to the transformed comparison, render a standalone
    // copy of the unscaled source content, without the outer page group.
    // If deleting an enclosing container changes the visible page, stop.
    trace.checkBoth=true;
    const clean={...trace,shapes:[],spelling:null};
    if(!await mountedPrint(a,i,a,i,clean,signal))return;
    if(!await mountedPrint(a,i,b,j,trace,signal))return;
    return {page:j,matrix:trace.matrix,verified:true};
  };
  const result=run().catch(()=>{signal?.throwIfAborted();return null});
  cache.set(i,result);
  return result;
}
function projectSheet(a,p,q,values,where){
  if(!values||!Array.isArray(values)&&!ArrayBuffer.isView(values)||!values.length||values.length%2||values.length>6400||
    values.some((v,k)=>!Number.isFinite(v)||v<p.view[k%2]||v>p.view[2+k%2]))return;
  if(where.stationary)return values.slice();
  const out=JSON.parse(a.core.mountedPoints(new Float64Array([...where.matrix,q.view[2],q.view[3]]),
        new Float64Array(values)));
  if(out.length===values.length&&out.every(Number.isFinite))return out;
}
async function recoverSheetMarks(a,b,rows,plans,progress,signal){
  if(a.failed.length||b.failed.length||b.outputUnavailable||b.signed)return;
  let n=0;
  for(const r of rows){
    if(plans.has(r)||r.strokes||r.brokenEdit||r.replies.length||r.replyTo||
       r.components||!r.paper||r.paper.role||r.paper.blocked)continue;
    const pin=r.type==="Text";
    if(!pin&&(!r.anchored||!SUPPORTED.includes(r.type)||!safeQuad(r.quad)||
       ![0,4].includes(r.paper.flags)||!Number.isFinite(r.opacity)||r.opacity<=0||
       !["fragment","unmapped","no_text"].includes(r.issue)))continue;
    signal?.throwIfAborted();
    const i=r.page;
    try{
      const placement=await sheetRoute(a,i,b,signal);
      if(!placement)continue;
      const j=placement.page,p=a.pages[i],q=b.pages[j];
      if(pin&&(!validEdit(a,b,r,j)||r.paper.parent))continue;
      const moved=projectSheet(a,p,q,pin?r.paper.rect:r.quad,placement);
      if(!moved)continue;
      const quad=pin?rectQuad(moved):moved;
      if(!checkQuads(b,{page:j},quad)||!inBounds(q,quad))continue;
      if(pin){
        r.verifiedBox=moved;r.onPaper=true;
      }
      const evidence=pin?(placement.stationary?"note_sheet":"scaled_note"):(placement.stationary?"page_markup":"scaled_markup");
      const message=pin?r.body:"旧版第 "+(i+1)+" 页的"+(localizedKind[r.type]||"标记");
      if(!pin)r.labelText=message;
      plans.set(r,confirmedPlacement(a,b,r,j,evidence,message,quad));
      if((++n&31)===0){progress?.(n,rows.length,"sheets");await nextPaint()}
    }catch{signal?.throwIfAborted()}
  }
}

// Replace only the shape of a match already chosen by the ordinary
// text path. This does not introduce a match or alter the review flag.
// Reuse the old shape only if its exact affine projection independently
// selects the same glyphs in the new document.
async function preservePrintedQuad(a,b,r,from,to,signal){
  if(!safeQuad(r.quad)||!r.preselect||r.brokenEdit||r.replyTo||r.replies.length||
     r.components||!r.paper||r.paper.blocked||r.paper.role||!r.choices[r.chosen]?.exact||
     ![0,4].includes(r.paper.flags)||r.page!==from.page)return;
  const i=from.page,j=to.page,p=a.pages[i],q=b.pages[j];
  if(p.raw!==q.raw||p.text!==q.text||p.rotation||q.rotation||
     !identicalArray(p.lines,q.lines)||!identicalArray(p.offsets,q.offsets))return;
  if(from.parts||to.parts||to.pin||to.tail||from.tail||p.raw.length<64)return;
  const placement=await rangeProjection(a,i,b,j,signal)||await sheetRoute(a,i,b,signal);
  if(!placement?.matrix||placement.page!==j||!(placement.verified||placement.textOnly))return;
  const moved=projectSheet(a,p,q,r.quad,placement);
  if(!moved||!checkQuads(b,to,moved)||!inBounds(q,moved))return;
  const dest=await b.grid(j);
  if(placement.textOnly){
    // Ensure that a projected highlighter still hugs the same text.
    const drawn=quadFrom(b,to,dest);
    if(!drawn.length||drawn.length>6400)return;
    const first=viewportBounds(drawn),second=viewportBounds(moved);
    if(first.some((v,n)=>Math.abs(v-second[n])>3.5))return;
    const start=JSON.parse(a.core.selectGlyphs(await a.grid(i),new Float64Array(r.quad)));
    if(!start.used||start.holes||start.missed||start.start!==from.start||start.end!==from.end)return;
  }
  const result=JSON.parse(b.core.selectGlyphs(dest,new Float64Array(moved)));
  if(!result.used||result.holes||result.missed||result.start!==to.start||result.end!==to.end)return;
  r.transformedQuad={key:spanKey(to),q:moved};
}

// This path is confined to reshaping an existing text selection. It
// cannot create a match. It cannot move a note, drawing or ink stroke.
// Require the two complete glyph grids to share a single scale and
// translation. Verify every glyph rather than extrapolating from a
// handful of the selected lines. If either page contains a potential
// competing instance retain the reader's normal mark geometry.
const rangeProjectionProofs=new WeakMap();
async function rangeProjection(a,i,b,j,signal){
  if(!rangeProjectionProofs.has(a))rangeProjectionProofs.set(a,new WeakMap());
  const bd=rangeProjectionProofs.get(a);
  if(!bd.has(b))bd.set(b,new Map());
  const pairs=bd.get(b),key=i+"/"+j;
  if(pairs.has(key))return pairs.get(key);
  const compute=async()=>{
    if(a.failed.length||b.failed.length||a.count+b.count>560||b.outputUnavailable||b.signed||
       sheetPageCandidates(a,i,b)!==j)return;
    const p=a.pages[i],q=b.pages[j];
    if(p.uncertain.length||q.uncertain.length||p.lines.length<4||
       [p.view,q.view].some(v=>v[0]!==0||v[1]!==0||v[2]<90||v[3]<90||v[2]>4800||v[3]>4800))return;
    const g=await a.grid(i),h=await b.grid(j);
    signal?.throwIfAborted();
    if(g.length<8*80||h.length!==g.length||g.length%8!==0||g.length>8*50000)return;
    let lx=0,bx=0,rx=0,tx=0;
    for(let k=0;k<g.length;k+=8){
      if(g[k]<g[lx])lx=k;if(g[k]>g[rx])rx=k;
      if(g[k+1]<g[bx+1])bx=k;if(g[k+1]>g[tx+1])tx=k;
    }
    const w=g[rx]-g[lx],d=g[tx+1]-g[bx+1];
    if(!(w>=p.view[2]*.25&&d>=p.view[3]*.2))return;
    const sx=(h[rx]-h[lx])/w,sy=(h[tx+1]-h[bx+1])/d;
    if(!(Math.abs(sx-sy)<.000003&&sx>=.4&&sx<=2))return;
    const scale=(sx+sy)/2;
    const x=h[lx]-scale*g[lx],y=h[bx+1]-scale*g[bx+1];
    if(!(x>=-.0002&&y>=-.0002&&scale*p.view[2]+x<=q.view[2]+.0002&&scale*p.view[3]+y<=q.view[3]+.0002))return;
    for(let k=0;k<g.length;k+=8){
      for(let r=0;r<6;r++){
        const reference=scale*g[k+r]+(r>3?0:r%2?y:x);
        if(!(Math.abs(reference-h[k+r])<=.003))return;
      }
    }
    return {page:j,matrix:[scale,x,y],textOnly:true};
  };
  if(pairs.size>=140)return;
  const proof=compute().catch(()=>{signal?.throwIfAborted();return null});
  pairs.set(key,proof);
  return proof;
}
