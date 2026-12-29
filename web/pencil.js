// A terminal page drawing assembled from two forms. Recover only the
// translated, filled pen paths. Reject every other object or operator.
// All destination resources are built afresh, inside a new Stamp.
async function placedPen(context,node,content,view,bag){
  const {lib,doc,core,signal,plain,get,number,name,box,paint,decode}=context;
  const {PDFName:N,PDFArray:Arr,PDFRawStream:Stream}=lib;
  const count=content.size();
  if(count<3||count>65)return;
  const head=content.lookup(0),tail=content.lookup(count-1);
  if(!(head instanceof Stream&&tail instanceof Stream)||head.contents.length>96||tail.contents.length>600)return;
  let marker;
  try{
    if(decode(await overlayInflate(head,lib,96))!=="q")return;
    marker=decode(await overlayInflate(tail,lib,600));
  }catch{signal?.throwIfAborted();return}
  const id=/^Q q 1 0 0 1 0 0 cm \/(FFT\d{1,6}) Do Q$/.exec(marker)?.[1];
  if(!id)return;
  const check=overlayCheck;
  plain(head.dict,"Length Filter");
  plain(tail.dict,"Length Filter");
  const objects=get(node.Resources(),"XObject");
  const form=(parent,key,inside)=>{
    const st=get(parent,key);
    check(st instanceof Stream);
    const d=st.dict;
    plain(d,"Type Subtype FormType Filter Length BBox Resources Name"+(inside?" PSPDF:V":""));
    check(name(d,"Type")==="XObject"&&name(d,"Subtype")==="Form"&&number(d,"FormType")===1&&
      get(d,"Name")===N.of("FRM")&&(!inside||number(d,"PSPDF:V")===1));
    return st;
  };
  const outer=form(objects,id,false);
  box(get(outer.dict,"BBox"),view);
  const res=get(outer.dict,"Resources");
  plain(res,"XObject");
  const pick=decode(await overlayInflate(outer,lib,700)).split(" ");
  check(pick.length===11&&pick[0]==="q"&&pick[7]==="cm"&&/^\/F\d{1,7}$/.test(pick[8])&&
       pick[9]==="Do"&&pick[10]==="Q");
  const child=get(res,"XObject");
  plain(child,pick[8].slice(1));
  const [sx,a,b,sy,tx,ty]=pick.slice(1,7).map(overlayNumber);
  check(a===0&&b===0);
  const inside=form(child,pick[8].slice(1),true);
  const frame=get(inside.dict,"BBox");
  check(frame instanceof Arr&&frame.size()===4&&frame.lookup(0)?.asNumber?.()===0&&frame.lookup(1)?.asNumber?.()===0);
  const w=frame.lookup(2)?.asNumber?.(),h=frame.lookup(3)?.asNumber?.();
  check(Number.isFinite(w)&&Number.isFinite(h));
  const r=get(inside.dict,"Resources");
  plain(r,"ProcSet ColorSpace ExtGState");
  const set=get(r,"ProcSet");
  check(set instanceof Arr&&set.size()===1&&set.lookup(0)===N.of("PDF"));
  const tokens=decode(await overlayInflate(inside,lib,2000000)).split(" ");
  if(tokens.length===2&&tokens[0]==="q"&&tokens[1]==="Q")return;
  check(tokens.length<=225000&&tokens.slice(0,3).join(" ")==="q Q q"&&tokens.at(-1)==="Q");
  const spaces=new Map();
  // Validate resources even though no profile data leaves this reader.
  const colour=async key=>{
    check(typeof key==="string"&&/^\/Cs\d{1,5}$/.test(key));
    if(spaces.has(key))return spaces.get(key);
    check(spaces.size<8);
    const cs=get(get(r,"ColorSpace"),key.slice(1));
    let n;
    if(cs===N.of("DeviceRGB")||cs===N.of("DeviceGray"))n=cs===N.of("DeviceGray")?1:3;
    else{
      check(cs instanceof Arr&&cs.size()===2&&cs.lookup(0)===N.of("ICCBased"));
      const profile=cs.lookup(1);
      check(profile instanceof Stream);
      plain(profile.dict,"Length Filter Alternate N Range");
      n=number(profile.dict,"N");
      check(n===1||n===3);
      const alt=get(profile.dict,"Alternate");
      if(alt)check(alt===N.of(n===1?"DeviceGray":"DeviceRGB"));
      const bytes=await overlayInflate(profile,lib,128000);
      const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
      check(bytes.length>=132&&tag(36)==="acsp"&&tag(16)===(n===1?"GRAY":"RGB "));
    }
    spaces.set(key,n);return n;
  };
  const str=x=>String(Number(x.toFixed(7)));
  // The recipe must use fixed-point literals. Never emit exponents or
  // reproduce any text supplied by the originating graphics program.
  const decimal=x=>{const s=str(x);check(!/[eE]/.test(s));return s};
  const ops=["q",[sx,0,0,sy,tx,ty].map(decimal).join(" ")+" cm",
             "0 0 "+decimal(w)+" "+decimal(h)+" re W n"];
  let args=[],channels=0,tinted=false,path=0,paths=0;
  const data=[];
  for(let i=3;i<tokens.length-1;i++){
    if((i&4095)===0)signal?.throwIfAborted();
    const op=tokens[i];
    if(op[0]==="/"||/^[0-9.-]/.test(op)){
      check(args.length<3);
      args.push(op[0]==="/"?op:overlayNumber(op));continue;
    }
    if(op==="cs"){
      check(!path&&args.length===1);
      channels=await colour(args[0]);tinted=false;
    }else if(op==="sc"){
      check(!path&&channels&&args.length===channels&&args.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
      check(Math.min(...args)<.96);
      ops.push(...args.map(decimal),channels===1?"g":"rg");tinted=true;
    }else if(op==="gs"){
      check(!path&&args.length===1&&typeof args[0]==="string"&&/^\/Gs\d+$/.test(args[0])&&bag.gs.length<250);
      ops.push("/G"+bag.gs.push(paint(r,args[0]))+" gs");
    }else if(op==="m"||op==="l"){
      check(tinted&&args.length===2&&args.every(Number.isFinite)&&((op==="m")===(path===0)));
      // The Form BBox and individual path points can be written with
      // different precision. Trim a rounding overhang to the existing
      // clip. Do not expand the window or carry a hidden point.
      const point=args.map((x,k)=>{
        const limit=k?h:w;
        check(x>=0&&x<=limit+.00050001);
        return Math.min(x,limit);
      });
      data.push(path?0:1,...point);path++;
      ops.push(...point.map(decimal),op);
    }else if(op==="f"){
      check(!args.length&&path>=3);path=0;paths++;ops.push("f");
    }else check(false);
    args=[];
  }
  check(!args.length&&!path&&paths>0);
  const dim=new Float64Array([view[2],view[3],sx,sy,tx,ty,w,h]);
  const bounds=JSON.parse(core.penWindow(dim,new Float64Array(data)));
  check(bounds.length===6&&bounds[5]===paths);
  bag.bounds=bounds.slice(0,4);bag.ink=bounds[4];bag.parts=1;
  ops.push("Q");bag.recipe=ops.join(" ");
  // Proof is deliberately stronger for this specific signature. Require
  // identical decoded page programs, not just a similar-looking page.
  // Decline if removing a name could change ANY surviving reference.
  bag.prove=async dst=>{
    const target=dst.Contents();
    const m=target instanceof Arr?target.size():target instanceof Stream?1:0;
    check(m===count-2&&!get(get(dst.Resources(),"XObject"),id));
    const cap=6000000;
    let total=0;
    for(let n=0;n<m;n++){
      signal?.throwIfAborted();
      const x=content.lookup(n+1),y=m===1&&target instanceof Stream?target:target.lookup(n);
      check(x instanceof Stream&&y instanceof Stream&&x!==outer&&x!==inside);
      const l=await overlayInflate(x,lib,cap),v=await overlayInflate(y,lib,cap);
      total+=l.length;
      check(total<=cap&&l.length===v.length&&l.every((c,i)=>c===v[i]));
      const body=new TextDecoder("latin1").decode(l);
      check(!body.replace(/#([a-fA-F0-9]{2})/g,(_,hex)=>String.fromCharCode(parseInt(hex,16))).includes("/"+id));
    }
  };
  bag.replace=()=>{
    const keep=Arr.withContext(doc.context);
    for(let i=1;i<count-1;i++)keep.push(content.get(i));
    // Some PDF engines activate a transparency group for an unused form.
    // Do not mutate an inherited resource table or any other page.
    const resources=node.Resources().clone(doc.context),local=objects.clone(doc.context);
    local.delete(N.of(id));
    resources.set(N.of("XObject"),local);
    node.set(N.of("Resources"),resources);
    return keep;
  };
  return bag;
}

// The final PDF never uses this document. A drawing saved by a reader can
// round metrics in a placed figure to six significant figures. Recover
// only values that name the same integral design unit of the same
// embedded TrueType file. All other keys, including the drawing stream,
// font file, glyph mapping and widths' code ranges, still have to pass
// samePageProgram. Work on page-local copies, not shared dictionaries.
async function penProofPage(lib,src,i,dst,j,quota){
  const {PDFName:N,PDFArray:Arr,PDFDict:Dict,PDFRawStream:Stream,PDFNumber:Num}=lib;
  const node=src.getPage(i).node,other=dst.getPage(j).node,ctx=src.context;
  const get=(a,k)=>a instanceof Dict?a.lookup(N.of(k)):null;
  const named=(a,k,t)=>get(a,k)===N.of(t);
  const spend=n=>overlayCheck((quota.nodes-=n)>=0);
  const copy=(a,k)=>{
    const old=get(a,k);
    overlayCheck(old instanceof Arr||old instanceof Dict);
    spend(old instanceof Arr?old.size():old.keys().length);
    const v=old.clone(ctx);
    a.set(N.of(k),v);
    return v;
  };
  const replace=(a,b,k,okay)=>{
    const p=a.get(k),q=b.get(k);
    if(!(p instanceof Num&&q instanceof Num))return;
    const x=p.asNumber(),y=q.asNumber();
    if(x!==y&&Number.isFinite(x)&&Number.isFinite(y)&&okay(x,y)){
      a.set(k,Num.of(y));
      quota.reprints++;
    }
  };
  async function grid(a,b){
    const file=get(a,"FontFile2"),goal=get(b,"FontFile2");
    overlayCheck(file instanceof Stream&&goal instanceof Stream&&file.contents.length===goal.contents.length);
    overlayCheck(file.contents.length>0&&(quota.bytes-=file.contents.length)>=0);
    overlayCheck(file.contents.every((v,n)=>v===goal.contents[n]));
    const font=await overlayInflate(file,lib,6000000);
    const v=new DataView(font.buffer,font.byteOffset,font.byteLength);
    overlayCheck(v.getUint32(0)===0x00010000);
    const m=v.getUint16(4);
    overlayCheck(m>=1&&m<=128&&12+16*m<=v.byteLength);
    let units=0;
    for(let n=12;n<12+16*m;n+=16){
      if(v.getUint32(n)!==0x68656164)continue; // head
      const start=v.getUint32(n+8),length=v.getUint32(n+12);
      overlayCheck(!units&&length>=54&&start>=12+16*m&&start+length<=v.byteLength&&
                   v.getUint32(start+12)===0x5f0f3cf5);
      units=v.getUint16(start+18);
    }
    overlayCheck(units>=16&&units<=16384);
    return units;
  }
  const nums=(a,b,accept)=>{
    if(!(a instanceof Arr&&b instanceof Arr&&a.size()===b.size()))return;
    for(let k=0;k<a.size();k++)replace(a,b,k,accept);
  };
  async function widths(a,b){
    const af=copy(a,"Font"),bf=get(b,"Font");
    for(const k of af.keys()){
      const l=af.lookup(k),r=bf?.lookup(k);
      if(!named(l,"Subtype","Type0")||!named(r,"Subtype","Type0")||
         !named(l,"Encoding","Identity-H")||!named(r,"Encoding","Identity-H"))continue;
      const m=get(l,"DescendantFonts"),n=get(r,"DescendantFonts");
      if(!(m instanceof Arr&&n instanceof Arr&&m.size()===1&&n.size()===1))continue;
      const left=m.lookup(0),right=n.lookup(0);
      if(!named(left,"Subtype","CIDFontType2")||!named(right,"Subtype","CIDFontType2"))continue;
      const font=l.clone(ctx),cid=left.clone(ctx);
      af.set(k,font);copy(font,"DescendantFonts").set(0,cid);
      const des=copy(cid,"FontDescriptor"),ref=get(right,"FontDescriptor");
      const units=await grid(des,ref);
      const fits=(x,y)=>{
        const unit=Math.round(y*units/1000);
        const original=1000*unit/units;
        const precise=Math.abs(y-original)<=.00000501||Math.fround(y)===Math.fround(original);
        return precise&&Math.abs(y)<=4096&&Math.abs(x-y)<=.002&&Math.round(x*units/1000)===unit;
      };
      // Some writers round a non-painting descriptor upwards first.
      // A glyph advance must also reproduce the reader's exact decimal.
      const width=(x,y)=>fits(x,y)&&y>=0&&x===Number(y.toPrecision(6));
      for(const key of ["Ascent","Descent","CapHeight","StemV"])replace(des,ref,N.of(key),fits);
      if(get(des,"FontBBox") instanceof Arr)nums(copy(des,"FontBBox"),get(ref,"FontBBox"),fits);
      const other=get(right,"W");
      if(!(get(cid,"W") instanceof Arr&&other instanceof Arr))continue;
      const w=copy(cid,"W");
      overlayCheck(w.size()===other.size());
      // CID array or first-CID last-CID width. Never edit a code.
      for(let t=0;t<w.size();){
        const code=w.lookup(t++,Num).asNumber();
        overlayCheck(Number.isInteger(code)&&code>=0&&code<=65535&&t<w.size());
        const range=w.lookup(t);
        if(range instanceof Arr){
          spend(range.size());
          const sub=range.clone(ctx);w.set(t,sub);
          nums(sub,other.lookup(t),width);
        }else{
          const end=w.lookup(t++,Num).asNumber();
          overlayCheck(Number.isInteger(end)&&end>=code&&end<=65535&&t<w.size());
          replace(w,other,t,width);
        }
        t++;
      }
    }
  }
  const contents=node.Contents();
  if(contents instanceof Arr&&contents.size()===1&&other.Contents() instanceof Stream)
    node.set(N.of("Contents"),contents.get(0));
  const res=node.Resources().clone(ctx),target=other.Resources();
  node.set(N.of("Resources"),res);
  const objects=copy(res,"XObject"),match=get(target,"XObject");
  if(!objects.keys().length&&!target.has(N.of("XObject")))res.delete(N.of("XObject"));
  const same=()=>samePageProgram(lib,src,i,dst,j);
  if(same())return true;
  if(!(match instanceof Dict))return false;
  for(const key of objects.keys()){
    const l=objects.lookup(key),r=match.lookup(key);
    if(!(l instanceof Stream&&r instanceof Stream&&named(l.dict,"Subtype","Form")&&named(r.dict,"Subtype","Form")))continue;
    const d=l.dict.clone(ctx),dest=r.dict;
    const b=get(dest,"BBox");
    if(get(d,"BBox") instanceof Arr&&b instanceof Arr&&b.size()===4){
      const box=copy(d,"BBox");
      if(box.size()===4)for(const k of [2,3]){
        // Only an integer hundredth of a point at the far edge.
        replace(box,b,k,(x,y)=>y>=1&&y<=4096&&x===Math.round(x*100)/100&&
          x===Number(y.toPrecision(6))&&Math.abs(x-y)<=.00002001);
      }
    }
    if(get(get(d,"Resources"),"Font") instanceof Dict){
      await widths(copy(d,"Resources"),get(dest,"Resources"));
    }
    objects.set(key,ctx.register(Stream.of(d,l.contents)));
  }
  return same();
}

// Only enter this path if a normal render actually disagreed. The source
// is the stripped PDF. Nothing from this control is returned as a stamp.
// In a new document the altered entries are confined to the page under
// test. Prove the complete page again after serialization.
async function penControl(lib,bytes,count,clean,items,signal){
  const quota={nodes:220000,bytes:18*1024*1024,reprints:0};
  overlayCheck(bytes.length<=36*1024*1024);
  const doc=await lib.PDFDocument.load(bytes,{throwOnInvalidObject:true,updateMetadata:false});
  const pages=new Set();
  for(const r of items){
    if(r.bag.kind!=="pencil")continue;
    signal?.throwIfAborted();
    try{
      if(await penProofPage(lib,doc,r.old,clean,r.page,quota))pages.add(r);
    }catch{signal?.throwIfAborted()}
  }
  if(!pages.size)return null;
  const out=await doc.save({addDefaultPage:false,useObjectStreams:false});
  overlayCheck(out.length<=42*1024*1024);
  const check=await lib.PDFDocument.load(out,{throwOnInvalidObject:true,updateMetadata:false});
  for(const r of pages){
    try{if(samePageProgram(lib,check,r.old,clean,r.page))continue}
    catch{signal?.throwIfAborted()}
    pages.delete(r);
  }
  if(!pages.size)return null;
  return {pages,book:await layerDocument(out,count)};
}
async function verifyPenControl(prove,b,r,width,signal){
  const control=await prove();
  overlayCheck(control?.pages.has(r));
  signal?.throwIfAborted();
  // Check the same viewport that actually caused the disagreement.
  const left=await paperPixels(control.book,r.old,width);
  const right=await paperPixels(b,r.page,width);
  if(left.length!==right.length)return false;
  if(left.every((x,i)=>x===right[i]))return true;
  // The full content and resource graph has already been checked. A
  // raster which cannot reproduce itself may be retried, but can never
  // qualify on a near match. Require a repeated common, exact digest.
  return penTwin(await fingerprint(left),await fingerprint(right),
    ()=>fingerprintPrint(control.book,r.old,width,false),
    ()=>fingerprintPrint(b,r.page,width,false),signal);
}

// Limit a second comparison to the two identical serialized programs.
// A fixed discrepancy fails even if it affects only one colour bit.
async function penTwin(a,b,drawA,drawB,signal){
  const left=new Map([[a,1]]),right=new Map([[b,1]]);
  const store=(seen,k)=>seen.set(k,(seen.get(k)||0)+1);
  for(let i=0;i<4;i++){
    signal?.throwIfAborted();
    await nextPaint();
    if(i%2===0){store(right,await drawB());store(left,await drawA())}
    else{store(left,await drawA());store(right,await drawB())}
    for(const [hash,n] of left)if(n>=2&&right.get(hash)>=2)return true;
    if(i===1&&left.size===1&&right.size===1)break;
  }
  return false;
}
