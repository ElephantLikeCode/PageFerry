// Carry page-bound annotations only with verifiable one-to-one page evidence.
// The text matcher remains independent of page order and of image signatures.
const pairPages=(core,a,b)=>JSON.parse(core.pairSurfaces(JSON.stringify(a),JSON.stringify(b)));
// Only compensate sub-millipoint serialization noise. In addition to
// page coordinates, callers require identical text and glyph grids or
// the full painted page. A translation of even 0.001 pt isn't a match.
const equalView=(p,q)=>p.view.length===4&&q.view.length===4&&p.unit===q.unit&&p.unit>0&&
  p.view.every((v,i)=>Math.abs(v-q.view[i])*p.unit<=.0001);
const identicalArray=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i]);
function confirmedPlacement(a,b,row,dst,reason,label,quad){
  const code=row.id+"@"+dst;
  const to={page:dst,patch:code};
  const item={to,quad,label,owner:row.id};
  b.patches.set(code,item);
  row.patch=item;
  return {status:"same",reason,risks:[],choices:[{to,exact:true,evidence:reason}]};
}
function validPatch(b,r,s){
  const item=b.patches?.get(s?.patch);
  return !!item&&item.owner===r.id&&s.page===item.to.page&&
    Object.keys(s).every(k=>k==="patch"||k==="page");
}
// An unchanged selection needs no replacement coordinates. Preserve the
// original quadrilaterals only AFTER the normal relocation checks pass.
// No promotion to "same" here. Rows still go through the collision checks.
async function keepMatchedQuads(a,b,rows,signal){
  const verified=new Map();
  for(const r of rows){
    const from=r.from,to=chosen(r);
    if(!from||!to||to.tail||to.patch||r.issue||!r.anchored||!SUPPORTED.includes(r.type)||
       r.status!=="same"||from.start!==to.start||from.end!==to.end||!checkQuads(b,to,r.quad))continue;
    const key=from.page+"/"+to.page;
    if(!verified.has(key)){
      signal?.throwIfAborted();
      const p=a.pages[from.page],q=b.pages[to.page];
      verified.set(key,p.raw===q.raw&&p.text===q.text&&equalView(p,q)&&
        p.rotation===q.rotation&&p.unit===q.unit&&identicalArray(p.lines,q.lines)&&
        identicalArray(await a.grid(from.page),await b.grid(to.page)));
    }
    if(verified.get(key))r.sameQuadKey=spanKey(to);
  }
}
const sheetKind=t=>t==="FreeText"?"FreeText":t==="Ink"?"Ink":["Line","Square","Circle","Polygon","PolyLine"].includes(t)?"Drawing":"";
const sheetLabel=r=>r.type==="FreeText"?"文本框":r.type==="Ink"?"手写":"图形";
// Two layers of the same sheet must stay together. Distinct source
// sheets cannot claim the same destination, even across different layers.
const conflicts=(x,page,y,other)=>x!==y&&x.pens&&y.pens&&
  (x.page===y.page?(x.type===y.type||page!==other):page===other);
async function disconnected(a,b,rows,signal){
  const result=new Map();
  const candidates=rows.filter(r=>r.issue==="fragment"&&r.anchored&&safeQuad(r.quad)&&r.quad.length>8);
  if(!candidates.length||a.failed.length||b.failed.length)return result;
  const identity=p=>p.text.length>=80?p.text:"";
  const pair=pairPages(a.core,a.pages.map(identity),b.pages.map(identity));
  const checked=new Map();
  for(const r of candidates){
    signal?.throwIfAborted();
    const i=r.page,j=pair[i];
    if(!(j>=0))continue;
    const p=a.pages[i],q=b.pages[j];
    if(p.raw!==q.raw||!equalView(p,q)||p.rotation!==q.rotation||
       p.unit!==q.unit||!identicalArray(p.lines,q.lines))continue;
    const ga=await a.grid(i);
    if(!checked.has(i))checked.set(i,identicalArray(ga,await b.grid(j)));
    if(!checked.get(i))continue;
    const parts=JSON.parse(a.core.separateRuns(ga,new Float64Array(r.quad)));
    if(parts.length<2||parts.some(z=>uncertainAt(p,z)||uncertainAt(q,z)))continue;
    const ranges=parts.map(z=>({page:i,start:z.start,end:z.end}));
    const label=ranges.map(z=>clipText(a,z)).join("  …  ");
    if(!label||!checkQuads(b,{page:j},r.quad))continue;
    // Never introduce an additional fragmented mark on top of an existing
    // mark of the same type at this location. Body edits can be independent.
    const near=b.existing.some(m=>m.page===j&&m.type===r.type&&
      (m.body===r.body&&m.body||m.quad.length===r.quad.length&&m.quad.every((v,i)=>Math.abs(v-r.quad[i])<1)));
    if(near)continue;
    r.ranges=ranges;
    result.set(r,confirmedPlacement(a,b,r,j,"disjoint",label,r.quad));
  }
  return result;
}
async function fingerprint(bytes){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),q=>q.toString(16).padStart(2,"0")).join("");
}
// Render into a small private canvas. Compare a second, larger render on a
// unique match. Neither page images nor page signatures go to persistent storage.
async function paperPixels(book,i,width,withStamps=false,reference=null,detail=false){
  const pg=await book.doc.getPage(i+1);
  const {pdf}=await engine();
  const orig=pg.getViewport({scale:1});
  const factor=width/Math.max(orig.width,orig.height);
  if(!Number.isFinite(factor)||factor>20||factor<.0001)throw Error("页面尺寸异常。");
  const v=reference||pg.getViewport({scale:factor});
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.ceil(v.width));canvas.height=Math.max(1,Math.ceil(v.height));
  const g=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  try{
    // For this internal render only, the bundled worker exposes visible
    // stamps without painting the handwriting that we are trying to move.
    await pg.render({canvasContext:g,canvas,viewport:v,
      annotationMode:withStamps?pdf.AnnotationMode.ENABLE_FORMS:pdf.AnnotationMode.DISABLE,
      background:"rgb(255,255,255)"}).promise;
    const pixels=g.getImageData(0,0,canvas.width,canvas.height).data;
    if((width===174||detail)&&!withStamps&&book.count<=256){
      book.pages[i].scanGrid=scanGrid(pixels,canvas.width,canvas.height);
    }
    return pixels;
  }finally{canvas.width=canvas.height=1;pg.cleanup()}
}
async function inkIndex(book,progress,signal){
  const signatures=[];
  for(let i=0;i<book.count;i++){
    signal?.throwIfAborted();
    progress?.(i+1,book.count);
    const p=book.pages[i];
    const samples=await paperPixels(book,i,174);
    let marks=0,edges=0;
    for(let k=0;k<samples.length;k+=4){
      if(Math.min(samples[k],samples[k+1],samples[k+2])<240)marks++;
      if(k&&Math.abs(samples[k]-samples[k-4])>18)edges++;
    }
    const key=await fingerprint(samples);
    // Weak or empty surfaces may be offered for explicit page selection
    // only. A unique hash of a blank page is never a reliable page ID.
    const strong=marks>=58&&edges>=36||p.text.length>=24&&marks>=16&&edges>=12;
    signatures.push([strong?"full":"sparse",...p.view,p.rotation,p.unit,key].join("/"));
  }
  return signatures;
}
// Font activation or disposal of a canvas can transiently perturb the
// first rendering. Never use a pixel distance threshold. Two fresh
// passes in opposite orders must agree with each other *and* one of
// the original images. A changed stamp or a covered diagram still
// blocks the transfer, including changes of a single painted pixel.
async function stablePrint(a,i,b,j,width,stamps,ref,signal,left,right){
  const one=(book,page)=>fingerprintPrint(book,page,width,stamps,ref);
  left??=await one(a,i);
  right??=await one(b,j);
  if(left===right)return true;
  signal?.throwIfAborted();
  await nextPaint();
  const aa=await one(b,j);
  if((aa!==left&&aa!==right)||aa!==await one(a,i))return false;
  signal?.throwIfAborted();
  await nextPaint();
  return aa===await one(a,i)&&aa===await one(b,j);
}
async function fingerprintPrint(book,i,width,stamps,ref){
  return fingerprint(await paperPixels(book,i,width,stamps,ref));
}
async function proveSheet(a,i,b,j,signal){
  const p=a.pages[i],q=b.pages[j];
  if(p.raw!==q.raw||p.text!==q.text||!equalView(p,q)||p.rotation!==q.rotation||p.unit!==q.unit)return false;
  if(p.text.length&&!identicalArray(await a.grid(i),await b.grid(j)))return false;
  signal?.throwIfAborted();
  if(!identicalArray(p.view,q.view)){
    // Different writers round the final decimal(s) in a CropBox. Both
    // pages must pass a rendering check in the *same* page transform.
    // A second blank-background pass rules out content hidden by stamps.
    // Preserve all original PDF coordinates and actual crop boxes.
    const common=async(width,stamps)=>{
      const orig=await a.doc.getPage(i+1);
      const size=orig.getViewport({scale:1});
      const ref=orig.getViewport({scale:width/Math.max(size.width,size.height)});
      return stablePrint(a,i,b,j,width,stamps,ref,signal);
    };
    return await common(1664,true)&&await common(1024,false);
  }
  const fine=async (book,k)=>{
    book.proofs??=new Map();
    if(!book.proofs.has(k))book.proofs.set(k,await fingerprint(await paperPixels(book,k,1664,true)));
    return book.proofs.get(k);
  };
  if(!await stablePrint(a,i,b,j,1664,true,null,signal,await fine(a,i),await fine(b,j))){
    return recheckPrint(a,i,b,j,signal);
  }
  // Also compare base content: a stamp can cover up a very different page.
  if(a.inkStamps.has(i)||b.inkStamps.has(j)){
    if(!await stablePrint(a,i,b,j,1024,false,null,signal))return false;
  }
  return true;
}
function describeSheet(a,r){
  r.quad=rectQuad(a.pages[r.page].view);
  r.body=r.strokes.map(z=>z.body).filter(Boolean).join("\n");
  r.labelText="第 "+(r.page+1)+" 页 · "+r.strokes.length+" 个"+sheetLabel(r)+"标记";
}
function stackPens(a,b){
  const out=[],groups=new Map();
  a.inkStamps=new Set(a.rows.filter(t=>t.type==="Stamp").map(t=>t.page));
  b.inkStamps=new Set(b.existing.filter(t=>t.type==="Stamp").map(t=>t.page));
  for(const row of a.rows){
    const type=sheetKind(row.type);
    if(!type){out.push(row);continue}
    if(type==="FreeText"){
      // A locked or linked note stays an individual record. It must not
      // silently turn into an ordinary editable text box.
      const paper=row.paper;
      if(!paper||paper.blocked||![0,4].includes(paper.flags)||paper.role||row.replyTo||row.replies.length||
         !row.body.trim()||!["","FreeText","FreeTextTypeWriter","FreeTextTypewriter","FreeTextCallout"].includes(paper.task)){
        out.push(row);continue;
      }
    }
    const id=type.toLowerCase()+"-"+row.page;
    let group=groups.get(id);
    if(!group){
      group={...row,type,id,strokes:[],author:"",body:"",replies:[]};
      groups.set(id,group);out.push(group);
    }
    group.strokes.push(row);
  }
  for(const r of groups.values())describeSheet(a,r);
  return out;
}
// Reuse the proven background of a single-image page for a full group
// of freehand paths. A perceptual match only nominates the page. It can
// never authorize an export, even when the coordinates look unchanged.
// An exact page together with a recompressed twin is an ambiguous case.
async function penScan(a,i,b,left,right,pair,progress,signal){
  const p=a.pages[i],j=pair[i];
  if(j===-2||p.text||p.raw||p.dynamic||p.rotation||!left[i]?.startsWith("full/")||
     b.outputUnavailable||a.count+b.count>256||a.bytes.length+b.bytes.length>144*1024*1024||
     a.inkStamps.has(i))return;
  try{
    const {lib}=await engine();
    const src=await (a.programSource??=lib.PDFDocument.load(a.bytes,{updateMetadata:false,throwOnInvalidObject:true}));
    signal?.throwIfAborted();
    if(src.getPageCount()!==a.count||!regularPhoto(lib,src,i))return;
    const candidates=await detailScans(a,b,progress,signal);
    const slot=candidates[i];
    // The normal exact path keeps all of its render and stamp checks.
    // Veto an unproved rival and sub-pixel changes in the paint matrix.
    if(j>=0){
      if(slot!==j&&!await checkedPermutation(a,b,left,pair,signal))return false;
      if(await pageProgram(a,i,b,j,signal))return;
    }
    if(!Number.isInteger(slot)||slot<0||slot>=b.count||(j>=0&&slot!==j)||
       !right[slot]?.startsWith("full/")||b.existing.some(m=>m.page===slot))return false;
    const source=await reproducedScan(a,i,b,slot,signal);
    return source?{page:slot,source}:false;
  }catch{signal?.throwIfAborted();return false}
}
function onPenSheet(page,pen){
  const [l,b,r,t]=page.view,[x,y,u,v]=pen.rect;
  return !pen.drawing&&x>=l&&u<=r&&y>=b&&v<=t&&
    pen.strokes.every(path=>path.every((q,k)=>k%2?q>=b&&q<=t:q>=l&&q<=r));
}
// A thumbnail made before the embedded font was ready is sometimes
// unique on one side only. Nominate the matching typeset page, then
// recheck the original resolution and two independent sizes. No text
// alone can move a mark. Never revive a repeated page or an image scan.
function settledSheet(a,b,left,right,pairs,signal){
  let owners;
  const cache=new Map();
  // A one-shot raster at thumbnail size may depend on the order of
  // font loading. A disagreement must trigger a *new* structural test,
  // never a distance threshold. Even an unreadable resource vetoes it.
  const reports=new Map();
  async function pathProof(i,j){
    // Bypass the installed browser font rasterizer for this independent
    // render. These jobs are temporary. The input bytes are never changed.
    const {load}=await engine();
    const render=async(book,page)=>{
      signal?.throwIfAborted();
      const job=load(book.bytes,true);
      try{
        const doc=await job.promise;
        if(doc.numPages!==book.count)return "";
        return await fingerprintPrint({doc,count:doc.numPages},page,1664,false);
      }finally{await job.destroy()}
    };
    const l=await render(a,i);
    return !!l&&l===await render(b,j);
  }
  async function printedMatch(i,j){
    const p=a.pages[i],q=b.pages[j];
    if(!p||!q||p.rotation||q.rotation||p.unit!==q.unit||!identicalArray(p.view,q.view)||
       p.raw!==q.raw||p.text!==q.text||drawingOwner(a,i,b,left,right)!==j||
       !identicalArray(await a.grid(i),await b.grid(j)))return false;
    const {lib}=await engine();
    const open=book=>book.programSource??=lib.PDFDocument.load(book.bytes,
      {updateMetadata:false,throwOnInvalidObject:true});
    const src=await open(a),dst=await open(b),boxes=new Set();
    if(src.getPageCount()!==a.count||dst.getPageCount()!==b.count||
       !samePageProgram(lib,src,i,dst,j,null,null,null,false,false,true,boxes))return false;
    for(const width of [581,1037,1601]){
      signal?.throwIfAborted();
      if(!await stablePrint(a,i,b,j,width,false,null,signal))return false;
    }
    return await pathProof(i,j);
  }
  function equivalent(i,j){
    const key=i+"/"+j;
    if(!reports.has(key))reports.set(key,printedMatch(i,j).catch(()=>{signal?.throwIfAborted();return false}));
    return reports.get(key);
  }
  const unique=(xs,k)=>xs.indexOf(xs[k])===k&&xs.lastIndexOf(xs[k])===k;
  async function verify(i){
    if(pairs[i]!==-1||!left[i]?.startsWith("full/")||a.inkStamps.has(i)||b.outputUnavailable)return -1;
    const p=a.pages[i];
    if(p.dynamic||p.text.length<140||!p.raw||p.rotation||new Set(p.text.slice(0,1500)).size<13)return -1;
    owners??=pairPages(a.core,a.pages.map(s=>s.text),b.pages.map(s=>s.text));
    const j=owners[i],q=b.pages[j];
    if(!(j>=0)||q.dynamic||p.raw!==q.raw||!identicalArray(p.view,q.view)||p.unit!==q.unit||q.rotation||
       b.inkStamps.has(j)||b.existing.some(v=>v.page===j)||!right[j]?.startsWith("full/")||!unique(right,j)||
       !unique(left,i)||pairs.includes(j)||left.includes(right[j])||right.includes(left[i]))return -1;
    if(!identicalArray(p.lines,q.lines)||!identicalArray(await a.grid(i),await b.grid(j)))return -1;
    for(const n of [174,517,1211,174]){
      signal?.throwIfAborted();
      const [first,last]=n===517?[[a,i],[b,j]]:[[b,j],[a,i]];
      const x=await fingerprintPrint(...first,n,false);
      const y=await fingerprintPrint(...last,n,false);
      if(n===174){
        for(const tag of ["/"+x,"/"+y])if(left.some((v,k)=>k!==i&&v.endsWith(tag))||
            right.some((v,k)=>k!==j&&v.endsWith(tag)))return -1;
      }
      if(x!==y)return await equivalent(i,j)?j:-1;
    }
    return j;
  }
  const locate=async i=>{
    if(!cache.has(i))cache.set(i,verify(i).catch(()=>{signal?.throwIfAborted();return -1}));
    return cache.get(i);
  };
  // Also protect the case where the thumbnail agreed and only the
  // high-resolution render was unstable. Never resolve a tie here.
  locate.recheck=async(i,j)=>{
    if(j<0||pairs[i]===-2||pairs.indexOf(j)!==pairs.lastIndexOf(j)||
       !unique(left,i)||!unique(right,j)||pairs[i]!==j&&
       (pairs[i]!==-1||await locate(i)!==j))return false;
    return await equivalent(i,j);
  };
  return locate;
}
async function surfacePlans(a,b,rows,progress,signal){
  b.patches=new Map();
  const plans=await disconnected(a,b,rows.filter(r=>!r.brokenEdit),signal);
  await editorialPlans(a,b,rows,plans,progress,signal);
  const margin=marginCheck(a,b,progress,signal);
  await printOnly(a,b,rows,plans,progress,signal,margin);
  const ink=rows.filter(r=>r.strokes);
  if(ink.length===0)return plans;
  const blocked=(row,reason)=>plans.set(row,{status:"unsupported",reason,risks:[reason],choices:[]});
  if(b.signed){for(const r of ink)blocked(r,"ink_signed");return plans}
  for(const r of ink)blocked(r,"ink_unmatched");
  if(a.failed.length||b.failed.length)return plans;
  try{
    const {left,right}=await sheetMap(a,b,progress,signal);
    const pairing=pairPages(a.core,left,right);
    b.sheetOrder=suggestedOrder(a,b,left,right,pairing);
    const settled=settledSheet(a,b,left,right,pairing,signal);
    const readInk=await inkReader(a);
    let remaining=96*1024*1024;
    for(const [ii,row] of ink.entries()){
      signal?.throwIfAborted();
      const i=row.page;
      progress?.(ii+1,ink.length,"pens");
      const scan=row.type==="Ink"?await penScan(a,i,b,left,right,pairing,progress,signal):undefined;
      if(scan===false)continue;
      const mount=row.type==="Ink"&&!scan?await mountedInk(a,i,b,left,right,pairing,signal):
        row.type==="Drawing"?await drawingPlacement(a,i,b,left,right,pairing,signal):null;
      if(mount===false){blocked(row,"ink_ambiguous");continue}
      let j=mount?.page??scan?.page??pairing[i];
      if(j===-1&&!mount&&!scan)j=await settled(i);
      if(j<0&&j!==-2)continue;
      // A shared form or writing pad is not a page ID. Offer verified
      // matching backgrounds but require the reader to choose every page.
      const possible=j>=0?[j]:right.flatMap((v,k)=>v===left[i]?[k]:[]);
      if(possible.length>80){blocked(row,"ink_ambiguous");continue}
      const targets=[];
      for(const page of possible){
        if(b.existing.some(m=>m.page===page&&sheetKind(m.type)===row.type)){blocked(row,"ink_present");continue}
        if(row.type==="FreeText"&&(a.pages[i].dynamic||b.pages[page].dynamic||b.outputUnavailable))continue;
        if(mount||scan||await proveSheet(a,i,b,page,signal)||
           j===page&&await settled.recheck(i,j))targets.push(page);
        else if(j===page&&await margin(row,i,j)){
          row.marginSource=true;
          targets.push(page);
        }
      }
      if(!targets.length)continue;
      try{
        const pens=[],refused=[];
        for(const pen of row.strokes){
          signal?.throwIfAborted();
          let data;
          try{data=await readInk(pen)}
          catch(error){
            signal?.throwIfAborted();
            // On an unchanged background a malformed, independent pen
            // need not discard the other pens. A scan transform, reply
            // chain or shared thread still demands the complete group.
            if(row.type!=="FreeText"&&(row.type!=="Ink"||mount||scan||
               row.strokes.some(t=>t.replyTo||t.replies?.length)))throw error;
            refused.push(pen);
            if(refused.length%40===0)await nextPaint();
            continue;
          }
          if(mount)data=(row.type==="Drawing"?carryDrawing:liftInk)(a.core,a.pages[i],b.pages[j],data,mount);
          if(scan&&!onPenSheet(a.pages[i],data))inkFail();
          remaining-=data.strokes.reduce((s,v)=>s+v.length*8,0)+(data.ap?.weight||0);
          if(remaining<0)inkFail();
          pens.push(data);
          if(pens.length%40===0)await nextPaint();
        }
        if(!pens.length)inkFail();
        if(refused.length){
          // A broken, clipped, or exotic appearance is local to one
          // annotation. Keep that set visible and separate, without changing
          // the indices of the other rows already sent to the text matcher.
          const leftBehind={...row,id:row.id+"-complex",strokes:refused};
          describeSheet(a,leftBehind);
          blocked(leftBehind,row.type==="Ink"?"ink_unsupported":"text_box_complex");rows.push(leftBehind);
          row.strokes=pens.map(t=>t.row);
          describeSheet(a,row);
        }
        row.pens=pens;
        row.pictureText=pens.filter(p=>p.ap?.raster).length;
        if(scan)row.inkImageProof=scan.source;
        const label=mount?.turn?"view_turn":mount?.matrix?row.type==="Drawing"?"mounted_drawing":"mounted_ink":"ink_sheet";
        if(mount?.matrix)row.inkPlacement=mount.matrix;
        if(mount?.turn)row.viewTurn=mount.turn;
        const choices=targets.map(k=>confirmedPlacement(a,b,row,k,label,row.labelText,
          mount?rectQuad(b.pages[k].view):row.quad).choices[0]);
        row.sparse=left[i].startsWith("sparse/");
        plans.set(row,j===-2||row.sparse?{status:"review",reason:"ink_choose",risks:["tie"],choices}:
          {status:"same",reason:label,risks:[],choices});
      }catch(e){
        signal?.throwIfAborted();blocked(row,row.type==="FreeText"?"text_box_complex":"ink_unsupported");
      }
    }
  }catch(e){
    signal?.throwIfAborted();
    for(const r of ink)if(!r.pens)blocked(r,"ink_unreadable");
  }
  return plans;
}
