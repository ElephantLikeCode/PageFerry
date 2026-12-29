// Only passive path data crosses from the old file. Do not carry documents,
// page dictionaries, metadata, actions, links or arbitrary resource graphs.
function inkFail(){
  throw Error("此页手写批注的笔触或外观不在支持范围内。");
}
const inkRequire=ok=>{if(!ok)inkFail()};
const finiteInk=v=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<1000000;
const inkOps=new Set(("q Q cm w J j M d i gs m l c v y h re S s f F f* B B* b b* n W W* "+
  "CS cs SC sc SCN scn G g RG rg K k").split(" "));
// A compact whitelist for path drawing. Reject text, images, comments
// containing payloads, strings, annotations and unknown external resources.
function cleanPaths(bytes,resources){
  inkRequire(bytes.length>0&&bytes.length<2_500_000);
  let depth=0,arr=0,items=0,paint=0,lastName="",draws=0;
  const src=new TextDecoder("latin1").decode(bytes);
  inkRequire(!/[^\t\n\f\r -~]/.test(src));
  const allowed=new Set(["DeviceRGB","DeviceGray","DeviceCMYK",
    ...Object.keys(resources.ColorSpace),...Object.keys(resources.ExtGState),...Object.keys(resources.XObject)]);
  const tokens=src.replace(/%[^\r\n]*/g," ").replace(/([\[\]])/g," $1 ").replaceAll("/"," /").trim().split(/\s+/);
  for(const t of tokens){
    if(/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)){
      inkRequire(finiteInk(+t)&&++items<=256);
    }else if(t[0]==="/"){
      lastName=t.slice(1);
      inkRequire(allowed.has(lastName)&&++items<=16);
    }else if(t==="["){inkRequire(!arr);arr=1}
    else if(t==="]"){inkRequire(arr);arr=0}
    else{
      if(t==="Do"){
        inkRequire(!arr&&items===1&&Object.hasOwn(resources.XObject,lastName)&&++draws<=1);
        paint++;
      }else inkRequire(!arr&&inkOps.has(t));
      lastName="";
      if(t==="q")inkRequire(++depth<=64);
      if(t==="Q")inkRequire(--depth>=0);
      if(["S","s","f","F","f*","B","B*","b","b*"].includes(t))paint++;
      items=0;
    }
  }
  inkRequire(!arr&&!depth&&!items&&paint>0);
  return new TextEncoder().encode(tokens.join(" ")+"\n");
}
// A small family of pen tools ends a zlib stream with a SYNC_FLUSH
// instead of the final block and checksum. This is not a general PDF
// decoder. Only a verified path grammar may consume the recovery bytes.
async function boundedPathStream(parts,method,limit){
  const rd=new Blob(parts).stream().pipeThrough(new DecompressionStream(method)).getReader();
  const chunks=[];
  let size=0;
  for(;;){
    const part=await rd.read();
    if(part.done)break;
    size+=part.value.length;
    if(size>limit){await rd.cancel();inkFail()}
    chunks.push(part.value);
  }
  const buf=new Uint8Array(size);
  let k=0;
  for(const data of chunks){buf.set(data,k);k+=data.length}
  return buf;
}

// Only serialize our own numeric path program. No free names, resources,
// colour state, text, inline image, transform or unknown operator.
function finishedSpline(core,bytes,hint){
  const {rect,strokes,color}=hint;
  const src=new TextDecoder("latin1").decode(bytes);
  inkRequire(!/[^\t\n\r 0-9+.\-RGmclJS]/.test(src));
  const ops=src.trim().split(/\s+/);
  const out=[],bounds=new Float64Array(rect);
  let i=0;
  function read(n,cmd){
    const nums=[];
    for(let j=0;j<n;j++){
      const t=ops[i++];
      inkRequire(t&&t.length<=18&&/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)&&finiteInk(+t));
      nums.push(+t);
    }
    inkRequire(ops[i++]===cmd);
    out.push([...nums.map(x=>x.toFixed(7)),cmd].join(" "));
    return nums;
  }
  inkRequire(closeShape(read(3,"RG"),color));
  let painted=0;
  for(const path of strokes){
    inkRequire(path.length>=4);
    if(ops[i+1]==="J"){
      // A stationary tap uses a round line cap, then resets the cap.
      inkRequire(read(1,"J")[0]===1&&path.length===4);
      const a=read(2,"m"),z=read(2,"l");
      inkRequire(identicalArray(a,z)&&closeShape(path,[...a,...z])&&
        a.every((x,k)=>x>=rect[k]&&x<=rect[k+2]));
      read(0,"S");
      inkRequire(read(1,"J")[0]===0);
      continue;
    }
    painted++;
    const knots=read(2,"m");
    while(ops[i]!=="S"){
      inkRequire(knots.length<2+(path.length/2-1)*6);
      knots.push(...read(6,"c"));
    }
    i++;
    inkRequire(core.splineTrace(new Float64Array(path),new Float64Array(knots),bounds));
    out.push("S");
  }
  inkRequire(i===ops.length&&painted);
  const data=new TextEncoder().encode(out.join("\n")+"\n");
  inkRequire(data.length<=2_500_000);
  return data;
}
async function inkReader(book,highlights=false){
  const {lib}=await engine();
  const src=await (highlights&&book.programSource||lib.PDFDocument.load(book.bytes,{updateMetadata:false,throwOnInvalidObject:false}));
  const {PDFName:Name,PDFArray:Arr,PDFDict:Dict,PDFRawStream:Stream}=lib;
  const ctx=src.context;
  const get=(d,k)=>d?.lookup(Name.of(k)),name=v=>v instanceof Name?v.decodeText():"";
  const val=v=>v?.asNumber?.();
  const number=(v,fallback)=>{
    const n=v==null?fallback:val(v);
    inkRequire(finiteInk(n));
    return n;
  };
  const list=(v,cap=40)=>{
    inkRequire(v instanceof Arr&&v.size()<=cap);
    return Array.from({length:v.size()},(_,i)=>number(v.lookup(i)));
  };
  const resName=k=>{
    const key=k.decodeText();
    inkRequire(/^[A-Za-z][A-Za-z0-9_-]{0,42}$/.test(key)&&!(key in Object.prototype));
    return key;
  };
  const profiles=new Map();
  const pathData=async (v,limit,recover=null)=>{
    inkRequire(v instanceof Stream);
    const raw=v.getContents(),f=get(v.dict,"Filter");
    inkRequire(raw.length<=limit&&!get(v.dict,"DecodeParms"));
    if(!f)return raw.slice();
    inkRequire(name(f)==="FlateDecode"||f instanceof Arr&&f.size()===1&&name(f.lookup(0))==="FlateDecode");
    try{return await boundedPathStream([raw],"deflate",limit)}
    catch(e){
      // A valid zlib stream, an arbitrary truncation, a bogus Length or a
      // bad checksum is never fed to a more permissive general decoder.
      if(!recover||name(f)!=="FlateDecode"||raw.length<12||number(get(v.dict,"Length"))!==raw.length||
         raw[0]!==120||raw[1]!==156||raw.at(-4)!==0||raw.at(-3)!==0||raw.at(-2)!==255||raw.at(-1)!==255)throw e;
      const blocks=raw.subarray(2);
      const bytes=await boundedPathStream([blocks,new Uint8Array([3,0])],"deflate-raw",limit);
      // A whole raw stream with a broken wrapper must not qualify.
      let done=false;
      try{await boundedPathStream([blocks],"deflate-raw",limit);done=true}catch{}
      inkRequire(!done);
      return recover(bytes);
    }
  };
  const colors=async v=>{
    const tone=name(v);
    if(["DeviceRGB","DeviceGray","DeviceCMYK"].includes(tone))return tone;
    inkRequire(v instanceof Arr&&v.size()===2&&name(v.lookup(0))==="ICCBased");
    const p=v.lookup(1);
    if(profiles.has(p))return profiles.get(p);
    inkRequire(p instanceof Stream);
    const n=number(get(p.dict,"N"));
    inkRequire([1,3,4].includes(n));
    const bytes=await pathData(p,1024*1024);
    const tag=String.fromCharCode(...bytes.slice(16,20));
    inkRequire(bytes.length>=128&&new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0)===bytes.length&&
      String.fromCharCode(...bytes.slice(36,40))==="acsp"&&tag===({1:"GRAY",3:"RGB ",4:"CMYK"})[n]);
    const profile={bytes,n};
    profiles.set(p,profile);
    return profile;
  };
  async function appearanceOf(d,hint){
    const ap=get(d,"AP");
    if(!ap)return null;
    inkRequire(ap instanceof Dict);
    const form=get(ap,"N");
    if(!form&&ap.keys().length===0)return null;
    return passiveForm(form,0,false,ap.keys().length===1?hint:null);
  }
  const typed=typedNoteReader(lib,get,name,number,list,pathData);
  async function passiveForm(form,depth,note=false,hint=null){
    inkRequire(depth<=3);
    inkRequire(form instanceof Stream&&name(get(form.dict,"Subtype"))==="Form");
    const bbox=list(get(form.dict,"BBox"),4);
    inkRequire(bbox.length===4&&bbox[2]>bbox[0]&&bbox[3]>bbox[1]);
    const matrix=get(form.dict,"Matrix")?list(get(form.dict,"Matrix"),6):null;
    inkRequire(!matrix||matrix.length===6);
    const r=get(form.dict,"Resources");
    const group=get(form.dict,"Group");
    if(group)inkRequire(group instanceof Dict&&name(get(group,"S"))==="Transparency"&&
      group.keys().every(k=>["S","Type"].includes(k.decodeText())));
    if(note){
      inkRequire(form.dict.keys().every(k=>["Type","Subtype","FormType","BBox","Matrix","Group","Resources","Length","Filter"].includes(k.decodeText())));
      inkRequire(r instanceof Dict&&number(get(form.dict,"FormType"),1)===1&&
        (!matrix||Math.abs(matrix[0]*matrix[3]-matrix[1]*matrix[2])>1e-8));
    }
    const resources={ColorSpace:{},ExtGState:{},XObject:{}};
    let weight=0;
    if(r){
      inkRequire(r instanceof Dict&&r.keys().every(k=>["ColorSpace","ExtGState","ProcSet",note?"Font":"XObject"].includes(k.decodeText())));
      const cs=get(r,"ColorSpace"),gs=get(r,"ExtGState"),x=get(r,"XObject");
      if(x){
        inkRequire(x instanceof Dict&&x.keys().length<=1);
        for(const k of x.keys()){
          const child=await passiveForm(x.lookup(k),depth+1);
          resources.XObject[resName(k)]=child;weight+=child.weight;
        }
      }
      if(cs){
        inkRequire(cs instanceof Dict&&cs.keys().length<=8);
        for(const k of cs.keys())resources.ColorSpace[resName(k)]=await colors(cs.lookup(k));
      }
      if(gs){
        inkRequire(gs instanceof Dict&&gs.keys().length<=16);
        for(const k of gs.keys()){
          const data=gs.lookup(k);
          inkRequire(data instanceof Dict&&data.keys().every(key=>["BM","Type","CA","ca","AIS"].includes(key.decodeText())));
          const spec={Type:"ExtGState"};
          if(get(data,"AIS"))inkRequire(get(data,"AIS")===lib.PDFBool.False);
          if(get(data,"BM")){
            spec.BM=name(get(data,"BM"));inkRequire(["Multiply","Normal","Darken","Screen"].includes(spec.BM));
          }
          for(const op of ["CA","ca"])if(get(data,op)){
            spec[op]=number(get(data,op));inkRequire(spec[op]>=0&&spec[op]<=1);
          }
          resources.ExtGState[resName(k)]=spec;
        }
      }
    }
    const fallback=hint&&depth===0&&!group&&matrix&&closeShape(bbox,hint.rect)&&
      closeShape(matrix,[1,0,0,1,-bbox[0],-bbox[1]])&&identicalArray(matrix.slice(0,4),[1,0,0,1])&&
      r instanceof Dict&&r.keys().every(k=>k.decodeText()==="ProcSet")&&
      name(get(form.dict,"Type"))==="XObject"&&number(get(form.dict,"FormType"),1)===1&&
      form.dict.keys().every(k=>["Type","Subtype","FormType","BBox","Matrix","Resources","Length","Filter"].includes(k.decodeText()))?
      bytes=>finishedSpline(book.core,bytes,hint):null;
    if(note&&hint)inkRequire(!group&&!matrix&&closeShape(bbox,hint.rect)&&
      r.keys().length===1&&r.has(lib.PDFName.of("Font")));
    const bytes=note?await typed.program(resources,r,await pathData(form,100000),hint):
      cleanPaths(await pathData(form,2_500_000,fallback),resources);
    return {bytes,resources,bbox,matrix,transparent:!!group,weight:bytes.length+weight};
  }
  if(highlights){
    // A fixed drawing template may consume measured coordinates only.
    // No resource or existing appearance program reaches the serializer.
    const limited=d=>d instanceof Dict&&d.keys().length<=12;
    return async (r,quad,alpha)=>{
      const ref=/^(\d+)R(\d*)$/.exec(r.id);
      if(!ref)return;
      const d=ctx.lookup(lib.PDFRef.of(+ref[1],+ref[2]));
      if(!(d instanceof Dict)||name(get(d,"Subtype"))!==r.type||!["Highlight","Underline"].includes(r.type)||
         get(d,"OC")||get(d,"A")||get(d,"AA")||get(d,"IRT")||
         ![0,4].includes(number(get(d,"F"),0))||number(get(d,"CA"),1)!==alpha)return;
      const q=list(get(d,"QuadPoints"),640),rect=list(get(d,"Rect"),4),rgb=list(get(d,"C"),3);
      if(!closeShape(q,quad)||rect.length!==4||rgb.length!==3||rgb.some((k,i)=>k<0||k>1||Math.abs(k-r.color[i])>.004))return;
      const ap=get(d,"AP"),form=limited(ap)&&get(ap,"N");
      if(!(form instanceof Stream)||!limited(form.dict)||name(get(form.dict,"Subtype"))!=="Form")return;
      const resources=get(form.dict,"Resources"),colors=get(resources,"ExtGState");
      if(get(form.dict,"HasOpacity")||
         r.type==="Highlight"&&colors&&!get(resources,"XObject")&&!get(colors,"H")){
        if(ap.keys().length!==1||["ExData","Measure","IT","RC","Rotate","BS","BE"].some(k=>get(d,k)))return;
        return markerStyle(book.core,{lib,get,name,list,number,pathData},form,r.type==="Highlight",q,rgb,alpha,rect);
      }
      if(r.type==="Underline"||get(resources,"XObject")){
        if(ap.keys().length!==1||["ExData","Measure","IT","RC","Rotate","BS","BE"].some(k=>get(d,k)))return;
        return selectionStyle(book.core,{lib,get,name,list,number,pathData},form,r.type==="Highlight",q,rgb,alpha,rect);
      }
      if(
         get(form.dict,"Group")||get(form.dict,"OC")||!closeShape(list(get(form.dict,"BBox"),4),rect))return;
      if(get(form.dict,"Matrix")&&!identicalArray(list(get(form.dict,"Matrix"),6),[1,0,0,1,0,0]))return;
      const resource=get(form.dict,"Resources"),states=limited(resource)&&get(resource,"ExtGState");
      const state=limited(states)&&get(states,"H");
      if(!limited(state)||name(get(state,"BM"))!=="Multiply"||
         state.keys().some(k=>!["Type","CA","ca","BM"].includes(k.decodeText()))||
         number(get(state,"ca"),1)!==alpha||number(get(state,"CA"),1)!==alpha)return;
      const raw=await pathData(form,256+quad.length*52);
      const ops=edgeShape(raw,q,rgb,rect);
      if(ops)return {ops,rect,rgb};
    };
  }
  return async row=>{
    const match=/^(\d+)R(\d*)$/.exec(row.id);
    inkRequire(match);
    const d=ctx.lookup(lib.PDFRef.of(+match[1],+match[2]));
    inkRequire(d instanceof Dict&&name(get(d,"Subtype"))===row.type&&sheetKind(row.type)&&!row.replyTo&&!row.replies.length);
    const flags=number(get(d,"F"),0);
    inkRequire(!(flags&(1|2|8|16|32|256))&&!get(d,"OC")&&!get(d,"IRT")&&!get(d,"A")&&!get(d,"AA"));
    const coords=list(get(d,"Rect"),4);
    inkRequire(coords.length===4);
    const rect=[Math.min(coords[0],coords[2]),Math.min(coords[1],coords[3]),Math.max(coords[0],coords[2]),Math.max(coords[1],coords[3])];
    inkRequire(rect.length===4&&rect[0]<rect[2]&&rect[1]<rect[3]);
    const p=book.pages[row.page].view;
    inkRequire(rect[2]>p[0]&&rect[3]>p[1]&&rect[0]<p[2]&&rect[1]<p[3]);
    const drawing=row.type!=="Ink",box=row.type==="FreeText";
    const shape=box?typed.annotation(d,row,p):{};
    if(box)inkRequire(rect[0]>=p[0]&&rect[1]>=p[1]&&rect[2]<=p[2]&&rect[3]<=p[3]);
    const raw=drawing?null:get(d,"InkList");
    if(!drawing)inkRequire(raw instanceof Arr&&raw.size()>0&&raw.size()<=10000);
    const strokes=[];
    let count=0;
    for(let i=0;raw&&i<raw.size();i++){
      const stroke=list(raw.lookup(i),250000);
      count+=stroke.length;
      inkRequire(stroke.length>=2&&!(stroke.length%2)&&count<=500000);
      strokes.push(stroke);
    }
    const bs=get(d,"BS");
    const border=get(d,"Border")?list(get(d,"Border"),3):null;
    const width=number(get(bs,"W"),border?.[2]??1);
    const style=name(get(bs,"S"))||"S";
    let dash=get(bs,"D")?list(get(bs,"D"),24):null;
    if(!drawing&&style==="S"&&dash?.length===0)dash=null;
    inkRequire(width>=0&&width<300&&["S","D"].includes(style)&&
      (!dash||dash.length>0&&dash.some(n=>n>0)&&dash.every(n=>n>=0&&n<=10000)));
    inkRequire(!get(d,"Rotate")||number(get(d,"Rotate"))===0);
    if(drawing){
      const arrow=row.type==="Line"&&name(get(d,"IT"))==="LineArrow";
      inkRequire(!((box||arrow)?["Measure","Path","CP","CO"]:["Measure","Path","IT","CP","CO"]).some(k=>get(d,k)));
      for(const k of ["LL","LLE","LLO"])inkRequire(number(get(d,k),0)===0);
      if(get(d,"Cap"))inkRequire(get(d,"Cap")===lib.PDFBool.False);
      const be=get(d,"BE");
      if(be)inkRequire(be instanceof Dict&&name(get(be,"S"))==="S");
      if(row.type==="Line"){
        shape.L=list(get(d,"L"),4);inkRequire(shape.L.length===4);
        if(arrow){
          inkRequire(get(d,"LE")&&get(d,"AP")&&shape.L.every((v,i)=>v>=p[i%2]&&v<=p[2+i%2]));
          shape.IT="LineArrow";
        }
      }
      if(row.type==="Polygon"||row.type==="PolyLine"){
        shape.Vertices=list(get(d,"Vertices"),32000);
        inkRequire(shape.Vertices.length>=(row.type==="Polygon"?6:4)&&shape.Vertices.length%2===0);
      }
      const endings=get(d,"LE");
      if(endings&&!box){
        inkRequire(endings instanceof Arr&&endings.size()===2);
        shape.LE=[name(endings.lookup(0)),name(endings.lookup(1))];
        inkRequire(shape.LE.every(v=>["Square","Circle","Diamond","OpenArrow","ClosedArrow","None","Butt","ROpenArrow","RClosedArrow","Slash"].includes(v)));
      }
      if(get(d,"IC")){
        shape.IC=list(get(d,"IC"),4);
        inkRequire([0,1,3,4].includes(shape.IC.length)&&shape.IC.every(n=>n>=0&&n<=1));
      }
      if(get(d,"RD")){
        shape.RD=list(get(d,"RD"),4);
        inkRequire(shape.RD.length===4&&shape.RD.every(n=>n>=0));
      }
    }
    const color=get(d,"C")?list(get(d,"C"),4):null;
    inkRequire(!color||[0,1,3,4].includes(color.length)&&color.every(x=>x>=0&&x<=1));
    const alpha=number(get(d,"CA"),1);
    inkRequire(alpha>0&&alpha<=1);
    const appearance=get(d,"AP");
    if(box)inkRequire(appearance instanceof Dict&&appearance.keys().length===1);
    const hint=!drawing&&width===1&&style==="S"&&!dash&&alpha===1&&color?.length===3&&
      [0,4].includes(flags)&&!["IT","Measure","BE","Path","ExData"].some(k=>get(d,k))?{rect,color,strokes}:null;
    const restore=box&&!shape.DA?{d,rect,target:shape}:null;
    const raster=box&&shape.DA?await typed.picture(d,get(appearance,"N"),rect):null;
    const ap=box?(raster||await passiveForm(get(appearance,"N"),0,true,restore)):await appearanceOf(d,hint);
    if(box)inkRequire(!!shape.DA);
    inkRequire(!!ap||!box&&width>0&&color?.length===3);
    // Digital ink can start or end with a single sampled point. Do not
    // invent another vertex or a synthetic line segment. Require the
    // original validated appearance and an actual pen line as well.
    if(strokes.some(s=>s.length===2))inkRequire(!!ap&&strokes.some(s=>s.length>=4));
    return {row,rect,strokes,color,alpha,width,ap,flags,style,dash,shape,drawing,rebuilt:!!restore};
  };
}
function penForm(ctx,pen,profiles){
  const {ap,color,width,alpha,strokes,rect}=pen;
  const base={Type:"XObject",Subtype:"Form",FormType:1};
  if(ap?.raster){
    const {w,h,rgb,alpha:mask}=ap.raster;
    const header={Type:"XObject",Subtype:"Image",Width:w,Height:h,Filter:"FlateDecode",BitsPerComponent:8};
    const alphaRef=ctx.register(ctx.stream(mask,{...header,ColorSpace:"DeviceGray"}));
    const image=ctx.register(ctx.stream(rgb,{...header,ColorSpace:"DeviceRGB",SMask:alphaRef}));
    return ctx.register(ctx.flateStream(ap.bytes,{...base,BBox:ap.bbox,Resources:{XObject:{Im0:image}}}));
  }
  if(ap){
    const cs={};
    for(const [name,v] of Object.entries(ap.resources.ColorSpace)){
      if(typeof v==="string"){cs[name]=v;continue}
      if(!profiles.has(v))profiles.set(v,ctx.register(ctx.flateStream(v.bytes,{N:v.n})));
      cs[name]=["ICCBased",profiles.get(v)];
    }
    const refs={};
    for(const [key,child] of Object.entries(ap.resources.XObject)){
      refs[key]=penForm(ctx,{ap:child},profiles);
    }
    const res={ColorSpace:cs,ExtGState:ap.resources.ExtGState,XObject:refs};
    if(ap.resources.Font){
      res.Font={};
      for(const [key,face]of Object.entries(ap.resources.Font))
        res.Font[key]=noteFontObject(ctx,face,profiles);
    }
    return ctx.register(ctx.flateStream(ap.bytes,{...base,BBox:ap.bbox,Matrix:ap.matrix||undefined,
      Group:ap.transparent?{S:"Transparency"}:undefined,Resources:res}));
  }
  const [x,y,r,t]=rect;
  const ops=["q /P gs 1 J 1 j",num(width)+" w",color.map(num).join(" ")+" RG"];
  if(pen.style==="D")ops.push("["+(pen.dash||[3]).map(num).join(" ")+"] 0 d");
  for(const path of strokes){
    for(let i=0;i<path.length;i+=2)ops.push(num(path[i]-x)+" "+num(path[i+1]-y)+(i?" l":" m"));
    ops.push("S");
  }
  ops.push("Q");
  return ctx.register(ctx.flateStream(ops.join("\n")+"\n",{...base,BBox:[0,0,r-x,t-y],
    Resources:{ExtGState:{P:{Type:"ExtGState",CA:alpha}}}}));
}
function inkReadback(item,n){
  const seen=n.inkLists;
  return n.hasAppearance&&seen?.length===item.strokes.length&&
    item.strokes.every((v,i)=>v.length===seen[i].length&&v.every((x,j)=>Math.abs(Math.fround(x)-seen[i][j])<.0002));
}
