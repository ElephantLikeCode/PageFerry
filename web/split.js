// A detached page overlay is neither editable ink nor an automatic match.
// These readers recognize a small number of validated painting programs.
// Do not copy an object graph, fonts, metadata, arbitrary image bytes,
// hidden source text, actions, or a content stream into the output PDF.
function overlayCheck(ok){
  if(!ok)throw Error("无法确认这一层只包含笔迹。");
}
const overlayNumber=x=>{
  overlayCheck(/^-?(?:\d{1,6}(?:\.\d{0,12})?|\.\d{1,12})$/.test(x));
  const n=Number(x);
  overlayCheck(Number.isFinite(n)&&Math.abs(n)<=30000);
  return n;
};
async function overlayInflate(st,lib,cap){
  const get=k=>st.dict.lookup(lib.PDFName.of(k));
  const filter=get("Filter"),raw=st.contents;
  overlayCheck(!get("DecodeParms")&&!get("F")&&!get("FFilter")&&!get("FDecodeParms")&&
    get("Length")?.asNumber?.()===raw.length&&raw.length<=cap);
  if(!filter)return raw.slice();
  overlayCheck(filter===lib.PDFName.of("FlateDecode"));
  const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const data=[];let n=0;
  try{
    for(;;){
      const {done,value}=await stream.read();
      if(done)break;
      n+=value.length;overlayCheck(n<=cap);
      data.push(value);
    }
  }finally{await stream.cancel().catch(()=>{})}
  const out=new Uint8Array(n);
  let at=0;
  for(const chunk of data){out.set(chunk,at);at+=chunk.length}
  return out;
}
async function overlayZip(bytes){
  const compressed=new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(compressed).arrayBuffer());
}
function overlayReader(doc,lib,signal,core){
  const {PDFName:Name,PDFRawStream:Stream,PDFDict:Dict,PDFArray:Arr}=lib;
  const get=(d,k)=>d?.lookup?.(Name.of(k));
  const number=(d,k)=>get(d,k)?.asNumber?.();
  const name=(d,k)=>get(d,k)?.decodeText?.();
  const plain=(d,keys)=>{
    const set=new Set(keys.split(" "));
    overlayCheck(d instanceof Dict&&d.size!==0&&d.keys().length>0&&
      d.keys().every(k=>set.has(k.decodeText())));
  };
  const box=(v,view)=>{
    overlayCheck(v instanceof Arr&&v.size()===4);
    for(let i=0;i<4;i++)overlayCheck(Math.abs(v.lookup(i)?.asNumber?.()-view[i])<.002);
  };
  const decode=bytes=>{
    overlayCheck(bytes.every(c=>(c>=32&&c<=126)||c===9||c===10||c===13));
    return new TextDecoder().decode(bytes).trim().replace(/\s+/g," ");
  };
  const paint=(res,token)=>{
    overlayCheck(/^\/(?:FXE|Gs)\d{1,6}$/.test(token));
    const d=get(get(res,"ExtGState"),token.slice(1));
    plain(d,"Type ca CA BM");
    if(get(d,"Type"))overlayCheck(name(d,"Type")==="ExtGState");
    const op={Type:"ExtGState"};
    for(const k of ["ca","CA"]){
      if(!get(d,k))continue;
      const v=number(d,k);
      overlayCheck(Number.isFinite(v)&&v>.03&&v<=1);
      op[k]=v;
    }
    if(get(d,"BM")){
      const mode=name(d,"BM");
      overlayCheck(["Darken","Normal","Multiply"].includes(mode));
      op.BM=mode;
    }
    return op;
  };
  const bounds=()=>[Infinity,Infinity,-Infinity,-Infinity];
  const widen=(r,x,y)=>{
    r[0]=Math.min(r[0],x);r[1]=Math.min(r[1],y);r[2]=Math.max(r[2],x);r[3]=Math.max(r[3],y);
  };
  // A single complete image. Rebuild RGB and alpha samples in fresh
  // streams after clearing invisible pixels. Never export the original
  // compressed data, ancillary dictionaries, or a source image file.
  async function image(st,m,bag,view){
    overlayCheck(st instanceof Stream&&bag.images.length<12);
    const d=st.dict,mask=get(d,"SMask");
    overlayCheck(mask instanceof Stream);
    const w=number(d,"Width"),h=number(d,"Height");
    const n=w*h;
    overlayCheck(Number.isInteger(w)&&Number.isInteger(h)&&Math.min(w,h)>=12&&Math.max(w,h)<=9000&&
      n<=7500000&&(bag.samples+=n)<=14000000);
    const base="Type Subtype Width Height BitsPerComponent ColorSpace Length Filter";
    const channel=async (s,mono)=>{
      const item=s.dict;
      plain(item,base+(mono?"":" SMask"));
      overlayCheck(name(item,"Type")==="XObject"&&name(item,"Subtype")==="Image"&&
        name(item,"ColorSpace")===(mono?"DeviceGray":"DeviceRGB")&&
        number(item,"Width")===w&&number(item,"Height")===h&&number(item,"BitsPerComponent")===8);
      const expected=mono?n:3*n;
      const bytes=await overlayInflate(s,lib,expected+65536);
      overlayCheck(bytes.length===expected);return bytes;
    };
    const a=await channel(mask,true);
    const [sx,sy,left,bottom]=m;
    let min=w,top=h,max=-1,end=-1,live=0,opaque=0;
    for(let i=0;i<n;i++){
      const value=a[i];if(!value)continue;
      const x=i%w,y=(i-x)/w;
      // Some editors give the backing bitmap a few pixels of padding.
      // Discard the entire sample if any part would fall outside the
      // original page. Do not carry a clipped border to a larger page.
      if(left+sx*x/w<0||left+sx*(x+1)/w>view[2]||
          bottom+sy*(h-y-1)/h<0||bottom+sy*(h-y)/h>view[3]){a[i]=0;continue}
      live++;
      if(value>=241)opaque++;
      if(min>x)min=x;if(max<x)max=x;if(top>y)top=y;if(end<y)end=y;
    }
    // A scanned background, photo, or opaque label must stay behind.
    overlayCheck(live>=8&&live<n*.36&&opaque<n*.095);
    const rgb=await channel(st,false);
    // Canonical transparent black. Do not retain source colour under
    // zero coverage, even if the source image contains such samples.
    for(let i=0;i<n;i++)if(!a[i])rgb[3*i]=rgb[3*i+1]=rgb[3*i+2]=0;
    signal?.throwIfAborted();
    const item={w,h,alpha:await overlayZip(a),rgb:await overlayZip(rgb)};
    const id=bag.images.push(item);
    widen(bag.bounds,left+sx*min/w,bottom+sy*(h-end-1)/h);
    widen(bag.bounds,left+sx*(max+1)/w,bottom+sy*(h-top)/h);
    bag.ink+=live*sx*sy/n;
    return "/L"+id+" Do";
  }
  async function photoFrame(st,r,view,bag,nested=false){
    overlayCheck(st instanceof Stream);
    const pieces=decode(await overlayInflate(st,lib,800)).split(" ");
    let i=0;
    const word=()=>pieces[i++];
    const take=t=>overlayCheck(word()===t);
    const style=()=>{
      const token=word();
      overlayCheck(/^\/FXE\d{1,6}$/.test(token));take("gs");
      // An absent gs changes no graphics state in the local renderer.
      // Only emulate omission for a missing key in this image-only
      // dialect. Never accept an unknown/invalid state definition.
      const group=get(r,"ExtGState");
      if(group instanceof Dict&&!group.has(Name.of(token.slice(1)))){
        bag.omitted=true;return "";
      }
      const values=paint(r,token);
      return "/G"+bag.gs.push(values)+" gs";
    };
    const ops=["q"];
    for(const x of "q 0 0 0 RG 0 0 0 rg 1 w 0 J 0 j".split(" "))take(x);
    ops.push(style());take("q");ops.push("q");
    if(nested){
      for(const x of "0 0 0 rg 0 0 0 RG".split(" "))take(x);
    }else if(/^\/FXE\d+$/.test(pieces[i]))ops.push(style());
    let matrix;
    if(!pieces[i]?.startsWith("/")){
      matrix=Array.from({length:6},()=>overlayNumber(word()));
      take("cm");
      const [w,c1,c2,h,x,y]=matrix;
      overlayCheck(c1===0&&c2===0&&w>0&&h>0&&x>=-10&&y>=-10&&x+w<=view[2]+10&&y+h<=view[3]+10);
      ops.push(matrix.map(num).join(" ")+" cm");
    }
    const id=word();
    overlayCheck(/^\/FXX[0-9]{1,6}$/.test(id));take("Do");take("Q");take("Q");
    overlayCheck(i===pieces.length);
    const x=get(get(r,"XObject"),id.slice(1));
    overlayCheck(x instanceof Stream);
    if(matrix){
      const [w,,,h,l,b]=matrix;
      ops.push(await image(x,[w,h,l,b],bag,view));
    }else{
      const d=x.dict;
      plain(d,"Type Subtype FormType Filter Length BBox Resources Matrix");
      overlayCheck(!nested&&name(d,"Type")==="XObject"&&name(d,"Subtype")==="Form"&&number(d,"FormType")===1);
      box(get(d,"BBox"),view);
      const tm=get(d,"Matrix");
      if(tm)overlayCheck(tm instanceof Arr&&tm.size()===6&&[1,0,0,1,0,0].every((v,k)=>tm.lookup(k)?.asNumber?.()===v));
      const res=get(d,"Resources");plain(res,"XObject ExtGState");
      ops.push(await photoFrame(x,res,view,bag,true));
    }
    return ops.concat(["Q Q"]).join(" ");
  }
  // Quartz often writes one terminal, independently clipped paint
  // group per pen colour. A literal, nested program or missing colour
  // resource must never become part of a destination form.
  const validColor=async (r,key)=>{
    overlayCheck(/^\/Cs[0-9]{1,5}$/.test(key));
    const space=get(get(r,"ColorSpace"),key.slice(1));
    if(space===Name.of("DeviceRGB"))return;
    overlayCheck(space instanceof Arr&&space.size()===2&&space.lookup(0)===Name.of("ICCBased"));
    const profile=space.lookup(1);
    overlayCheck(profile instanceof Stream&&number(profile.dict,"N")===3);
    const bytes=await overlayInflate(profile,lib,128000);
    const stamp=(o,l)=>String.fromCharCode(...bytes.subarray(o,o+l));
    overlayCheck(bytes.length>=132&&stamp(36,4)==="acsp"&&stamp(16,4)==="RGB ");
    // Use three process channels, not the original profile. The preview
    // shows the actual generated result; colour management can differ.
  };
  async function vectors(form,r,view,bag){
    const v=await overlayInflate(form,lib,4000000);
    const str=new TextDecoder("latin1").decode(v);
    const marker=/(?:^|\s)q\s+0\s+0\s+([.0-9]+)\s+([.0-9]+)\s+re\s+W\s+n\s+(\/Cs\d+)\s+cs\s+/g;
    const spans=Array.from(str.matchAll(marker));
    if(!spans.length||spans.length>180)return;
    // A group may end with an unrelated drawing. Never skip over it.
    const ops=[];let end=v.length;
    for(let j=spans.length-1;j>=0;j--){
      const m=spans[j];
      const start=m.index+m[0].length;
      // Earlier matching clips may contain page text. They terminate
      // this suffix; they are never parsed as hand-drawn paths.
      if(end-start>2000000||end<=start)break;
      const body=str.slice(start,end).trim();
      if(!/^[a-zA-Z0-9. +/\-\r\n\t]+$/.test(body)||!/\bf\s+Q$/.test(body)||
        /\b(?:Do|BT|ET|Tf|TJ|q|Tm|cm|S|re|W|Tj)\b/.test(body))break;
      const tokens=body.split(/\s+/);
      if(tokens.length>250000||Math.abs(overlayNumber(m[1])-view[2])>.003||Math.abs(overlayNumber(m[2])-view[3])>.003)break;
      await validColor(r,m[3]);
      let current=false,painted=0,hasCurve=false,haveColor=false;
      const path=["q"];let args=[];
      for(const t of tokens.slice(0,-1)){
        if(t[0]==="/"||/^[0-9.-]/.test(t)){
          overlayCheck(args.length<6);
          args.push(t[0]==="/"?t:overlayNumber(t));
          continue;
        }
        if(t==="gs"){
          overlayCheck(!current&&args.length===1&&typeof args[0]==="string"&&bag.gs.length<256);
          path.push("/G"+bag.gs.push(paint(r,args[0]))+" gs");
        }else{
          const size={sc:3,m:2,l:2,c:6,h:0,f:0};
          overlayCheck(Object.hasOwn(size,t)&&args.length===size[t]&&args.every(Number.isFinite));
          if(t==="sc"){
            overlayCheck(!current&&args.every(v=>v>=0&&v<=1));haveColor=true;
          }else{
            overlayCheck(haveColor);
            if(t==="m")current=true;
            if(t==="c")hasCurve=true;
            overlayCheck(current);
            if(t==="f"){painted++;current=false}
            for(let n=0;n<args.length;n+=2){
              const x=args[n],y=args[n+1];
              overlayCheck(x>=-12&&y>=-12&&x<=view[2]+12&&y<=view[3]+12);
              widen(bag.bounds,x,y);
            }
          }
          path.push(...args.map(num),t==="sc"?"rg":t);
        }
        args=[];
      }
      overlayCheck(!current&&!args.length&&painted>0&&hasCurve);
      bag.ink+=painted;
      path.push("Q");ops.unshift(path.join(" "));
      end=m.index;
    }
    if(!ops.length)return;
    const prefix=str.slice(0,end).trim();
    // Require the preceding article to finish in its own graphics
    // context, not a string, inline image, or text object.
    overlayCheck(prefix.endsWith(" Q")||/\sQ$/.test(prefix));
    overlayCheck(/\b(?:Tj|TJ)\b/.test(prefix));
    bag.recipe=ops.join("\n");bag.parts=ops.length;
    bag.replace=()=>doc.context.register(doc.context.flateStream(v.slice(0,end)));
    return bag;
  }
  const prefix=/^q 0 0 0 RG 0 0 0 rg 1 w 0 J 0 j \/FXE\d+ gs q /;
  return async (index,view)=>{
    signal?.throwIfAborted();
    if(view[0]||view[1]||Math.min(view[2],view[3])<90||Math.max(view[2],view[3])>2500)return null;
    const node=doc.getPage(index).node;
    const r=node.Resources(),content=node.Contents();
    if(!r||!content)return null;
    const base={bounds:bounds(),gs:[],images:[],samples:0,ink:0};
    if(content instanceof Stream||content instanceof Arr&&content.size()===1){
      const form=content instanceof Stream?content:content.lookup(0);
      return await vectors(form,r,view,{...base,kind:"vector"});
    }
    if(!(content instanceof Arr)||content.size()>120)return null;
    const layer=await placedPen({lib,doc,core,signal,plain,get,number,name,box,paint,decode},
      node,content,view,{...base,kind:"pencil",bounds:bounds(),gs:[]});
    if(layer)return layer;
    const bag={...base,kind:"image"},commands=[];
    let len=content.size();
    while(len>1){
      const st=content.lookup(len-1);
      if(!(st instanceof Stream)||st.contents.length>800)break;
      let check="";
      try{check=decode(await overlayInflate(st,lib,800))}catch{break}
      if(!prefix.test(check)||!check.includes("/FXX"))break;
      const cmd=await photoFrame(st,r,view,bag);
      commands.unshift(cmd);len--;
    }
    if(!commands.length)return null;
    bag.parts=commands.length;bag.recipe=commands.join("\n");
    bag.replace=()=>{
      const keep=Arr.withContext(doc.context);
      for(let j=0;j<len;j++)keep.push(content.get(j));
      return keep;
    };
    return bag;
  };
}

// The annotation lives on a clean copy. Its only appearance is regenerated
// from the small validated paint language or unassociated colour samples.
function pasteLayer(ctx,slot,doc,lib,tag,prepared=pdfTime()){
  const {bag,page,shift,rect,view}=slot;
  const resources={};
  if(bag.gs.length)resources.ExtGState=Object.fromEntries(bag.gs.map((v,i)=>["G"+(i+1),v]));
  if(bag.images.length){
    const items={};
    for(const [i,v]of bag.images.entries()){
      const header={Type:"XObject",Subtype:"Image",Width:v.w,Height:v.h,BitsPerComponent:8,Filter:"FlateDecode"};
      const alpha=ctx.register(ctx.stream(v.alpha,{...header,ColorSpace:"DeviceGray"}));
      items["L"+(i+1)]=ctx.register(ctx.stream(v.rgb,{...header,SMask:alpha,ColorSpace:"DeviceRGB"}));
    }
    resources.XObject=items;
  }
  const program="q 1 0 0 1 "+shift.map(num).join(" ")+" cm\n0 0 "+view.slice(2).map(num).join(" ")+" re W n\n"+bag.recipe+"\nQ\n";
  const base={Type:"XObject",Subtype:"Form",FormType:1,BBox:rect,Resources:resources};
  const ap=ctx.register(ctx.flateStream(program,base));
  const dst=doc.getPage(page);
  const note=ctx.obj({Type:"Annot",Subtype:"Stamp",Rect:rect,Name:"PageFerryCopy",
    P:dst.ref,F:4,NM:lib.PDFString.of(tag),M:lib.PDFString.of(prepared),
    Contents:lib.PDFHexString.fromText("纸面笔迹副本。按页保留外观，无法还原原批注记录。"),
    AP:{N:ap}});
  putAnnotation(dst,ctx.register(note));
}
