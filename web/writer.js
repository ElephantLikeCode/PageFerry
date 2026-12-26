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
async function pdfForWriting(bytes) {
  const {lib}=await engine();
  let doc;
  try{doc=await lib.PDFDocument.load(bytes.slice(),{updateMetadata:false,throwOnInvalidObject:false})}
  catch(e){throw Error(/encrypt|password/i.test(e.message)?"新版有加密或编辑限制。请用有权编辑的副本进行迁移。":"新版文件结构无法安全写回，请先将它另存为标准 PDF。")}
  const key=lib.PDFName.of;
  for(const [,obj] of doc.context.enumerateIndirectObjects()){
    if(!(obj instanceof lib.PDFDict))continue;
    if(obj.has(key("ByteRange"))&&obj.has(key("Contents"))||obj.get(key("Type"))?.toString()==="/Sig"){
      throw Error("新版带有数字签名。重写会破坏签名，请改用未签名的工作副本。")
    }
  }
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

async function writeCopy(session,progress){
  const {b,rows}=session;
  const keep=rows.filter(r=>r.action==="keep");
  if(!keep.length)throw Error("先确认至少一条需要带到新版的批注。");
  const {lib}=await engine();
  const text=t=>lib.PDFHexString.fromText(tidy(t));
  const doc=await pdfForWriting(b.bytes);
  const ctx=doc.context;
  const now=pdfTime();
  const pages=doc.getPages();
  if(pages.length!==b.count)throw Error("两个 PDF 读取器的页数结果不一致，已停止导出。");
  const check=[];
  for(const [index,r] of keep.entries()){
    const s=chosen(r);
    if(!validTarget(b,r,s)||!writableType(r.type))throw Error("第 "+(r.index+1)+" 条缺少有效的目标位置。");
    const q=await destination(b,s);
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
    const nm=nameFor(index);
    const pin=r.type==="Text";
    const ref=pin?ctx.register(ctx.obj({...common(r,nm),Subtype:"Text",C:rgb,CA:alpha,
      Name:"Comment",Open:false,Rect:bb})):ctx.register(ctx.obj({...common(r,nm),Subtype:r.type,C:rgb,CA:alpha,
      QuadPoints:q,Rect:rect,Border:[0,0,0],
      AP:{N:appearance(ctx,q,r.type,rgb,alpha,rect)}
    }));
    page.node.addAnnot(ref);
    check.push({name:nm,p:s.page,body:r.body,author:r.author,kind:r.type,quads:pin?null:q});
    // PDF markup cannot span physical pages. Write a second geometry
    // without copying the user's note or replies twice.
    if(s.tail){
      const suffix=s.tail,pg=pages[suffix.page],points=await destination(b,suffix);
      if(!checkQuads(b,suffix,points))throw Error("跨页批注的后一段超出了页面。");
      const [l,bottom,right,t]=viewportBounds(points),frame=[l-.8,bottom-.8,right+.8,t+.8];
      const uid=nameFor("continued");
      const second=ctx.register(ctx.obj({...common({...r,body:""},uid),P:pg.ref,
        Subtype:r.type,C:rgb,CA:alpha,QuadPoints:points,Rect:frame,Border:[0,0,0],
        AP:{N:appearance(ctx,points,r.type,rgb,alpha,frame)}}));
      pg.node.addAnnot(second);
      check.push({name:uid,p:suffix.page,body:"",author:r.author,kind:r.type,quads:points});
    }
    const refs=new Map([[r.id,ref]]);
    for(const reply of r.replies)refs.set(reply.id,ctx.nextRef());
    for(const [nr,reply] of r.replies.entries()){
      const pg=b.pages[s.page].view;
      const x=Math.max(pg[0]+2,pg[2]-21);
      const y=Math.max(pg[1],Math.min(pg[3]-18,rect[3]-17-nr*17));
      const annot=refs.get(reply.id);
      const uid=nameFor("reply");
      ctx.assign(annot,ctx.obj({...common(reply,uid),Subtype:"Text",Name:"Comment",Open:false,
        Rect:[x,y,x+16,y+16],C:reply.color,IRT:refs.get(reply.replyTo)||ref,RT:"R"}));
      page.node.addAnnot(annot);
      check.push({name:uid,p:s.page,body:reply.body,author:reply.author,kind:"Text",parent:(refs.get(reply.replyTo)||ref).toString().replace(/ 0 R$/,"R")});
    }
    if(index%10===0){progress?.(index+1,keep.length);await nextPaint()}
  }
  const bytes=await doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false});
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
        const itemOK=n=>n&&n.subtype===item.kind&&readText(n.titleObj)===item.author&&
          readText(n.contentsObj).replace(/\r\n?/g,"\n")===item.body.replace(/\r\n?/g,"\n")&&
          (item.quads?n.pfQuad&&item.quads.length===n.pfQuad.length&&
            item.quads.every((v,k)=>Math.abs(v-n.pfQuad[k])<.0001):(n.inReplyTo||null)===(item.parent||null));
        const candidate=stored.get(item.name);
        if(!itemOK(candidate))throw Error("第 "+(p+1)+" 页的批注回读核对失败。未生成可能不完整的文件。");
        stored.delete(item.name);
      }
      page.cleanup();
    }
  }finally{await task.destroy().catch(()=>{})}
}
