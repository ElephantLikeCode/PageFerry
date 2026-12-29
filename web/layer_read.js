// Require a unique text owner in both directions. Source and destination
// can be arbitrarily reordered. Look up full strings, never hashes of
// fonts, particular documents, page numbers or drawing colour palettes.
function layerPages(left,right){
  const blocks=pages=>pages.map(p=>{
    if(p.dynamic||p.rotation||p.unit!==1||p.text.length<140||p.text.length>26000)return null;
    const clean=p.text.replace(/[^\p{L}\p{N}]/gu,"");
    if(clean.length<125)return null;
    const grams=new Set();
    for(let i=0;i+11<=clean.length;i++)grams.add(clean.slice(i,i+11));
    return grams.size>=90?{grams,clean}:null;
  });
  const a=blocks(left),b=blocks(right),hits=a.map(()=>[]),inv=b.map(()=>[]);
  for(const [i,s]of a.entries()){
    if(!s)continue;
    for(const [j,t]of b.entries()){
      if(!t)continue;
      const smaller=Math.min(s.grams.size,t.grams.size);
      const larger=Math.max(s.grams.size,t.grams.size);
      if(smaller<larger*.76)continue;
      let same=0;
      for(const v of s.grams)if(t.grams.has(v))same++;
      if(same<larger*.76)continue;
      hits[i].push([j,same/larger]);inv[j].push(i);
    }
  }
  return hits.map((matches,i)=>{
    if(matches.length!==1)return null;
    const [j,score]=matches[0];
    if(inv[j].length!==1||score<.96)return null;
    const s=a[i].clean,t=b[j].clean;
    // A changed name or single letter in an otherwise identical page
    // can reverse its meaning. Similarity only excludes competing pages.
    const signs=text=>text.replace(/(\p{L})-(?=\p{L})/gu,"$1").replace(/[^\p{N}+−=<>×÷≠±≈°%≥≤⁄∞￥€$£¥→←↔.,:/-]/gu,"");
    if(s!==t||signs(left[i].text)!==signs(right[j].text))return null;
    return {j,score,identical:left[i].text===right[j].text,spelling:s===t};
  });
}
async function anchorLayer(a,i,b,j){
  const p=a.pages[i],q=b.pages[j];
  if(p.view[0]||p.view[1]||q.view[0]||q.view[1]||p.view.some((v,k)=>Math.abs(v-q.view[k])>1.0)||
      b.existing.some(m=>m.page===j))return null;
  function positions(text){
    const t=new Map();
    for(let n=0;n+13<=text.length;n++){
      const key=text.slice(n,n+13);t.set(key,t.has(key)?-1:n);
    }
    return t;
  }
  const x=positions(p.text),y=positions(q.text);
  const l=await a.grid(i),r=await b.grid(j),pts=[];
  for(const [key,at]of x){
    const other=y.get(key);
    if(at<0||other===undefined||other<0)continue;
    pts.push(l[8*at],l[8*at+1],r[8*other],r[8*other+1]);
  }
  if(pts.length<Math.max(p.text.length,q.text.length)*1.28)return null;
  const evidence=JSON.parse(a.core.layerTranslation(new Float64Array(pts),p.view[2],p.view[3]));
  if(evidence.length!==3)return null;
  return evidence.slice(0,2).map(v=>Math.abs(v)<.005?0:v);
}
function overlayBounds(bag,view,shift){
  const box=bag.bounds.map((v,k)=>k<2?Math.max(0,v+shift[k%2]-1):Math.min(view[k],v+shift[k%2]+1));
  overlayCheck(box.every(Number.isFinite)&&box[2]-box[0]>=2&&box[3]-box[1]>=2);
  return box;
}
async function makeLayerCopy(b,rows,signal){
  const {lib}=await engine(),doc=await pdfForWriting(b.bytes);
  if(["OCProperties","AcroForm","NeedsRendering","Collection"].some(t=>doc.catalog.has(lib.PDFName.of(t))))
    throw Error("新版含有不能核实的图层或表单，不添加纸面笔迹。");
  const names=[];
  for(const item of rows){
    signal?.throwIfAborted();
    const tag=item.label;
    names.push(tag);
    pasteLayer(doc.context,item,doc,lib,tag,item.prepared);
  }
  const bytes=await serializeCopy(doc);
  return {bytes,names};
}
async function layerDocument(bytes,count){
  const {load}=await engine();
  const task=load(bytes,true);
  try{
    const doc=await task.promise;
    overlayCheck(doc.numPages===count);
    return {doc,count,destroy:()=>task.destroy().catch(()=>{})};
  }catch(e){await task.destroy().catch(()=>{});throw e}
}
// Repeated rendering of complex page art can vary outside an annotation.
// The fallback is available ONLY when the entire regenerated PDF has
// the exact preview digest. Compare every channel inside the complete
// stamp rectangle plus an outside rim. The stamp's /BBox and /Rect
// are the same and the appearance is clipped to this region.
async function sealStampPixels(book,item,pixels,size){
  const pg=await book.doc.getPage(item.page+1);
  const dim=pg.getViewport({scale:1});
  const view=pg.getViewport({scale:size/Math.max(dim.width,dim.height)});
  const w=Math.ceil(view.width),h=Math.ceil(view.height);
  if(view.rotation||w*h*4!==pixels.length||item.rect?.length!==4)return null;
  const [a,b,c,d]=view.convertToViewportRectangle(item.rect);
  if(![a,b,c,d].every(Number.isFinite)||c<=a||b<=d)return null;
  if(a<-.001||c>w+.001||d<-.001||b>h+.001)return null;
  const x=Math.max(0,Math.floor(a)-8),y=Math.max(0,Math.floor(d)-8);
  const end=Math.min(w,Math.ceil(c)+8),bottom=Math.min(h,Math.ceil(b)+8);
  if(x>=end||y>=bottom)return null;
  const stride=(end-x)*4;
  const block=new Uint8Array(stride*(bottom-y));
  for(let j=y;j<bottom;j++){
    const start=4*(j*w+x);
    block.set(pixels.subarray(start,start+stride),stride*(j-y));
  }
  const key=[item.page,...item.rect,size,w,h,x,y,end,bottom].join(",");
  return key+"@"+await fingerprint(block);
}
async function stampedCopy(job,saved,item,identical,signal){
  if(!identical||!item.clipProof||!job.appearanceBytes||job.info.unstable)return false;
  if(item.screenProof&&(!item.screenClip||item.screenProof!==job.checked?.get(item)||
     item.screenClip!==job.checkedClip?.get(item)))return false;
  for(const n of [item.baseSize??1040,item.reviewSize??1740]){
    signal?.throwIfAborted();
    const sample=await paperPixels(job.sample,item.page,n,true);
    const prior=await sealStampPixels(job.sample,item,sample,n);
    const ref=n===(item.baseSize??1040)?item.clipProof:item.screenClip;
    if(!prior||(ref&&ref!==prior))return false;
    for(let k=0;k<2;k++){
      signal?.throwIfAborted();
      const current=await paperPixels(saved,item.page,n,true);
      if(await sealStampPixels(saved,item,current,n)!==prior)return false;
      await nextPaint();
    }
  }
  return true;
}
async function compareLayer(job,oldClean,r,width,paired=null,alternate=null){
  const {a,b,sample}=job;
  const source=await a.doc.getPage(r.old+1),page=await b.doc.getPage(r.page+1);
  const size=page.getViewport({scale:1});
  const scale=width/Math.max(size.width,size.height);
  const dest=page.getViewport({scale});
  // Render the original pair in precisely the proposed coordinate
  // system including small differences in trim or baseline position.
  const original=source.getViewport({scale});
  original.width=dest.width;original.height=dest.height;
  original.transform=dest.transform.slice();
  original.transform[4]+=scale*r.shift[0];
  original.transform[5]-=scale*r.shift[1];
  const old=await paperPixels(a,r.old,width,false,original);
  const stripped=await paperPixels(oldClean,r.old,width,false,original);
  const target=await paperPixels(b,r.page,width,false,dest);
  if(r.bag.kind==="pencil"){
    overlayCheck(stripped.length===target.length);
    if(!stripped.every((v,i)=>v===target[i])){
      overlayCheck(alternate);
      if(!await alternate(r,width))return null;
    }
  }
  const preview=await paperPixels(sample,r.page,width,true,dest);
  // Removing even an unused transparency resource can subtly alter the
  // rasterizer's text antialiasing. The resource-free base must equal
  // the destination exactly above. To isolate the ink for a nested
  // form, use a second control without the same drawing instructions
  // but WITH the original resource table. It is never exported.
  const bare=r.bag.kind==="pencil"?await paperPixels(await paired(),r.old,width,false,original):stripped;
  const evidence=JSON.parse(a.core.layerEvidence(old,bare,target,preview));
  const fingerprinted=await fingerprint(preview);
  return {evidence,fingerprinted,clip:await sealStampPixels(sample,r,preview,width)};
}
function sameLayerInk(values){
  const [mae,area,agreement,share,ratio]=values;
  return values.length===5&&mae<=5.5&&area>0&&area<.28&&agreement>=.85&&share>=.8&&ratio>=.86&&ratio<=1.16;
}
async function layerStudy(oldFile,newFile,progress,signal){
  if(oldFile.size+newFile.size>108*1024*1024)throw Error("分离纸面笔迹时，两份 PDF 合计请控制在 108 MB 以内。");
  let a,b,sample,oldClean,background,control;
  const info={read:0,parts:0,refused:0,unpaired:0,unstable:0};
  const details=[];
  try{
    const {lib}=await engine();
    a=await createBook(oldFile,"old",(i,n)=>progress?.("old",i,n),signal,true);
    if(a.rows.length)throw Error("旧版含有独立批注，请使用普通核对。");
    b=await createBook(newFile,"new",(i,n)=>progress?.("new",i,n),signal,true);
    if(a.bytes.length===b.bytes.length&&a.bytes.every((v,i)=>v===b.bytes[i]))throw Error("两份 PDF 完全相同，请换成没有笔迹的新版。");
    if(a.count+b.count>300||a.failed.length||b.failed.length)
      throw Error("此入口需要两份可读的短文档，合计不超过 300 页。");
    if([...a.pages,...b.pages].reduce((s,p)=>s+p.text.length,0)>1000000)
      throw Error("文章过长，请分章处理。");
    const doc=await lib.PDFDocument.load(a.bytes,{throwOnInvalidObject:true,updateMetadata:false});
    if(signatureMarkers(doc,lib))throw Error("旧版带有数字签名标记，无法分离。");
    if(doc.getPageCount()!==a.count||["OCProperties","AcroForm","NeedsRendering","Collection"].some(t=>doc.catalog.has(lib.PDFName.of(t))))
      throw Error("旧版含有不能核实的图层或表单，未进行分离。");
    await checkOutputMode(b);
    if(b.signed||b.outputUnavailable)throw Error("新版有签名或写入限制，无法添加纸面笔迹。");
    const pairs=layerPages(a.pages,b.pages),reader=overlayReader(doc,lib,signal,a.core);
    let cleanDocument;
    const retained=new Map();
    const paired=async()=>{
      if(!background){
        for(const [page,resources]of retained)page.set(lib.PDFName.of("Resources"),resources);
        background=await layerDocument(await doc.save({addDefaultPage:false,useObjectStreams:false}),a.count);
      }
      return background;
    };
    const plans=[];
    const seen=new Map();
    let room=40*1024*1024;
    for(let i=0;i<a.count;i++){
      progress?.("drawing",i+1,a.count);
      signal?.throwIfAborted();
      const p=a.pages[i],pair=pairs[i];
      let bag;
      try{bag=await reader(i,p.view)}
      catch{signal?.throwIfAborted();info.refused++;continue}
      if(!bag)continue;
      info.read++;info.parts+=bag.parts;
      if(!pair){info.unpaired++;continue}
      const fixed=await anchorLayer(a,i,b,pair.j);
      if(!fixed){info.unpaired++;continue}
      try{
        const q=b.pages[pair.j];
        if(bag.kind==="pencil"){
          overlayCheck(pair.identical&&fixed.every(v=>v===0)&&p.view.every((v,k)=>v===q.view[k]));
          cleanDocument??=await pdfForWriting(b.bytes);
          await bag.prove(cleanDocument.getPage(pair.j).node);
          delete bag.prove;
        }
        const rect=overlayBounds(bag,q.view,fixed);
        const cost=bag.images.reduce((s,v)=>s+v.alpha.length+v.rgb.length,bag.recipe.length);
        room-=cost;
        overlayCheck(room>=0);
        const keys=[await fingerprint(new TextEncoder().encode(bag.recipe))];
        for(const v of bag.images)keys.push(await fingerprint(v.alpha),await fingerprint(v.rgb));
        const id=keys.join("|");
        seen.set(id,(seen.get(id)||0)+1);
        const node=doc.getPage(i).node;
        if(bag.kind==="pencil")retained.set(node,node.Resources());
        node.set(lib.PDFName.of("Contents"),bag.replace());
        delete bag.replace;
        plans.push({id,old:i,page:pair.j,label:nameFor(pair.j+1),prepared:pdfTime(),shift:fixed,bag,rect,view:p.view,identical:pair.identical,spelling:pair.spelling});
      }catch{signal?.throwIfAborted();info.refused++}
      await nextPaint();
    }
    signal?.throwIfAborted();
    // One repeated drawing can be a publisher's logo or footer. Do not
    // propose identical layers merely because their articles differ.
    const candidates=plans.filter(r=>seen.get(r.id)===1);
    info.unstable+=plans.length-candidates.length;
    const job={a,b,sample:null,rows:[],info,details,checked:new WeakMap(),checkedClip:new WeakMap()};
    if(candidates.length){
      progress?.("proof",0,candidates.length);
      const original=await doc.save({addDefaultPage:false,useObjectStreams:false});
      oldClean=await layerDocument(original,a.count);
      let tried=false;
      const prove=async()=>{
        if(!tried){
          tried=true;
          control=await penControl(lib,original,a.count,cleanDocument,candidates,signal);
        }
        return control;
      };
      const alternate=(r,width)=>verifyPenControl(prove,b,r,width,signal);
      const out=await makeLayerCopy(b,candidates,signal);
      job.appearanceBytes=await fingerprint(out.bytes);
      job.sample=sample=await layerDocument(out.bytes,b.count);
      for(const [k,item]of candidates.entries()){
        signal?.throwIfAborted();
        progress?.("proof",k+1,candidates.length);
        try{
          // Use a larger control for tiny text in nested figures. Keep
          // these exact two viewports from isolation through readback.
          item.baseSize=item.bag.kind==="pencil"?1440:1040;
          const result=await compareLayer(job,oldClean,item,item.baseSize,paired,alternate);
          if(!result){info.unstable++;continue}
          details.push({i:item.old,j:item.page,kind:item.bag.kind,omitted:!!item.bag.omitted,shift:item.shift,scores:result.evidence});
          if(!sameLayerInk(result.evidence)){info.unstable++;continue}
          if(item.bag.kind==="pencil"){
            // Choose a sharp preview scale whose page can be painted
            // twice identically. If it varies, try an independent scale.
            // A failed ink comparison is final at either size.
            for(const width of [2112,1792]){
              signal?.throwIfAborted();
              const second=await compareLayer(job,oldClean,item,width,paired,alternate);
              if(!second)continue;
              if(!sameLayerInk(second.evidence))break;
              if(second.fingerprinted!==await fingerprintPrint(sample,item.page,width,true))continue;
              item.reviewSize=width;break;
            }
            if(!item.reviewSize){info.unstable++;continue}
          }
          item.proof=result.fingerprinted;item.clipProof=result.clip;job.rows.push(item);
        }catch{signal?.throwIfAborted();info.unstable++}
      }
    }
    signal?.throwIfAborted();
    return job;
  }catch(error){await a?.destroy();await b?.destroy();await sample?.destroy();throw error}
  finally{await oldClean?.destroy();await background?.destroy();await control?.book.destroy()}
}
// A varying render can disagree with itself by an RGB level.
// Never apply a distance threshold. If the first exact readback fails,
// look for an exact match to the reviewed pixels. When the whole output
// is byte-identical to the preview, also allow *two* exact pairs of new
// renders at each size. A changed subset does not get that exception.
async function samePrintedCopy(job,saved,item,identical,signal){
  const ui=!!item.screenProof;
  const size=ui?(item.reviewSize??1740):(item.baseSize??1040);
  const expected=ui?item.screenProof:item.proof;
  const draw=(book,n)=>fingerprintPrint(book,item.page,n,true);
  if(await draw(saved,size)===expected)return true;
  signal?.throwIfAborted();
  if(ui){
    // Screen approval is never inferred from the test path or accepted
    // for a different preview, even with byte-identical rebuilds.
    if(item.screenProof!==job.checked?.get(item))return false;
    await nextPaint();
    if(await draw(saved,size)===expected)return true;
    // A selected subset can have different object numbers. With a
    // complex nested drawing, retry only for the exact approved pixels.
    // Never authorize a subset on the basis of a nearby or new image.
    if(!identical){
      if(item.bag?.kind!=="pencil")return false;
      for(let k=0;k<3;k++){
        signal?.throwIfAborted();
        await nextPaint();
        if(await draw(saved,size)===expected)return true;
      }
      return false;
    }
  }
  for(const n of [item.baseSize??1040,item.reviewSize??1740]){
    let match=0;
    const wanted=identical?2:1;
    for(let k=0;k<(identical?5:1);k++){
      signal?.throwIfAborted();
      await nextPaint();
      const [x,y]=k%2===0?[job.sample,saved]:[saved,job.sample];
      const a=await draw(x,n);
      const b=await draw(y,n);
      match=a===b?match+1:0;
      if(match===wanted)break;
    }
    if(match!==wanted)return false;
  }
  return true;
}
async function writeLayers(job,rows,signal){
  if(!rows.length||new Set(rows).size!==rows.length||rows.some(r=>!job.rows.includes(r)))throw Error("请先核对要保留的页。");
  const {bytes,names}=await makeLayerCopy(job.b,rows,signal);
  const identical=job.appearanceBytes===await fingerprint(bytes);
  const saved=await layerDocument(bytes,job.b.count);
  try{
    // The final PDF is built again from the pristine target. Never
    // remove rejected marks from the preview and export that file.
    for(const [k,item]of rows.entries()){
      signal?.throwIfAborted();
      const page=await saved.doc.getPage(item.page+1);
      const list=(await page.getAnnotations({intent:"any"})).filter(n=>!skipTypes.has(n.subtype));
      if(list.length!==1||list[0].subtype!=="Stamp"||!list[0].hasAppearance||list[0].pfName!==names[k])
        throw Error("副本中的图章记录未通过回读。");
      if(item.screenProof&&item.screenProof!==job.checked?.get(item))throw Error("请重新核对这页的笔迹。");
      if(!await samePrintedCopy(job,saved,item,identical,signal)&&
         !await stampedCopy(job,saved,item,identical,signal))
        throw Error("副本和预览不完全一致。请在“合上笔迹”重新核对。");
    }
    return bytes;
  }finally{await saved.destroy()}
}
