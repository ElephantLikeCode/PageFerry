// Export a new document. Never flatten the target or transfer executable
// dictionaries from the old document. All text fields are UTF-16BE strings.
const num=x=>{
  if(!Number.isFinite(x)||Math.abs(x)>100000000)throw Error("标记坐标异常。");
  return (+x.toFixed(4)).toString();
};
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function appearance(ctx,quad,kind,rgb,opacity,bbox){
  const [ox,oy,mx,my]=bbox;
  const fill=kind==="Highlight";
  const pt=v=>num(v[0]-ox)+" "+num(v[1]-oy);
  const op=["q","/Paint gs",rgb.map(num).join(" ")+(fill?" rg":" RG"),"1 J 1 j"];
  for(let i=0;i<quad.length;i+=8){
    const p=[0,2,4,6].map(t=>[quad[i+t],quad[i+t+1]]);
    const [tl,tr,bl,br]=p;
    const height=Math.hypot(tl[0]-bl[0],tl[1]-bl[1]);
    const length=Math.hypot(br[0]-bl[0],br[1]-bl[1]);
    if(fill){
      op.push(pt(tl)+" m",pt(tr)+" l",pt(br)+" l",pt(bl)+" l","h f");
    }else{
      const strike=kind==="StrikeOut";
      const wave=kind==="Squiggly";
      op.push(num(Math.max(.42,.064*height))+" w");
      const level=strike ? .50 : .105;
      if(wave){
        const segments=Math.min(1500,Math.max(4,Math.round(4.6*length/height)));
        for(let j=0;j<=segments;j++){
          const f=j/segments;
          const v=mix(mix(bl,br,f),mix(tl,tr,f),j%2 ? .041 : .155);
          op.push(pt(v)+(j?" l":" m"));
        }
      }else op.push(pt(mix(bl,tl,level))+" m",pt(mix(br,tr,level))+" l");
      op.push("S");
    }
  }
  op.push("Q");
  const paint={Type:"ExtGState",ca:opacity,CA:opacity,BM:fill?"Multiply":"Normal"};
  const stream=ctx.flateStream(op.join("\n")+"\n",{
    Type:"XObject",Subtype:"Form",FormType:1,BBox:[0,0,mx-ox,my-oy],
    Resources:{ExtGState:{Paint:paint}}
  });
  return ctx.register(stream);
}
function signatureMarkers(doc,lib){
  const key=lib.PDFName.of;
  // Scan direct dictionaries too. References are already enumerated by
  // the context. Do not guess validity, permissions or who signed.
  const seen=new Set();
  function inside(v){
    if(v instanceof lib.PDFRawStream)v=v.dict;
    if(!(v instanceof lib.PDFDict)&&!(v instanceof lib.PDFArray)||seen.has(v))return false;
    seen.add(v);
    if(v instanceof lib.PDFArray)return v.asArray().some(inside);
    const type=v.get(key("Type"))?.toString();
    if(type==="/Sig"||type==="/DocTimeStamp"||
       v.has(key("ByteRange"))&&v.has(key("Contents")))return true;
    return v.entries().some(([,child])=>inside(child));
  }
  return doc.context.enumerateIndirectObjects().some(([,obj])=>inside(obj));
}
async function checkOutputMode(book){
  const {lib}=await engine();
  try{
    const probe=await lib.PDFDocument.load(book.bytes.slice(),{updateMetadata:false,throwOnInvalidObject:false});
    book.signed=signatureMarkers(probe,lib);
  }catch{
    // A malformed or locked PDF cannot safely be rewritten. The reader
    // may still produce a useful inventory, but never a signed fallback.
    book.outputUnavailable=true;
  }
}
async function pdfForWriting(bytes) {
  const {lib}=await engine();
  let doc;
  try{doc=await lib.PDFDocument.load(bytes.slice(),{updateMetadata:false,throwOnInvalidObject:false})}
  catch(e){throw Error(/encrypt|password/i.test(e.message)?"新版有加密或编辑限制。请用有权编辑的副本进行迁移。":"新版文件结构无法安全写回，请先将它另存为标准 PDF。")}
  if(signatureMarkers(doc,lib))throw Error("新版带有数字签名。请改用单独批注文件或未签名的工作副本。");
  return doc;
}
function checkQuads(book,s,q){
  const mm=book.pages[s.page].view;
  const [xmin,ymin,xmax,ymax]=viewportBounds(q);
  if(xmax<mm[0]||ymax<mm[1]||xmin>mm[2]||ymin>mm[3])return false;
  return validShape(q);
}
function pdfTime(){
  return "D:"+new Date().toISOString().slice(0,19).replace(/\D/g,"")+"Z";
}
const nameFor=index=>"PageFerry-"+index+"-"+crypto.randomUUID();

// Retain portable, unambiguous /NM identifiers on the primary annotation.
// Imports through XFDF keep their independent IDs. The reader can otherwise
// interpret a shared /NM as a request to replace an existing annotation.
function reserveNames(a,b){
  const used=new Set(b.names?.keys());
  return (info,index)=>{
    const key=info?.persistentName;
    if(typeof key==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,95}$/.test(key)&&
       /[0-9]/.test(key)&&a?.names?.get(key)===1&&!used.has(key)){
      used.add(key);
      return key;
    }
    let fresh;
    do{fresh=nameFor(index)}while(used.has(fresh)||a?.names?.has(fresh));
    used.add(fresh);
    return fresh;
  };
}

// PDFPageLeaf.addAnnot() normalizes the page. In particular it may
// bracket existing content streams in q/Q or create resources. For a
// passive mark only Annots has to change. Copy the array once so adding
// an item never changes another page sharing the original array.
const openedAnnotations=new WeakMap();
function putAnnotation(page,ref){
  let list=openedAnnotations.get(page);
  if(!list){
    const ctx=page.doc.context;
    const existing=page.node.Annots();
    list=existing?existing.clone(ctx):ctx.obj([]);
    page.node.set(ctx.obj("Annots"),list);
    openedAnnotations.set(page,list);
  }
  list.push(ref);
}

function putPen(page,pen,profiles,fields){
  const ctx=page.doc.context;
  const ap=!pen.drawing||pen.ap?penForm(ctx,pen,profiles):null;
  const obj=ctx.obj({...fields,Subtype:pen.row.type,Rect:pen.rect,F:pen.flags,
    InkList:pen.drawing?undefined:pen.strokes,CA:pen.alpha,C:pen.color||undefined,
    BS:{W:pen.width,S:pen.style,D:pen.dash||undefined},Border:[0,0,pen.width],
    ...pen.shape,AP:ap?{N:ap}:undefined});
  putAnnotation(page,ctx.register(obj));
}
// pdf-lib's classic writer may emit a subsection per run of consecutive
// objects. On a full rewrite, PDF 1.7 section 7.5.4 also requires the
// unused slots. A reader can otherwise warn on its next save. Only process
// the bytes we just serialized, never try to "repair" an input PDF here.
// The original offsets, generation numbers, bodies and trailer stay intact.
function completeXref(bytes,size){
  const stop=()=>{throw Error("无法完整核对 PDF 对象索引。没有生成副本，请使用独立批注文件。")};
  if(!Number.isSafeInteger(size)||size<2||size>2147483648)stop();
  const tail=String.fromCharCode(...bytes.subarray(Math.max(0,bytes.length-56)));
  const m=tail.match(/\nstartxref\n([0-9]{1,10})\n%%EOF$/);
  if(!m)stop();
  const offset=Number(m[1]);
  function at(pos,value){
    for(let j=0;j<value.length;j++)if(bytes[pos+j]!==value.charCodeAt(j))return false;
    return true;
  }
  if(offset<8||!at(offset,"xref\n0 "))stop();
  const blank="0000000000 65535 f \n";
  let i=offset+5,next=0;
  // Read small decimal fields directly. Never scan streams for keywords
  // or decode the entire file as a string.
  function integer(end){
    const start=i;
    let value=0;
    while(i-start<=10&&bytes[i]>=48&&bytes[i]<=57)value=value*10+bytes[i++]-48;
    if(i===start||i-start>10||bytes[i++]!==end)stop();
    return value;
  }
  const head="xref\n0 "+size+"\n";
  const span=head.length+20*size;
  // Bound memory before expanding a sparse index, including documents
  // with very large object IDs. Ordinary contiguous copies need no buffer.
  const sparseLimit=32*1024*1024;
  let ranges=null;
  while(bytes[i]!==10){
    const start=integer(32),count=integer(10);
    if(count===0||start<next||start+count>size||i+20*count>bytes.length)stop();
    if(start!==0||count!==size){
      if(!ranges)ranges=[];
      if(ranges.length>=200000)stop();
      ranges.push([start,i,count]);
    }
    for(let j=start;j<start+count;j++,i+=20){
      if(j===0||bytes[i+17]===102){
        if(!at(i,blank))stop();
        continue;
      }
      if(bytes[i+10]!==32||bytes[i+16]!==32||bytes[i+17]!==110||
         bytes[i+18]!==32||bytes[i+19]!==10)stop();
      for(let k=0;k<16;k++)if(k!==10&&(bytes[i+k]<48||bytes[i+k]>57))stop();
    }
    next=start+count;
  }
  if(!next||!at(i,"\ntrailer\n<<\n/Size "+size+"\n"))stop();
  if(!ranges)return bytes;
  if(span-(i-offset)>sparseLimit||span>256*1024*1024){
    throw Error("新版的 PDF 对象编号过于分散。请用阅读器另存为优化副本，或导出独立批注。");
  }
  const out=new Uint8Array(bytes.length+span-(i-offset));
  out.set(bytes.subarray(0,offset));
  out.set(new TextEncoder().encode(head),offset);
  const empty=new TextEncoder().encode(blank);
  let pos=offset+head.length;
  // Free objects with generation 65535 can point at 0 directly. This
  // keeps holes permanently unused, including old object streams.
  for(const [start,p,count]of ranges){
    const expected=offset+head.length+20*start;
    while(pos<expected){out.set(empty,pos);pos+=20}
    out.set(bytes.subarray(p,p+20*count),pos);
    pos+=20*count;
  }
  while(pos<offset+span){out.set(empty,pos);pos+=20}
  if(pos!==offset+span)stop();
  out.set(bytes.subarray(i),pos);
  return out;
}
async function serializeCopy(doc){
  const bytes=await doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false});
  return completeXref(bytes,doc.context.largestObjectNumber+1);
}

async function writeCopy(session,progress){
  const {b,rows}=session;
  const reserve=reserveNames(session.a,b);
  const rounded=roundedStyle(session.a);
  const keep=rows.filter(r=>r.action==="keep");
  if(!keep.length)throw Error("先确认至少一条需要带到新版的批注。");
  const {lib}=await engine();
  const text=t=>lib.PDFHexString.fromText(tidy(t));
  const doc=await pdfForWriting(b.bytes);
  const ctx=doc.context;
  const now=pdfTime();
  const pages=doc.getPages();
  if(pages.length!==b.count)throw Error("两个 PDF 读取器的页数结果不一致，已停止导出。");
  const check=[],profiles=new Map(),penPages=[];
  for(const [index,r] of keep.entries()){
    const s=chosen(r);
    if(!validTarget(b,r,s)||(!writableType(r.type)&&!r.pens&&!r.onPaper))throw Error("第 "+(r.index+1)+" 条缺少有效的目标位置。");
    const q=await destination(b,s,r);
    if(!checkQuads(b,s,q))throw Error("第 "+(r.index+1)+" 条的目标位置超出了页面。");
    const page=pages[s.page];
    const bb=viewportBounds(q);
    const rect=[bb[0]-.8,bb[1]-.8,bb[2]+.8,bb[3]+.8];
    const rgb=r.color.map(x=>Math.min(1,Math.max(0,x)));
    const alpha=Math.min(1,Math.max(.07,r.opacity));
    const common=(info,name)=>({
      Type:"Annot",F:4,P:page.ref,NM:text(name),T:text(info.author),Contents:text(info.body),
      Subj:info.subject?text(info.subject):undefined,
      M:text(now),CreationDate:text(info.created||info.modified||now)
    });
    if(r.pens){
      if(penPages.some(x=>conflicts(r,s.page,x,chosen(x).page)))throw Error("页内标记的目标页有冲突，请先核对页码。");
      penPages.push(r);
      if(!s.patch||r.pens.length!==r.strokes.length)throw Error("页内标记数量与原件不符，已停止导出。");
      for(const [k,pen] of r.pens.entries()){
        const key=reserve(pen.row,index+"-ink-"+k);
        putPen(page,pen,profiles,common(pen.row,key));
        check.push({name:key,p:s.page,body:pen.row.body,author:pen.row.author,kind:pen.row.type,
          strokes:pen.drawing?null:pen.strokes,geometry:pen.drawing?(pen.shape.L||pen.shape.Vertices||pen.rect):null});
        if(k%50===49){progress?.(index+(k+1)/r.pens.length,keep.length);await nextPaint()}
      }
      continue;
    }
    const nm=reserve(r,index);
    if(r.onPaper&&s.patch){
      writeEditorial(ctx,page,common,r,index,nm,s,check);
      if(index%10===0){progress?.(index+1,keep.length);await nextPaint()}
      continue;
    }
    const pin=r.type==="Text";
    const style=await rounded(r,s,q,alpha);
    const ref=pin?ctx.register(ctx.obj({...common(r,nm),Subtype:"Text",C:rgb,CA:alpha,
      Name:"Comment",Open:false,Rect:bb})):ctx.register(ctx.obj({...common(r,nm),Subtype:r.type,C:style?.rgb||rgb,CA:alpha,
      QuadPoints:q,Rect:style?.rect||rect,Border:[0,0,0],
      AP:{N:style?roundHighlight(ctx,style,alpha):appearance(ctx,q,r.type,rgb,alpha,rect)}
    }));
    putAnnotation(page,ref);
    check.push({name:nm,p:s.page,body:r.body,author:r.author,kind:r.type,quads:pin?null:q});
    // PDF markup cannot span physical pages. Write a second geometry
    // without copying the user's note or replies twice.
    if(s.tail){
      const suffix=s.tail,pg=pages[suffix.page],points=await destination(b,suffix);
      if(!checkQuads(b,suffix,points))throw Error("跨页批注的后一段超出了页面。");
      const [l,bottom,right,t]=viewportBounds(points),frame=[l-.8,bottom-.8,right+.8,t+.8];
      const uid=reserve(null,"continued");
      const second=ctx.register(ctx.obj({...common({...r,body:""},uid),P:pg.ref,
        Subtype:r.type,C:rgb,CA:alpha,QuadPoints:points,Rect:frame,Border:[0,0,0],
        AP:{N:appearance(ctx,points,r.type,rgb,alpha,frame)}}));
      putAnnotation(pg,second);
      check.push({name:uid,p:suffix.page,body:"",author:r.author,kind:r.type,quads:points});
    }
    const refs=new Map([[r.id,ref]]);
    for(const reply of r.replies)refs.set(reply.id,ctx.nextRef());
    for(const [nr,reply] of r.replies.entries()){
      const pg=b.pages[s.page].view;
      const x=Math.max(pg[0]+2,pg[2]-21);
      const y=Math.max(pg[1],Math.min(pg[3]-18,rect[3]-17-nr*17));
      const annot=refs.get(reply.id);
      const uid=reserve(reply,"reply");
      ctx.assign(annot,ctx.obj({...common(reply,uid),Subtype:"Text",Name:"Comment",Open:false,
        Rect:[x,y,x+16,y+16],C:reply.color,IRT:refs.get(reply.replyTo)||ref,RT:"R"}));
      putAnnotation(page,annot);
      check.push({name:uid,p:s.page,body:reply.body,author:reply.author,kind:"Text",parent:(refs.get(reply.replyTo)||ref).toString().replace(/ 0 R$/,"R")});
    }
    if(index%10===0){progress?.(index+1,keep.length);await nextPaint()}
  }
  const bytes=await serializeCopy(doc);
  progress?.(keep.length,keep.length);
  await verifyCopy(bytes,b,check);
  return bytes;
}
// Parse the generated copy independently with PDF.js before offering a
// download. Refuse partial writes or a mismatched annotation body.
async function verifyCopy(bytes,b,check){
  const {load}=await engine();
  const task=load(bytes);
  try{
    const doc=await task.promise;
    if(doc.numPages!==b.count)throw Error("导出副本页数不一致。");

    for(const p of new Set(check.map(item=>item.p))){
      const page=await doc.getPage(p+1);
      const notes=(await page.getAnnotations({intent:"any"})).filter(x=>!skipTypes.has(x.subtype));
      const wanted=check.filter(item=>item.p===p);
      const before=b.existing.filter(r=>r.page===p).length;
      if(notes.length<before+wanted.length)throw Error("第 "+(p+1)+" 页有批注未能完整写出。");
      const stored=new Map(notes.map(n=>[n.pfName,n]));
      for(let i=0;i<wanted.length;i++){
        const item=wanted[i];
        const itemOK=n=>n&&n.subtype===item.kind&&(item.kind!=="FreeText"||n.hasAppearance)&&(item.paper?editorialReadback(item,n):readText(n.titleObj)===item.author&&
          readText(n.contentsObj).replace(/\r\n?/g,"\n")===item.body.replace(/\r\n?/g,"\n")&&
          (item.geometry?n.pfGeometry?.length===item.geometry.length&&
            item.geometry.every((v,k)=>Math.abs(v-n.pfGeometry[k])<.0001):item.strokes?inkReadback(item,n):item.quads?n.pfQuad&&item.quads.length===n.pfQuad.length&&
            item.quads.every((v,k)=>Math.abs(v-n.pfQuad[k])<.0001):(n.inReplyTo||null)===(item.parent||null)));
        const candidate=stored.get(item.name);
        if(!itemOK(candidate))throw Error("第 "+(p+1)+" 页的批注回读核对失败。未生成可能不完整的文件。");
        stored.delete(item.name);
      }
      page.cleanup();
    }
  }finally{await task.destroy().catch(()=>{})}
}
