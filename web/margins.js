// A stamp missing from a new edition can cover changed figures or a
// signature. Never extract or transfer the stamp. Allow separate marks
// only if it is one small, isolated, visible image in unused side space.
// The underlying pages still have to match, including their operators.
function marginCheck(a,b,progress,signal){
  const none=async()=>null;
  if(a.inkStamps?.size===0||a.failed.length||b.failed.length||b.signed||b.outputUnavailable||
     a.count+b.count>360||a.bytes.length+b.bytes.length>72*1024*1024)return none;
  const ready=new Map();
  const safety=12;
  function box(item){
    if(!item||!safeQuad(item.quad))return null;
    const [l,d,r,u]=viewportBounds(item.quad);
    return [l,d,r,u].every(Number.isFinite)&&l<r&&d<u?[l,d,r,u]:null;
  }
  const clear=([x,y,X,Y],rect,gap)=>{
    const [l,d,r,u]=rect;
    return x>r+gap||l>X+gap||y>u+gap||d>Y+gap;
  };
  // Do not forward any resource. This proves only that the stamped
  // margin has a single, passive appearance in the source.
  async function staticImage(lib,doc,i,s,rect){
    const {PDFName:N,PDFDict:D,PDFArray:A,PDFRef:R,PDFRawStream:S}=lib;
    const get=(d,k)=>d.lookup(N.of(k));
    const name=(d,k)=>get(d,k)?.decodeText?.();
    const num=(d,k)=>get(d,k)?.asNumber?.();
    const vec=(d,k)=>{
      const a=get(d,k);
      return a instanceof A&&a.size()===4?Array.from({length:4},(_,i)=>a.lookup(i)?.asNumber?.()):[];
    };
    const hasOnly=(d,ok)=>{
      const fields=new Set(ok.split(" "));
      return d instanceof D&&d.keys().every(key=>fields.has(key.decodeText()));
    };
    const annots=get(doc.getPage(i).node,"Annots");
    if(!(annots instanceof A)||annots.size()>600)return false;
    let stamp=null;
    for(let n=0;n<annots.size();n++){
      const item=annots.lookup(n);
      if(!(item instanceof D))return false;
      if(name(item,"Subtype")!=="Stamp")continue;
      const ref=annots.get(n);
      if(stamp||!(ref instanceof R)||ref.objectNumber+"R"+(ref.generationNumber||"")!==s.id)return false;
      stamp=item;
    }
    if(!hasOnly(stamp,"Type Subtype Rect AP Name F NM M T P Page Subj CreationDate TrnCustomData")||
       num(stamp,"F")!==4||!identicalArray(rect,vec(stamp,"Rect")))return false;
    const owner=stamp.get(N.of("P"));
    if(owner!==undefined&&(!(owner instanceof R)||owner!==doc.getPage(i).ref))return false;
    const labelText=name(stamp,"Name")||"";
    if(/sign|certif|confidential|approv|restrict|secret|seal|签|章|密/iu.test(labelText))return false;
    const ap=get(stamp,"AP");
    if(!hasOnly(ap,"N"))return false;
    const form=get(ap,"N");
    if(!(form instanceof S)||!hasOnly(form.dict,"Type Subtype FormType BBox Resources Filter Length")||
       name(form.dict,"Subtype")!=="Form"||(num(form.dict,"FormType")??1)!==1)return false;
    const [x,y,w,h]=vec(form.dict,"BBox");
    if(x!==0||y!==0||![w,h].every(n=>Number.isSafeInteger(n)&&n>=4&&n<=2048)||
       w*h>262144||Math.abs(w*(rect[3]-rect[1])/(h*(rect[2]-rect[0]))-1)>.04)return false;
    const res=get(form.dict,"Resources");
    if(!hasOnly(res,"XObject ProcSet"))return false;
    const xs=get(res,"XObject");
    if(!(xs instanceof D)||xs.keys().length!==1)return false;
    const [key]=xs.keys(),label=key.decodeText(),image=xs.lookup(key);
    if(!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(label)||!(image instanceof S)||
       !hasOnly(image.dict,"Type Subtype Width Height BitsPerComponent ColorSpace Length Filter SMask HRes VRes")||
       name(image.dict,"Subtype")!=="Image"||name(image.dict,"Filter")!=="FlateDecode"||
       ![1,2,4,8].includes(num(image.dict,"BitsPerComponent"))||
       num(image.dict,"Width")!==w||num(image.dict,"Height")!==h)return false;
    const space=get(image.dict,"ColorSpace");
    const solid=v=>v instanceof N&&["DeviceRGB","DeviceGray","DeviceCMYK"].includes(v.decodeText());
    if(!solid(space)&&(!(space instanceof A)||space.size()!==4||
       space.lookup(0)?.decodeText?.()!=="Indexed"||!solid(space.lookup(1))))return false;
    const mask=get(image.dict,"SMask");
    if(mask&&(!(mask instanceof S)||!hasOnly(mask.dict,"Type Subtype Width Height BitsPerComponent ColorSpace Filter Length HRes VRes")||
       name(mask.dict,"Subtype")!=="Image"||num(mask.dict,"Width")!==w||num(mask.dict,"Height")!==h||
       ![1,2,4,8].includes(num(mask.dict,"BitsPerComponent"))||name(mask.dict,"ColorSpace")!=="DeviceGray"||name(mask.dict,"Filter")!=="FlateDecode"))return false;
    const bytes=await overlayInflate(form,lib,320);
    if(!bytes.every(x=>x<127&&(x>=32||x===13||x===10||x===9)))return false;
    const op=String.fromCharCode(...bytes).trim().split(/\s+/u).join(" ");
    const body=w+" 0 0 "+h+" 0 0 cm /"+label+" Do";
    return op===body||op==="q "+body+" Q";
  }
  async function unchanged(i,j,rect,width){
    signal?.throwIfAborted();
    const [l,d,r,u]=rect;
    const [,,w,h]=a.pages[i].view;
    const scale=width/Math.max(w,h);
    const nx=Math.ceil(w*scale),ny=Math.ceil(h*scale);
    const src=await paperPixels(a,i,width);
    const dst=await paperPixels(b,j,width);
    const painted=await paperPixels(a,i,width,true);
    const after=await paperPixels(b,j,width,true);
    if(![src,dst,painted,after].every(x=>x.length===nx*ny*4))return false;
    const x0=Math.floor(l*scale)-2,x1=Math.ceil(r*scale)+2;
    const y0=Math.floor((h-u)*scale)-2,y1=Math.ceil((h-d)*scale)+2;
    let visible=0;
    const old=new Uint32Array(src.buffer,src.byteOffset,src.length/4);
    const fresh=new Uint32Array(dst.buffer,dst.byteOffset,dst.length/4);
    const ink=new Uint32Array(painted.buffer,painted.byteOffset,painted.length/4);
    const other=new Uint32Array(after.buffer,after.byteOffset,after.length/4);
    for(let k=0;k<old.length;k++){
      if(old[k]!==fresh[k]||other[k]!==fresh[k])return false;
      if(old[k]===ink[k])continue;
      const x=k%nx,y=Math.floor(k/nx);
      if(x<x0||x>=x1||y<y0||y>=y1)return false;
      visible++;
    }
    if(visible<8)return false;
    for(let y=Math.max(0,y0);y<Math.min(ny,y1);y++)
      for(let x=Math.max(0,x0);x<Math.min(nx,x1);x++)
        if(old[y*nx+x]!==0xffffffff)return false;
    return true;
  }
  async function verify(i,j){
    const p=a.pages[i],q=b.pages[j];
    if(!p||!q||p.rotation||q.rotation||p.unit!==1||q.unit!==1||p.dynamic||q.dynamic||
       p.view[0]!==0||p.view[1]!==0||!identicalArray(p.view,q.view)||p.text.length<160||
       b.existing.some(x=>x.page===j)||b.inkStamps.has(j))return null;
    const stamps=a.rows.filter(v=>v.page===i&&v.type==="Stamp");
    if(stamps.length!==1)return null;
    const [s]=stamps,rect=box(s);
    if(!rect||s.body||s.replyTo||s.replies.length||a.rows.some(r=>r.replyTo===s.id))return null;
    const [l,d,r,u]=rect,[,,w,h]=p.view;
    if(l<2||r>w-2||d<2||u>h-2||r>w*.2&&l<w*.8||u-d>h*.12||(u-d)*(r-l)>w*h*.015)return null;
    const {left,right}=await sheetMap(a,b,progress,signal);
    if(left[i]!==right[j]||pairPages(a.core,left,right)[i]!==j||
       drawingOwner(a,i,b,left,right,true)!==j||!identicalArray(await a.grid(i),await b.grid(j)))return null;
    const {lib}=await engine();
    const open=book=>book.programSource??=lib.PDFDocument.load(book.bytes,
      {updateMetadata:false,throwOnInvalidObject:true});
    const src=await open(a),dst=await open(b);
    if(src.getPageCount()!==a.count||dst.getPageCount()!==b.count||
       (a.marginSignature??=signatureMarkers(src,lib))||!await staticImage(lib,src,i,s,rect)||
       !samePageProgram(lib,src,i,dst,j,null,null,null,false,false,true))return null;
    for(const width of [1024,1664])if(!await unchanged(i,j,rect,width))return null;
    return rect;
  }
  return async (row,i,j)=>{
    if(!a.inkStamps.has(i)||j<0||row.replyTo||row.replies.length)return false;
    const key=i+"/"+j;
    if(!ready.has(key))ready.set(key,verify(i,j).catch(()=>{signal?.throwIfAborted();return null}));
    const margin=await ready.get(key);
    if(!margin)return false;
    return (row.strokes||[row]).every(p=>{
      if(p.replyTo||p.replies.length||p.page!==i)return false;
      const rect=box(p);
      return rect&&clear(rect,margin,safety);
    });
  };
}
