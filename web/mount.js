// Detect a document printed at a different size or placed in a wider
// sheet. A matching quote can nominate a sheet but cannot move any ink.
// Work only with one unchanged paint program, one chain of unclipped,
// uniformly scaled forms and one verifiable owner in each document.
function mountedPair(a,i,b,left,right){
  const p=a.pages[i];
  if(p.rotation||p.unit!==1||p.dynamic||p.uncertain.length||!left[i]?.startsWith("full/")||
     p.text.length<40||p.text.length>50000||p.lines.length<3||new Set(p.text).size<12||
     a.inkStamps.has(i)||a.failed.length||b.failed.length||b.outputUnavailable||
     a.count+b.count>640||a.bytes.length+b.bytes.length>96*1024*1024)return -1;
  const j=b.pages.findIndex(z=>z.text===p.text&&z.raw===p.raw);
  if(j<0||!right[j]?.startsWith("full/")||b.existing.some(r=>r.page===j))return -1;
  const q=b.pages[j];
  if(q.rotation||q.dynamic||q.uncertain.length||q.unit!==1||
     !identicalArray(p.lines,q.lines)||!identicalArray(p.offsets,q.offsets))return -1;
  // A duplicated sheet can include a new heading, a single altered
  // number, different colours, or a slightly different page counter.
  // Let a close competitor veto the otherwise exact placement.
  const size=Math.min(40,Math.floor(p.text.length/5));
  const words=Array.from({length:5},(_,h)=>{
    const k=Math.floor(h*(p.text.length-size)/4);
    return p.text.slice(k,k+size);
  });
  if(new Set(words).size<4)return -1;
  for(const [book,target]of [[a,i],[b,j]]){
    for(const [k,page]of book.pages.entries()){
      if(k===target)continue;
      let hits=0;
      for(const t of words)if(page.text.includes(t)&&++hits>=3)return -1;
    }
  }
  return j;
}
const mountAssert=ok=>{if(!ok)throw Error("无法验证整页缩放。")};
async function mountProgram(a,i,b,j,signal,drawing=false){
  const {lib}=await engine();
  const {PDFName:Name,PDFDict:Dict,PDFRawStream:Stream,PDFArray:Arr,PDFNumber:Num}=lib;
  const name=k=>Name.of(k),get=(d,k)=>d.lookup(name(k)),has=(d,k)=>d.has(name(k));
  const open=book=>book.programSource??=lib.PDFDocument.load(book.bytes,
    {updateMetadata:false,throwOnInvalidObject:true});
  const src=await open(a),dst=await open(b);
  signal?.throwIfAborted();
  mountAssert(src.getPageCount()===a.count&&dst.getPageCount()===b.count);
  const list=(v,n)=>{
    mountAssert(v instanceof Arr&&v.size()===n);
    return Array.from({length:n},(_,j)=>v.lookup(j,Num).asNumber());
  };
  const page=(book,doc,index)=>{
    const p=book.pages[index],node=doc.getPage(index).node;
    const [l,d,w,h]=p.view;
    mountAssert(l===0&&d===0&&w>0&&h>0&&w<=4800&&h<=4800);
    for(const s of ["MediaBox","CropBox"]){
      const attr=node.getInheritableAttribute(name(s));
      if(!attr&&s==="CropBox")continue;
      mountAssert(identicalArray(list(doc.context.lookup(attr),4),p.view));
    }
    mountAssert(!["Group","AA","UserUnit","VP","PresSteps","Dur","Trans","SeparationInfo","BoxColorInfo",
      "Thumb","B","PieceInfo","BleedBox","ArtBox","TrimBox"].some(k=>has(node,k)));
    return {node,w,h};
  };
  const p=page(a,src,i),q=page(b,dst,j);
  // Keep byte values intact, including binary strings in PDF text.
  const copy=buf=>{
    let s="";
    for(let k=0;k<buf.length;k+=8192)s+=String.fromCharCode(...buf.subarray(k,k+8192));
    return s;
  };
  const whitespace=/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g;
  const trim=s=>s.replace(whitespace,"");
  let budget=8*1024*1024;
  const bytes=async st=>{
    mountAssert(st instanceof Stream&&budget>0);
    const buf=await overlayInflate(st,lib,Math.min(budget,2*1024*1024));
    budget-=buf.length;
    return copy(buf);
  };
  const contents=async node=>{
    const obj=get(node,"Contents"),items=[];
    if(obj instanceof Arr){
      mountAssert(obj.size()>=1&&obj.size()<=128);
      for(let k=0;k<obj.size();k++)items.push(obj.lookup(k));
    }else items.push(obj);
    const plain=[];
    for(const st of items){
      mountAssert(st instanceof Stream&&st.dict.keys().every(k=>k===name("Length")||k===name("Filter")));
      plain.push(await bytes(st));
    }
    // MuPDF joins array entries with a space. Only allow multiple
    // original streams separated at an already delimited boundary.
    for(let k=1;k<plain.length;k++){
      mountAssert(/(?:^|[\t\n\r ])Q[\n\r][\n\r\t ]*$/u.test(plain[k-1])&&
        /^[\t\n\r ]*q[\n\r\t ]/u.test(plain[k]));
    }
    return trim(plain.join(" "));
  };
  const old=await contents(p.node);
  let body=await contents(q.node),resources=q.node.Resources();
  mountAssert(old.length>12&&p.node.Resources()instanceof Dict&&binaryGlyphs(old));
  const frames=[],identity=[1,0,0,1,0,0],outside=[-12000,-12000,12000,12000];
  const matrix=t=>t.map(overlayNumber);
  const shapes=[];
  const weight=(tok,material)=>{
    frames.push(...tok,...material);
    shapes.push({move:tok,clip:material===outside?null:material});
  };
  const seen=new Set();
  for(;;){
    if(body===old)break;
    mountAssert(frames.length<=90&&resources instanceof Dict);
    // Direct translation or scaling around the complete *unaltered*
    // source stream. Only accept PDF save, matrix, paint and restore.
    if(body.length>old.length&&body.length-old.length<=192){
      const m=body.match(/^q\s+([0-9. \n\r\t-]{11,152})\s+cm\s+/u);
      if(m){
        const args=m[1].trim().split(/\s+/u);
        const inner=body.slice(m[0].length);
        if(args.length===6&&inner.startsWith(old)&&/^\s+Q$/u.test(inner.slice(old.length))){
          weight(matrix(args),outside);break;
        }
      }
    }
    // The only other wrapper is one form painted exactly once.
    mountAssert(body.length<=512&&/^[\t\n\r\f -~]+$/u.test(body));
    const t=body.split(/\s+/u);
    const restore=t[0]==="q";
    if(restore){t.shift();mountAssert(t.pop()==="Q")}
    while(t.length>=9&&t[6]==="cm"){
      const a=matrix(t.splice(0,6));t.shift();weight(a,outside);
      mountAssert(frames.length<=100);
    }
    mountAssert(t.length===2&&/^\/[A-Za-z0-9_.-]{1,70}$/u.test(t[0])&&t[1]==="Do");
    const objects=get(resources,"XObject");
    mountAssert(objects instanceof Dict&&objects.keys().length===1&&resources.keys().every(k=>
      k===name("XObject")||k===name("ProcSet")));
    const form=get(objects,t[0].slice(1));
    mountAssert(form instanceof Stream&&!seen.has(form));seen.add(form);
    const d=form.dict;
    mountAssert(d.keys().every(k=>["Subtype","Type","FormType","Filter","Length","BBox","Matrix","Resources"].includes(k.toString().slice(1)))&&
      get(d,"Type")===name("XObject")&&get(d,"Subtype")===name("Form")&&
      (!has(d,"FormType")||get(d,"FormType").asNumber()===1));
    weight(has(d,"Matrix")?list(get(d,"Matrix"),6):identity,list(get(d,"BBox"),4));
    body=trim(await bytes(form));resources=get(d,"Resources");
  }
  const spelling=drawing?new Map():null;
  mountAssert(resources instanceof Dict&&frames.length>0&&
    samePageProgram(lib,src,i,dst,j,null,null,resources,false,spelling));
  const result=JSON.parse(a.core.mountedSheet(new Float64Array([p.w,p.h,q.w,q.h]),
    new Float64Array(frames),await a.grid(i),await b.grid(j)));
  mountAssert(result.length===3&&result.every(Number.isFinite));
  return {matrix:result,shapes,old,src,spelling,root:p.node.Resources()};
}
// Compare the paper in the new coordinate system. Form edges, fonts,
// diagrams and newly painted margins count as well. The comparison
// supplements, and never replaces, the paint program and glyph checks.
// Trace the matrices independently on a copy of the old page. Do
// not use the target's paint bytes, fonts or image resources here.
// Keeping each form and clip separate avoids false mismatches caused
// by antialiasing a clipped form versus drawing a naked page.
// This strict count is *only* a veto. Even one changed channel needs a
// second exact render in which only the explicitly matched binary32
// font matrices are re-spelled, on a disposable independent copy.
function possibleRounding(left,right,spelling){
  if(!spelling?.size||left.length!==right.length)return false;
  let changed=0;
  for(let k=0;k<left.length;k++)if(left[k]!==right[k]&&++changed>32)return false;
  return true;
}
async function mountedPrint(a,i,b,j,trace,signal,spell=false){
  const {lib,load}=await engine();
  const clean=await lib.PDFDocument.create();
  const ctx=clean.context;
  const copier=lib.PDFObjectCopier.for(trace.src.context,ctx);
  let resources=copier.copy(trace.root);
  if(spell){
    // PDFObjectCopier memoizes shared arrays. Never mutate either input.
    for(const [ref,target]of trace.spelling){
      const copy=copier.copy(ref);
      mountAssert(copy!==ref&&copy.size()===6);
      for(const k of [0,3])copy.set(k,lib.PDFNumber.of(target[k]));
    }
  }
  const [,,w,h]=b.pages[j].view;
  const node=clean.addPage([w,h]).node;
  const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
  const print=body=>ctx.register(ctx.flateStream(bytes(body)));
  let body=trace.old;
  for(const {move,clip}of trace.shapes.toReversed()){
    if(clip){
      const form=ctx.register(ctx.flateStream(bytes(body),{Type:"XObject",Subtype:"Form",
        FormType:1,BBox:clip,Matrix:move,Resources:resources}));
      body="q\n/FerryOriginal Do\nQ\n";
      resources=ctx.obj({XObject:{FerryOriginal:form}});
    }else body="q\n"+move.map(v=>lib.PDFNumber.of(v).toString()).join(" ")+" cm\n"+body+"\nQ\n";
  }
  node.set(lib.PDFName.of("Resources"),resources);
  if(trace.sheet){
    node.set(lib.PDFName.of("Contents"),copier.copy(trace.sheet.Contents()));
    node.set(lib.PDFName.of("Rotate"),lib.PDFNumber.of(b.pages[j].rotation));
  }else node.set(lib.PDFName.of("Contents"),print(body));
  signal?.throwIfAborted();
  const data=await clean.save({useObjectStreams:false,updateFieldAppearances:false});
  mountAssert(data.length<=48*1024*1024);
  const task=load(data);
  const interrupt=()=>{void task.destroy().catch(()=>{})};
  signal?.addEventListener("abort",interrupt,{once:true});
  try{
    const book={doc:await task.promise,count:1};
    let retry=false;
    for(const size of [770,1540]){
      signal?.throwIfAborted();
      const prior=await paperPixels(book,0,size);
      const actual=await paperPixels(b,j,size);
      if(await fingerprint(prior)!==await fingerprint(actual)){
        if(spell||!possibleRounding(prior,actual,trace.spelling))return false;
        retry=true;
      }
    }
    if(!retry)return true;
  }finally{
    signal?.removeEventListener("abort",interrupt);
    await task.destroy().catch(()=>{});
  }
  return mountedPrint(a,i,b,j,trace,signal,true);
}
async function mountedInk(a,i,b,left,right,pair,signal){
  if(pair[i]===-2)return;
  if(pair[i]>=0){
    // An exact original and a scaled copy of it are two possible
    // destinations. A difference in paper size is not a unique ID.
    const p=a.pages[i];
    if(!p.text||p.text.length<40)return;
    const same=(bk,index)=>bk.pages.some((v,t)=>index!==t&&v.text===p.text&&
        v.raw===p.raw&&!equalView(p,v));
    if(same(a,i)||same(b,pair[i]))return false;
    return;
  }
  try{
    const j=mountedPair(a,i,b,left,right);
    if(j<0||pair.includes(j))return;
    const trace=await mountProgram(a,i,b,j,signal);
    if(!await mountedPrint(a,i,b,j,trace,signal))return;
    return {page:j,matrix:trace.matrix};
  }catch{signal?.throwIfAborted()}
}
function liftInk(core,p,q,pen,placement){
  if(!onPenSheet(p,pen))inkFail();
  const [s,x,y]=placement.matrix;
  const params=new Float64Array([s,x,y,q.view[2],q.view[3]]);
  const move=path=>{
    const out=JSON.parse(core.mountedPoints(params,new Float64Array(path)));
    if(!out.length||out.length!==path.length||!out.every(Number.isFinite))inkFail();
    return out;
  };
  const lifted={...pen,rect:move(pen.rect),strokes:pen.strokes.map(move),width:pen.width*s,
    dash:pen.dash?.map(z=>z*s)};
  if(!onPenSheet(q,lifted)||lifted.width>=300||lifted.dash?.some(n=>n>10000))inkFail();
  return lifted;
}

// A zero byte is common in two-byte glyph codes. Accept it only in
// a literal string. Never interpret binary image data as a string,
// split the payload into tokens, or rewrite a source page program.
function binaryGlyphs(body){
  if(!body.includes("\0"))return true;
  if(/(?:^|[\s\[\]<>()/])(?:BI|ID|EI)(?=$|[\s\[\]<>()/])/u.test(body))return false;
  let depth=0,comment=false;
  for(let i=0;i<body.length;i++){
    const ch=body[i];
    if(!depth&&ch==="\0")return false;
    if(comment){
      if(ch==="\n"||ch==="\r")comment=false;
    }else if(!depth&&ch==="%")comment=true;
    else if(depth&&ch==="\\")i++;
    else if(ch==="("){if(++depth>64)return false}
    else if(ch===")"&&--depth<0)return false;
  }
  return depth===0&&!comment;
}

// A repeated title block is common in drawings. Require a unique,
// complete text owner and rule out a twin differing only in numbers,
// punctuation or a local run of words. This is a veto, never proof.
function drawingOwner(a,i,b,left,right,checkMargin=false){
  const p=a.pages[i];
  if(p.uncertain.length||p.dynamic||p.unit!==1||p.text.length<64||p.text.length>25000||
     !left[i]?.startsWith("full/")||p.lines.length<3||(!checkMargin&&a.inkStamps.has(i))||b.outputUnavailable||
     a.failed.length||b.failed.length||a.count+b.count>360||a.bytes.length+b.bytes.length>88*1024*1024)return -1;
  const j=b.pages.findIndex(r=>r.text===p.text);
  if(j<0||!right[j]?.startsWith("full/")||b.inkStamps.has(j)||b.existing.some(v=>v.page===j))return -1;
  const q=b.pages[j];
  if(q.uncertain.length||q.dynamic||q.unit!==1||q.raw!==p.raw||!identicalArray(p.lines,q.lines)||
     !identicalArray(p.offsets,q.offsets))return -1;
  const skeleton=s=>s.replace(/[^\p{L}]/gu,"");
  const body=skeleton(p.text);
  if(body.length<28||new Set(body).size<10)return -1;
  const length=Math.min(13,Math.floor(p.text.length/7));
  const words=Array.from({length:12},(_,n)=>{
    const at=Math.floor(n*(p.text.length-length)/11);
    return p.text.slice(at,at+length);
  });
  if(new Set(words).size<8)return -1;
  for(const [book,page]of [[a,i],[b,j]]){
    for(const [h,r]of book.pages.entries()){
      if(page===h)continue;
      if(skeleton(r.text)===body||r.text.includes(p.text))return -1;
      let found=0;
      for(const w of words)if(r.text.includes(w)&&++found>=10)return -1;
    }
  }
  return j;
}

// A /Rotate-only change is a viewer transform. Leave all page-space
// annotation coordinates alone. Compare both underlying page graphs
// excluding only the rotation and render both at the *same* rotation.
async function turnedDrawing(a,i,b,j,signal){
  const p=a.pages[i],q=b.pages[j];
  if(![0,90,180,270].includes(p.rotation)||![0,90,180,270].includes(q.rotation)||
     !p.view.every((v,k)=>Math.fround(v)===Math.fround(q.view[k])&&Math.abs(v-q.view[k])<=.00015))return false;
  const old=await a.grid(i),fresh=await b.grid(j);
  if(!old.length||old.length!==fresh.length||
     !old.every((v,k)=>Number.isFinite(v)&&Math.abs(v-fresh[k])<=.001))return false;
  const {lib}=await engine();
  const src=await (a.programSource??=lib.PDFDocument.load(a.bytes,{updateMetadata:false,throwOnInvalidObject:true}));
  const dst=await (b.programSource??=lib.PDFDocument.load(b.bytes,{updateMetadata:false,throwOnInvalidObject:true}));
  const spelling=new Map();
  let retry=false;
  if(src.getPageCount()!==a.count||dst.getPageCount()!==b.count||
     !samePageProgram(lib,src,i,dst,j,null,null,null,true,spelling))return false;
  for(const [width,book,h]of [[1031,a,i],[1673,b,j]]){
    signal?.throwIfAborted();
    const pg=await book.doc.getPage(h+1);
    const view=pg.getViewport({scale:1});
    const scaled=pg.getViewport({scale:width/Math.max(view.width,view.height)});
    if(!await stablePrint(a,i,b,j,width,false,scaled,signal)){
      if(!spelling.size||!possibleRounding(await paperPixels(a,i,width,false,scaled),
          await paperPixels(b,j,width,false,scaled),spelling))return false;
      retry=true;
    }
  }
  if(!retry)return true;
  const sheet=src.getPage(i).node;
  if(q.view[0]!==0||q.view[1]!==0||sheet.has(lib.PDFName.of("Group")))return false;
  return mountedPrint(a,i,b,j,{src,sheet,root:sheet.Resources(),spelling,shapes:[]},signal,true);
}

async function drawingPlacement(a,i,b,left,right,pair,signal){
  if(pair[i]===-2)return;
  if(pair[i]>=0){
    // Reject a second purported copy even if only one thumbnail matches.
    const p=a.pages[i],j=pair[i];
    if(p.text.length>=40&&[[a,i],[b,j]].some(([bk,k])=>bk.pages.some(
      (t,n)=>k!==n&&p.text===t.text&&p.raw===t.raw&&(!equalView(p,t)||p.rotation!==t.rotation))))return false;
    return;
  }
  try{
    const j=drawingOwner(a,i,b,left,right);
    if(j<0||pair.includes(j))return;
    const p=a.pages[i],q=b.pages[j];
    if(p.rotation!==q.rotation||p.view.every((v,k)=>Math.fround(v)===Math.fround(q.view[k]))){
      if(await turnedDrawing(a,i,b,j,signal))
        return {page:j,turn:(360+q.rotation-p.rotation)%360};
      return;
    }
    if(p.rotation||q.rotation)return;
    const trace=await mountProgram(a,i,b,j,signal,true);
    if(await mountedPrint(a,i,b,j,trace,signal))return {page:j,matrix:trace.matrix};
  }catch{signal?.throwIfAborted()}
}

// The annotation's Rect, line vertices and border are independent.
// The appearance coordinates stay in the form's own coordinate system.
// A PDF reader maps the appearance into the new Rect exactly once.
function carryDrawing(core,p,q,pen,placement){
  if(!pen.drawing||pen.row.type==="FreeText"||![0,4].includes(pen.flags))inkFail();
  const [l,b,r,t]=p.view;
  const [s,x,y]=placement.matrix||[1,0,0];
  const params=new Float64Array([s,x,y,q.view[2],q.view[3]]);
  const move=path=>{
    if(!path.every((v,k)=>k%2?v>=b&&v<=t:v>=l&&v<=r))inkFail();
    if(!placement.matrix){
      if(!path.every((v,k)=>k%2?v>=q.view[1]&&v<=q.view[3]:v>=q.view[0]&&v<=q.view[2]))inkFail();
      return path.slice();
    }
    const result=JSON.parse(core.mountedPoints(params,new Float64Array(path)));
    if(result.length!==path.length||!result.every(Number.isFinite))inkFail();
    return result;
  };
  const rect=move(pen.rect),shape={...pen.shape};
  if(shape.L)shape.L=move(shape.L);
  if(shape.Vertices)shape.Vertices=move(shape.Vertices);
  if(shape.RD){
    if(shape.RD[0]+shape.RD[2]>=pen.rect[2]-pen.rect[0]||shape.RD[1]+shape.RD[3]>=pen.rect[3]-pen.rect[1])inkFail();
    shape.RD=shape.RD.map(v=>v*s);
  }
  const dash=pen.dash?.map(v=>v*s),width=pen.width*s;
  if(!finiteInk(width)||width>=300||dash?.some(v=>!finiteInk(v)||v>10000))inkFail();
  return {...pen,rect,shape,width,dash};
}
