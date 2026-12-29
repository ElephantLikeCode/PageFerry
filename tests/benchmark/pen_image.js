// A square may hold an entire page of transparent handwriting. Rebuild
// one mask and one RGB image, not the native editor's opaque drawing data.
// Retain the original PDF lock bits, transform and clipping operation.
function paperSquareReader(lib,get,name,number,list,pathData){
  const {PDFRawStream:Stream,PDFArray:Arr,PDFName:Name,PDFDict:Dict}=lib;
  let samples=24*1024*1024;
  const checked=new WeakMap();
  const shape=(v,labels)=>{
    const keys=new Set(labels.split(" "));
    inkRequire(v instanceof Dict&&v.keys().every(k=>keys.has(k.decodeText())));
  };
  // One common, constant sRGB profile. An arbitrary profile, including a
  // different RGB one, would require a separate colour management check.
  async function srgb(cs){
    if(name(cs)==="DeviceRGB")return null;
    inkRequire(cs instanceof Arr&&cs.size()===2&&name(cs.lookup(0))==="ICCBased");
    const obj=cs.lookup(1);
    if(checked.has(obj))return checked.get(obj);
    inkRequire(obj instanceof Stream);
    shape(obj.dict,"Length Filter N Alternate");
    inkRequire(number(get(obj.dict,"N"))===3&&name(get(obj.dict,"Alternate"))==="DeviceRGB");
    const bytes=await pathData(obj,4096);
    inkRequire(bytes.length===3144);
    const fp=await crypto.subtle.digest("SHA-256",bytes);
    const token=Array.from(new Uint8Array(fp),b=>b.toString(16).padStart(2,"0")).join("");
    inkRequire(token==="2b3aa1645779a9e634744faf9b01e9102b0c9b88fd6deced7934df86b949af7e");
    checked.set(obj,bytes);
    return bytes;
  }
  function header(v,gray){
    inkRequire(v instanceof Stream);
    const d=v.dict;
    shape(d,"Type Subtype Width Height ColorSpace BitsPerComponent Filter Interpolate Length"+(gray?"":" SMask"));
    inkRequire(name(get(d,"Type"))==="XObject"&&name(get(d,"Subtype"))==="Image"&&
      name(get(d,"Filter"))==="FlateDecode"&&number(get(d,"BitsPerComponent"))===8&&
      (!gray||name(get(d,"ColorSpace"))==="DeviceGray"));
    const interpolate=get(d,"Interpolate");
    inkRequire(!interpolate||interpolate===lib.PDFBool.True||interpolate===lib.PDFBool.False);
    const dims=[number(get(d,"Width")),number(get(d,"Height"))];
    inkRequire(dims.every(n=>Number.isSafeInteger(n)&&n>=4&&n<=4096));
    return [...dims,interpolate===lib.PDFBool.True];
  }
  // Parse the whole form. Only a tight clip, optional standard rendering
  // intent and positive axis-aligned placement may reach the writer.
  function placement(src,bbox,label){
    inkRequire(src.every(c=>c===9||c===10||c===13||c>=32&&c<127));
    const parts=String.fromCharCode(...src).trim().split(/\s+/);
    let k=0;
    const want=v=>inkRequire(parts[k++]===v);
    const read=()=>{
      const v=parts[k++];
      inkRequire(/^(?:[0-9]{1,5}(?:\.[0-9]{1,8})?|\.[0-9]{1,8})$/.test(v));
      return Number(v);
    };
    if(parts[0]==="q"&&parts[1]==="Q")k=2;
    want("q");want("0");want("0");
    const cw=read(),ch=read();
    want("re");want("W");want("n");
    const perceptual=parts[k]==="/Perceptual";
    if(perceptual){want("/Perceptual");want("ri")}
    want("q");
    const w=read();want("0");want("0");
    const h=read(),x=read(),y=read();
    want("cm");want("/"+label);want("Do");want("Q");want("Q");
    inkRequire(k===parts.length&&[cw,ch,w,h].every(v=>v>=1)&&
      Math.abs(bbox[2]-cw)<=1.01&&Math.abs(bbox[3]-ch)<=1.01&&
      x<=3&&y<=3&&Math.abs(cw-w-x)<=3&&Math.abs(ch-h-y)<=3);
    const fmt=v=>lib.PDFNumber.of(v).toString();
    const ops=["q","0","0",fmt(cw),fmt(ch),"re","W","n"];
    if(perceptual)ops.push("/Perceptual","ri");
    ops.push("q",fmt(w),"0","0",fmt(h),fmt(x),fmt(y),"cm","/Im0","Do","Q","Q");
    return {w,h,x,y,rx:Math.min(bbox[2],cw),ry:Math.min(bbox[3],ch),
      bytes:new TextEncoder().encode(ops.join(" ")+"\n")};
  }
  return async (d,rect,view)=>{
    // Private editor data is intentionally not resolved or deserialized.
    inkRequire(d.has(Name.of("AAPL:AKExtras")));
    shape(d,"Type Subtype AP Border Rect F AAPL:AKExtras DA M NM P BS");
    inkRequire(name(get(d,"Subtype"))==="Square"&&number(get(d,"F"))===708);
    // A few readers include up to one pen width of completely transparent
    // padding in the Rect. Only allow it if every painted sample plus
    // interpolation room is still visible. Never trim the image.
    const gap=[rect[0]-view[0],rect[1]-view[1],view[2]-rect[2],view[3]-rect[3]];
    inkRequire(Math.min(...gap)>=-8);
    const bs=get(d,"BS"),ap=get(d,"AP");
    shape(bs,"W S Type");
    inkRequire(number(get(bs,"W"))===0&&(!get(bs,"S")||name(get(bs,"S"))==="S")&&
      identicalArray(list(get(d,"Border"),3),[0,0,0]));
    shape(ap,"N");
    const form=get(ap,"N");
    inkRequire(form instanceof Stream);
    shape(form.dict,"Type Subtype FormType Length Filter BBox Resources");
    inkRequire(name(get(form.dict,"Type"))==="XObject"&&name(get(form.dict,"Subtype"))==="Form"&&
      number(get(form.dict,"FormType"),1)===1);
    const box=list(get(form.dict,"BBox"),4);
    inkRequire(box.length===4&&box[0]===0&&box[1]===0&&[0,1].every(i=>
      box[i+2]>=1&&box[i+2]<=8192&&Math.abs(rect[i+2]-rect[i]-box[i+2])<=1.01));
    const res=get(form.dict,"Resources");
    shape(res,"ProcSet XObject");
    const obj=get(res,"XObject");
    inkRequire(obj instanceof Dict&&obj.keys().length===1);
    const key=obj.keys()[0],token=name(key);
    inkRequire(/^Im[0-9]{1,6}$/.test(token));
    const plan=placement(await pathData(form,1024),box,token);
    const image=obj.lookup(key),dims=header(image,false);
    const mask=get(image.dict,"SMask");
    inkRequire(identicalArray(dims,header(mask,true)));
    const [w,h,smooth]=dims,n=w*h;
    inkRequire(n<=4194304&&n<=samples&&w<=plan.w*8&&h<=plan.h*8&&
      w*4>=plan.w&&h*4>=plan.h&&Math.abs((w*plan.h)/(h*plan.w)-1)<=.1);
    const profile=await srgb(get(image.dict,"ColorSpace"));
    samples-=n;
    const alpha=await pathData(mask,n+65536);
    inkRequire(alpha.length===n);
    const rgb=await pathData(image,3*n+65536);
    inkRequire(rgb.length===n*3);
    const colors=new Set();
    let count=0,visible=0,left=w,top=h,right=0,bottom=0;
    for(let i=0;i<n;i++){
      const j=i*3;
      const color=(rgb[j]<<16)|(rgb[j+1]<<8)|rgb[j+2];
      if(!alpha[i]){inkRequire(color===0);continue}
      // A clipped note could expose previously invisible marks when
      // moved. Require every nontransparent sample to fit inside the
      // depicted portion of the source form, not just its outer frame.
      const col=i%w,line=Math.floor(i/w);
      left=Math.min(left,col);top=Math.min(top,line);
      right=Math.max(right,col+1);bottom=Math.max(bottom,line+1);
      colors.add(color);
      inkRequire(colors.size<=256);
      count++;
      if(alpha[i]>=48)visible++;
    }
    inkRequire(count>=8&&visible>=6&&count<=n*.6);
    const dx=plan.w/w,dy=plan.h/h;
    const x1=plan.x+left*dx,x2=plan.x+right*dx;
    const y1=plan.y+(h-bottom)*dy,y2=plan.y+(h-top)*dy;
    const sx=(rect[2]-rect[0])/box[2],sy=(rect[3]-rect[1])/box[3];
    const insets=[x1*sx,y1*sy,(box[2]-x2)*sx,(box[3]-y2)*sy];
    const padding=[Math.max(.5,sx*dx),Math.max(.5,sy*dy)];
    if(x2>plan.rx+.0001||y2>plan.ry+.0001||
       gap.some((g,i)=>g<0&&g+insets[i]<padding[i%2])){
      const e=new Error("A drawing extends beyond the visible sheet");
      e.croppedPaper=true;
      throw e;
    }
    const paint={w,h,smooth,profile,rgb:await overlayZip(rgb),alpha:await overlayZip(alpha)};
    return {paint,bytes:plan.bytes,bbox:box,weight:4*n+plan.bytes.length};
  };
}

function paperSquareForm(ctx,ap,resources,base){
  const {w,h,smooth,profile,rgb,alpha}=ap.paint;
  let space="DeviceRGB";
  if(profile){
    if(!resources.has(profile)){
      resources.set(profile,ctx.register(ctx.flateStream(profile,{N:3,Alternate:"DeviceRGB"})));
    }
    space=["ICCBased",resources.get(profile)];
  }
  const common={Type:"XObject",Subtype:"Image",Width:w,Height:h,BitsPerComponent:8,Filter:"FlateDecode"};
  if(smooth)common.Interpolate=true;
  const mask=ctx.register(ctx.stream(alpha,{...common,ColorSpace:"DeviceGray"}));
  const image=ctx.register(ctx.stream(rgb,{...common,ColorSpace:space,SMask:mask}));
  return ctx.register(ctx.flateStream(ap.bytes,{...base,BBox:ap.bbox,Resources:{XObject:{Im0:image}}}));
}
