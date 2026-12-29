// Probe the frame only when the ordinary sheet proof failed to find a
// text owner. The source/target streams must still pass mountProgram.
// No scan is OCRed, no page is imported, and no byte from the old page
// graphics becomes a command in the delivered file.
let plateModule;
async function plateCore(){
  return plateModule??=(async()=>{
    const url=jsURL(await resource("plate"));
    try{return await import(url)}finally{URL.revokeObjectURL(url)}
  })();
}
const inventoryForPlate=new WeakMap();
function plateEligible(a,i,b){
  const p=a.pages[i];
  return !a.failed.length&&!b.failed.length&&!b.signed&&!b.outputUnavailable&&
    a.count+b.count<=160&&p&&p.unit===1&&!p.rotation&&!p.dynamic&&!a.inkStamps.has(i)&&
    !p.uncertain.length&&a.bytes.length+b.bytes.length<=60*1024*1024;
}
async function plateInventory(lib,book,signal){
  if(inventoryForPlate.has(book))return inventoryForPlate.get(book);
  const run=async()=>{
    const doc=await(book.programSource??=lib.PDFDocument.load(book.bytes,
      {updateMetadata:false,throwOnInvalidObject:true}));
    if(doc.getPageCount()!==book.count)return;
    const {PDFName:Name,PDFDict:Dict,PDFRawStream:Stream,PDFNumber:Num}=lib;
    const get=(o,k)=>o.lookup(Name.of(k)),images=new Map(),seen=new WeakMap();
    const counts=[],planes=new Float64Array(book.count*1024);
    let count=0,remaining=72*1024*1024;
    for(const [page,p]of book.pages.entries()){
      signal?.throwIfAborted();
      if(p.scanGrid?.length!==1024||p.dynamic)return;
      planes.set(p.scanGrid,page*1024);
      const keys=[];
      counts.push(keys);
      // Index nested images too. A second instance in a different
      // wrapper is a rival, even if it carries a new heading.
      const visit=async(d,n)=>{
        if(!d)return;
        mountAssert(d instanceof Dict&&n<10&&++count<=1400);
        const x=get(d,"XObject");
        if(!x)return;
        mountAssert(x instanceof Dict&&x.keys().length<=192);
        for(const k of x.keys()){
          mountAssert(++count<=2600);
          const obj=x.lookup(k);
          mountAssert(obj instanceof Stream);
          const type=get(obj.dict,"Subtype");
          if(type===Name.of("Form")){
            await visit(get(obj.dict,"Resources"),n+1);
          }else if(type===Name.of("Image")){
            const w=get(obj.dict,"Width"),h=get(obj.dict,"Height");
            mountAssert(w instanceof Num&&h instanceof Num);
            if(w.asNumber()<160||h.asNumber()<160)continue;
            if(!seen.has(obj)){
              remaining-=obj.contents.length;
              mountAssert(remaining>=0);
              seen.set(obj,await fingerprint(obj.contents));
            }
            const id=seen.get(obj);
            if(!images.has(id))images.set(id,[]);
            images.get(id).push(page);
            keys.push(id);
          }else return mountAssert(false);
        }
      };
      await visit(doc.getPage(page).node.Resources(),0);
    }
    return {doc,images,planes,counts};
  };
  const promise=run().catch(()=>{signal?.throwIfAborted();return null});
  inventoryForPlate.set(book,promise);
  return promise;
}
async function platePhoto(lib,doc,i,w,h){
  const {PDFName:Name,PDFDict:Dict,PDFRawStream:Stream,PDFNumber:Num}=lib;
  const get=(a,k)=>a.lookup(Name.of(k));
  const node=doc.getPage(i).node,d=node.Resources();
  if(!(d instanceof Dict)||d.keys().some(k=>!["XObject","ProcSet"].includes(k.decodeText())))return false;
  const images=get(d,"XObject");
  if(!(images instanceof Dict)||images.keys().length!==1)return false;
  const [tag]=images.keys(),im=images.lookup(tag);
  if(!(im instanceof Stream)||!/^\/[A-Za-z0-9._-]{1,70}$/.test(tag.toString())||
      im.contents.length>16*1024*1024||im.contents.length<192)return false;
  const def=im.dict;
  const num=k=>get(def,k)instanceof Num?get(def,k).asNumber():NaN;
  const cs=get(def,"ColorSpace");
  let measured=["DeviceGray","DeviceRGB"].some(k=>cs===Name.of(k));
  if(cs instanceof lib.PDFArray&&cs.size()===2&&cs.lookup(0)===Name.of("ICCBased")){
    const profile=cs.lookup(1);
    measured=profile instanceof Stream&&profile.contents.length<=3*1024*1024&&
      [1,3].includes(get(profile.dict,"N")?.asNumber());
  }
  if(def.has(Name.of("DecodeParms"))){
    const opts=get(def,"DecodeParms");
    if(get(def,"Filter")!==Name.of("FlateDecode")||!(opts instanceof Dict)||opts.keys().length)return false;
  }
  if(!measured||def.keys().some(k=>!["Type","Subtype","Width","Height","Name","ColorSpace","BitsPerComponent","Length","Filter","DecodeParms"].includes(k.decodeText()))||
     get(def,"Type")!==Name.of("XObject")||get(def,"Subtype")!==Name.of("Image")||
     !["DCTDecode","FlateDecode"].some(k=>get(def,"Filter")===Name.of(k))||
     num("BitsPerComponent")!==8||num("Length")!==im.contents.length)return false;
  const iw=num("Width"),ih=num("Height");
  return [iw,ih].every(k=>Number.isInteger(k)&&k>=320&&k<=8192)&&iw*ih<=16777216&&
    Math.abs(iw*h/(ih*w)-1)<.02?tag.toString():false;
}
function oneImage(body,tag,w,h){
  if(body.length>300||!/^[\t\n\r\f -~]+$/.test(body))return false;
  const z=body.split(/\s+/u);
  if(!(z.length===11&&z[0]==="q"&&z[7]==="cm"&&z[8]===tag&&z[9]==="Do"&&z[10]==="Q"))return false;
  return z.slice(1,7).every((v,n)=>/^-?(?:\d{1,6}(?:\.\d{0,10})?|\.\d{1,10})$/.test(v)&&
    Math.abs(Number(v)-[w,0,0,h,0,0][n])<.001);
}
async function plateOwner(a,i,b,signal){
  if(!plateEligible(a,i,b))return;
  const p=a.pages[i],image=!p.text&&!p.raw;
  if(!image&&(p.text.length<128||p.text.length>40000||p.lines.length<4))return;
  let j=-1,tag=null;
  if(!image){
    // Only a candidate search. No editing of the real text extraction.
    const n=48,start=p.text.slice(0,n),finish=p.text.slice(-n);
    if(start===finish||new Set(start+finish).size<14)return;
    const has=q=>q.text.startsWith(start)&&q.text.endsWith(finish);
    if(a.pages.filter(has).length!==1)return;
    const targets=b.pages.flatMap((q,k)=>has(q)?[k]:[]);
    if(targets.length!==1)return;
    j=targets[0];
    const z=b.pages[j];
    if(z.text.length<=p.text.length||z.text.length>p.text.length*1.25||z.lines.length!==p.lines.length)return;
  }
  const {left,right}=await sheetMap(a,b,null,signal);
  const unique=(slots,t)=>slots[t]?.startsWith("full/")&&slots.indexOf(slots[t])===slots.lastIndexOf(slots[t]);
  if(!unique(left,i))return;
  const pairing=pairPages(a.core,left,right);
  if(pairing[i]!==-1)return;
  if(image){
    const {lib}=await engine();
    const u=await plateInventory(lib,a,signal),v=await plateInventory(lib,b,signal);
    if(!u||!v||u.counts[i].length!==1)return;
    const key=u.counts[i][0];
    if(u.images.get(key)?.length!==1||v.images.get(key)?.length!==1)return;
    j=v.images.get(key)[0];
    if(v.counts[j].length!==1||b.pages[j].text||b.pages[j].raw)return;
    tag=await platePhoto(lib,u.doc,i,p.view[2],p.view[3]);
    if(!tag)return;
    const core=await plateCore();
    if(!core.isolatedBackground(u.planes,i)||!core.isolatedBackground(v.planes,j))return;
    const old=await plateContent(a,u,signal),next=await plateContent(b,v,signal);
    if(!old||!next||!core.isolatedBackground(old,i)||!core.isolatedBackground(next,j))return;
  }
  const q=b.pages[j];
  if(!unique(right,j)||pairing.includes(j)||q.unit!==1||q.rotation||q.dynamic||q.uncertain.length||
     b.inkStamps.has(j)||b.existing.some(m=>m.page===j))return;
  const trace=await mountProgram(a,i,b,j,signal,false,true,{tag});
  if(!trace?.matrix)return;
  trace.checkBoth=true;
  const clean={...trace,shapes:[],spelling:null};
  if(!await mountedPrint(a,i,a,i,clean,signal)||!await mountedPrint(a,i,b,j,trace,signal))return;
  return {page:j,matrix:trace.matrix,verified:true,retained:trace.retained,background:image};
}
async function plateGeometry(a,i,b,j,params,size,chain,body){
  const api=await plateCore();
  const matrix=JSON.parse(api.frameOf(size,chain));
  if(matrix.length!==3)return [];
  if(params.tag){
    if(!oneImage(body,params.tag,size[0],size[1]))return [];
    return matrix;
  }
  const p=a.pages[i],q=b.pages[j],before=await a.grid(i),after=await b.grid(j);
  const slots=JSON.parse(api.keptGlyphs(size,chain,before,after));
  if(slots.length!==p.text.length||p.lines.some((v,n)=>slots[v]!==q.lines[n]))return [];
  const trimmed=new Float64Array(before.length);
  for(const [k,t] of slots.entries()){
    if(p.text[k]!==q.text[t]||p.raw[p.offsets[k]]!==q.raw[q.offsets[t]])return [];
    trimmed.set(after.subarray(t*8,t*8+8),k*8);
  }
  const verified=JSON.parse(a.core.mountedSheet(size,chain,before,trimmed));
  if(verified.length!==3||!identicalArray(matrix,verified))return [];
  params.retained=slots;
  return matrix;
}
async function preservedHeading(a,row,b,to,signal){
  const from=row.from;
  if(!from||!to||!row.anchored||row.issue||row.brokenEdit||row.strokes||row.patch||row.replyTo||
     row.replies?.length||row.components||!SUPPORTED.includes(row.type)||!safeQuad(row.quad)||
     to.tail||to.parts||to.pin||from.parts||from.tail||to.end-to.start!==from.end-from.start)return false;
  try{
    const place=await sheetRoute(a,from.page,b,signal);
    if(!place?.verified||place.page!==to.page||!place.retained||
        place.retained[from.start]!==to.start||place.retained[from.end-1]!==to.end-1||
        clipText(a,from)!==clipText(b,to))return false;
    const moved=projectSheet(a,a.pages[from.page],b.pages[to.page],row.quad,place);
    if(!moved||!checkQuads(b,to,moved)||!inBounds(b.pages[to.page],moved))return false;
    for(const [book,range,shape]of [[a,from,row.quad],[b,to,moved]]){
      const s=JSON.parse(book.core.selectGlyphs(await book.grid(range.page),new Float64Array(shape)));
      if(!s.used||s.holes||s.missed||s.start!==range.start||s.end!==range.end)return false;
    }
    row.transformedQuad={key:spanKey(to),q:moved};
    return true;
  }catch{signal?.throwIfAborted();return false}
}

// Match an assembled packet against itself first. If an unscaled
// sheet also appears inside a smaller Form, the ordinary same-page
// decision alone is insufficient to pick the reader's copy.
async function plateDuplicate(a,i,b,j,signal){
  if(j<0||!plateEligible(a,i,b))return false;
  const p=a.pages[i];
  if(p.text||p.raw||a.count+b.count>160)return false;
  try{
    const {lib}=await engine();
    const u=await plateInventory(lib,a,signal);
    if(!u||u.counts[i].length!==1||!await platePhoto(lib,u.doc,i,p.view[2],p.view[3]))return false;
    const v=await plateInventory(lib,b,signal);
    if(!v)return false;
    const key=u.counts[i][0],indices=v.images.get(key)||[];
    if(!indices.includes(j))return false;
    if(indices.some(k=>k!==j))return true;
    if(!v.counts.some((list,k)=>k!==j&&list.length&&!equalView(b.pages[k],b.pages[j])))return false;
    const planes=await plateContent(b,v,signal);
    return !!planes&&!(await plateCore()).isolatedBackground(planes,j);
  }catch{signal?.throwIfAborted();return false}
}

// Compare the inked portions of two miniatures, independent of the
// white border produced by print-to-PDF. This is an extra rejection
// test only. Matching these samples can never nominate a page.
async function plateContent(book,inventory,signal){
  return inventory.extent??=(async()=>{
    const bins=new Float64Array(1024*book.count);
    for(const [index,pg]of book.pages.entries()){
      if(!inventory.counts[index].length)continue;
      signal?.throwIfAborted();
      const page=await book.doc.getPage(index+1);
      const box=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:387/Math.max(box.width,box.height)});
      const data=await paperPixels(book,index,387,false,viewport);
      const w=Math.ceil(viewport.width),h=Math.ceil(viewport.height);
      if(w*h*4!==data.length)return;
      let x0=w,y0=h,x1=0,y1=0;
      for(let y=0;y<h;y++){
        for(let x=0;x<w;x++){
          const k=4*(y*w+x);
          if(data[k]+data[k+1]+data[k+2]>=624)continue;
          x0=Math.min(x0,x);x1=Math.max(x1,x);
          y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
      }
      const dx=x1+1-x0,dy=y1+1-y0;
      if(dx<40||dy<40)continue;
      const cropped=new Uint8Array(dx*dy*4);
      for(let y=0;y<dy;y++){
        const i=4*(w*(y+y0)+x0);
        cropped.set(data.subarray(i,i+4*dx),4*dx*y);
      }
      bins.set(scanGrid(cropped,dx,dy),index*1024);
    }
    return bins;
  })();
}
// Some producers attach an unpainted /CL to plain FreeText even when
// no /IT or /LE is set. Require the characteristic page corner and the
// endpoint on the box. Retain both points, including the corner.
function implicitLeader(p,pen){
  const s=pen.shape,x=s.CL;
  if(!x)return true;
  if(x.length!==4||s.IT||s.LE||x[0]!==0||x[1]!==p.view[3])return false;
  const [l,b,r,t]=pen.rect;
  return x[2]>=l&&x[2]<=r&&x[3]>=b&&x[3]<=t&&
    Math.min(x[2]-l,r-x[2],x[3]-b,t-x[3])<=.001;
}
