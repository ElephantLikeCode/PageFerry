// Reconstruct only the rounded geometry of an unchanged highlight. Match
// the points to a narrow, symmetric pen shape. Imported path programs,
// resources, comments and dictionaries are never copied to the result.
const closeShape=(a,b)=>a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<=.0005);
function edgeShape(bytes,quad,rgb,rect){
  const src=new TextDecoder("latin1").decode(bytes);
  if(!/^[\t\n\r /HqQgs0-9.+\-rmcl f]+$/.test(src))return;
  const parts=src.trim().split(/\s+/);
  let n=0;
  const number=()=>{
    const t=parts[n++];
    return t&&t.length<=19&&/^[+-]?(?:\d+\.\d*|\.\d+|\d+)$/.test(t)?Number(t):NaN;
  };
  const read=(count,op,expected)=>{
    const coords=Array.from({length:count},number);
    if(parts[n++]!==op||!coords.every(finiteInk)||!closeShape(coords,expected))throw Error("shape");
    // Canonical decimal data only. Commands are our own fixed strings.
    return coords.map(x=>x.toFixed(7)).join(" ")+" "+op;
  };
  if(!quad.length||quad.length%8||parts[n++]!=="q"||parts[n++]!=="/H"||parts[n++]!=="gs")return;
  if(parts[n]==="/H"){n++;if(parts[n++]!=="gs")return}
  const ops=["q","/Paint gs"];
  let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
  try{
    ops.push(read(3,"rg",rgb));
    for(let i=0;i<quad.length;i+=8){
      const [x,y,u,z,p,v,k,w]=quad.slice(i,i+8);
      if(x!==p||y!==z||u!==k||v!==w||u<=x||y<=v||y-v>300)return;
      const pad=(y-v)*Math.SQRT2/6;
      l=Math.min(l,x-pad);r=Math.max(r,u+pad);
      b=Math.min(b,v-(y-v)/16);t=Math.max(t,y+(y-v)/16);
      ops.push(read(2,"m",[x,v]),read(6,"c",[x-pad,v+pad,x-pad,y-pad,x,y]),
        read(2,"l",[u,y]),read(6,"c",[u+pad,y-pad,u+pad,v+pad,u,v]));
      if(parts[n++]!=="f")return;
      ops.push("f");
    }
  }catch{return}
  if(parts[n++]!=="Q"||n!==parts.length||!closeShape(rect,[l,b,r,t]))return;
  return ops.join("\n")+"\nQ\n";
}
// Some editors draw round-ended text with separate opacity, blend
// and transparency forms. Recover only three fixed instructions and
// the numeric outline. No resource name or operator string is copied.
async function selectionStyle(core,api,form,fill,q,rgb,alpha,rect){
  const {lib,get,name,list,number,pathData}=api;
  const allowed=(d,words,n=16)=>d instanceof lib.PDFDict&&d.keys().length<=n&&
    d.keys().every(k=>words.includes(k.decodeText()));
  const match=(v,w)=>v.length===w.length&&v.every((x,i)=>Math.abs(x-w[i])<=.01);
  const id=[1,0,0,1,0,0];
  const resources=(d,stage)=>{
    inkRequire(d instanceof lib.PDFRawStream&&name(get(d.dict,"Subtype"))==="Form"&&
      allowed(d.dict,["Type","FormType","Subtype","BBox","Matrix","Group","Length","Filter","Resources"])&&
      number(get(d.dict,"FormType"),1)===1);
    const group=get(d.dict,"Group");
    if(stage===1)inkRequire(allowed(group,["Type","S"])&&name(get(group,"S"))==="Transparency");
    else inkRequire(!group);
    const wrap=stage!==2;
    const mat=get(d.dict,"Matrix")?list(get(d.dict,"Matrix"),6):id;
    const box=list(get(d.dict,"BBox"),4);
    inkRequire(rect[0]<rect[2]&&rect[1]<rect[3]);
    inkRequire(match(box,wrap?[0,0,rect[2]-rect[0],rect[3]-rect[1]]:rect)&&
      match(mat,wrap?id:[1,0,0,1,-rect[0],-rect[1]])&&identicalArray(mat.slice(0,4),id.slice(0,4)));
    const res=get(d.dict,"Resources");
    inkRequire(allowed(res,stage===0?["ProcSet","ExtGState","XObject"]:wrap?["ProcSet","XObject"]:fill?["ProcSet"]:["ProcSet","ExtGState"]));
    return {mat,box,res};
  };
  const words=async(d,limit,inner=false)=>{
    const txt=new TextDecoder("latin1").decode(await pathData(d,limit,inner?(v=>v):null));
    inkRequire(!/[^\t\n\r A-Za-z0-9+.\/_-]/.test(txt));
    return txt.replaceAll("/"," /").trim().split(/\s+/);
  };
  const named=(dict,key)=>{
    inkRequire(/^\/[A-Za-z][A-Za-z0-9_-]{0,30}$/.test(key)&&dict instanceof lib.PDFDict);
    return get(dict,key.slice(1));
  };
  const checkedAlpha=state=>{
    inkRequire(allowed(state,["Type","BM","CA","ca","AIS"])&&
      (!get(state,"BM")||name(get(state,"BM"))==="Normal")&&
      (!get(state,"AIS")||get(state,"AIS")===lib.PDFBool.False)&&
      number(get(state,"ca"))===alpha&&number(get(state,"CA"))===alpha);
  };
  const frames=[];
  if(fill){
    for(let stage=0;stage<2;stage++){
      const {mat,box,res}=resources(form,stage);
      const ops=await words(form,192);
      if(stage===0){
        inkRequire((ops.length===6&&ops[1]==="gs"||ops.length===4&&alpha===1)&&ops.at(-3)==="gs");
        const states=get(res,"ExtGState");
        inkRequire(states instanceof lib.PDFDict&&states.keys().length===ops.length/2-1);
        if(ops.length===6)checkedAlpha(named(states,ops[0]));
        const blend=named(states,ops.at(-4));
        inkRequire(allowed(blend,["Type","BM","AIS"])&&name(get(blend,"BM"))==="Multiply"&&
          (!get(blend,"AIS")||get(blend,"AIS")===lib.PDFBool.False));
      }else inkRequire(ops.length===2);
      inkRequire(ops.at(-1)==="Do");
      const objects=get(res,"XObject");
      inkRequire(objects instanceof lib.PDFDict&&objects.keys().length===1);
      frames.push({mat,box});
      form=named(objects,ops.at(-2));
    }
  }
  const {mat,box,res}=resources(form,2);
  frames.push({mat,box});
  const tokens=await words(form,256+q.length*52,true);
  const path=[],widths=[],output=[];
  let i=0;
  function draw(n,cmd){
    const a=[];
    for(let j=0;j<n;j++){
      const t=tokens[i++];
      inkRequire(t&&t.length<=19&&/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)&&finiteInk(+t));
      a.push(+t);
    }
    inkRequire(tokens[i++]===cmd);
    output.push([...a.map(v=>v.toFixed(7)),cmd].join(" "));
    if(cmd==="RG"||cmd==="rg")inkRequire(closeShape(a,rgb));
    else if(cmd==="w")return a[0];
    else path.push(...a);
  }
  draw(3,fill?"rg":"RG");
  const states=get(res,"ExtGState");
  if(!fill&&states){
    inkRequire(states instanceof lib.PDFDict&&states.keys().length===1);
    checkedAlpha(named(states,tokens[i++]));
    inkRequire(tokens[i++]==="gs");
    output.push("/Opacity gs");
  }else inkRequire(fill||alpha===1);
  let width=draw(1,"w"),change=false;
  for(let j=0;j<q.length;j+=8){
    if(j&&tokens[i+1]==="w"){width=draw(1,"w");change=true}
    widths.push(width);
    draw(2,"m");
    if(fill)draw(6,"c");
    draw(2,"l");
    if(fill)draw(6,"c");
    draw(0,fill?"f":"S");
  }
  const stride=fill?16:4;
  const measured=change?widths.flatMap((v,k)=>[v,...path.slice(k*stride,(k+1)*stride)]):[width,...path];
  inkRequire(i===tokens.length&&core.selectionOutline(fill,new Float64Array(q),new Float64Array(rect),new Float64Array(measured)));
  return {frames,opacity:!!states,ops:output.join("\n")+"\n",rect,rgb};
}
// Two additional passive appearance families. Parse a closed grammar,
// verify every measured point against the old text in MoonBit, and
// generate fresh streams. Never use any supplier's resource names.
async function markerStyle(core,api,root,fill,q,rgb,alpha,rect){
  const {lib,get,name,list,number,pathData}=api;
  const dictionary=(d,keys)=>{
    inkRequire(d instanceof lib.PDFDict&&d.keys().length===keys.length&&keys.every(k=>d.has(lib.PDFName.of(k))));
    return d;
  };
  const single=o=>{
    inkRequire(o instanceof lib.PDFDict&&o.keys().length===1);
    const k=o.keys()[0],ref=k.decodeText();
    inkRequire(/^[A-Za-z][0-9A-Za-z_-]{0,40}$/u.test(ref));
    return ["/"+ref,o.lookup(k)];
  };
  const id=[1,0,0,1,0,0];
  const frames=[];
  const numbers=[],ops=[];
  const parse=async(d,n,level)=>{
    inkRequire(d instanceof lib.PDFRawStream);
    const allowed=["Type","Subtype","BBox","Filter","Length","Resources","Matrix","FormType"];
    if(level===0)allowed.push("HasOpacity");
    if(level===1)allowed.push("Group");
    inkRequire(d.dict.keys().every(k=>allowed.includes(k.decodeText()))&&name(get(d.dict,"Type"))==="XObject"&&
      name(get(d.dict,"Subtype"))==="Form"&&number(get(d.dict,"FormType"),1)===1);
    if(level===1){
      const g=dictionary(get(d.dict,"Group"),["S"]);
      inkRequire(name(get(g,"S"))==="Transparency");
    }
    const box=list(get(d.dict,"BBox"),4);
    const mat=get(d.dict,"Matrix")?list(get(d.dict,"Matrix"),6):id;
    inkRequire(identicalArray(mat,id)&&closeShape(box,rect));
    frames.push({box,mat});
    const bytes=await pathData(d,n);
    const s=new TextDecoder("latin1").decode(bytes);
    inkRequire(!/[^\n\t\r \/.A-Za-z0-9_+\-]/u.test(s));
    const tokens=s.trim().split(/\s+/);
    let at=0;
    const take=w=>inkRequire(tokens[at++]===w);
    const read=(n,op)=>{
      const values=[];
      for(let k=0;k<n;k++){
        const t=tokens[at++];
        inkRequire(t&&t.length<20&&/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/u.test(t)&&finiteInk(+t));
        values.push(+t);
      }
      take(op);
      return values;
    };
    const render=(n,op)=>{
      const data=read(n,op);numbers.push(...data);
      ops.push(data.map(value=>lib.PDFNumber.of(value).toString()).concat(op).join(" "));
    };
    const identity=()=>inkRequire(identicalArray(read(6,"cm"),id));
    return {res:get(d.dict,"Resources"),take,read,render,identity,finish:()=>inkRequire(at===tokens.length)};
  };
  const colour=rgb.map(v=>lib.PDFNumber.of(v).toString()).join(" ");
  const validate=k=>inkRequire(core.markerBand(k,new Float64Array(q),new Float64Array(rect),new Float64Array(numbers)));
  if(!get(root.dict,"HasOpacity")){
    inkRequire(fill);
    const c=await parse(root,220+q.length*92,3);
    dictionary(c.res,["ExtGState"]);
    const [key,paint]=single(get(c.res,"ExtGState"));
    dictionary(paint,["BM","ca","CA"]);
    inkRequire(name(get(paint,"BM"))==="Multiply"&&number(get(paint,"ca"))===alpha&&number(get(paint,"CA"))===alpha);
    c.take(key);c.take("gs");
    inkRequire(closeShape(c.read(3,"rg"),rgb));
    ops.push("/Paint gs",colour+" rg");
    for(let i=0;i<q.length;i+=8){
      c.render(2,"m");
      for(let j=0;j<4;j++){c.render(2,"l");c.render(2,"l");c.render(6,"c")}
      c.take("h");ops.push("h");
    }
    c.take("f");c.finish();validate(0);
    return {ops:ops.join("\n")+"\nf\n",rect,rgb};
  }
  inkRequire(alpha===1&&get(root.dict,"HasOpacity")===lib.PDFBool.True);
  let child=root;
  for(let j=0;j<2;j++){
    const c=await parse(child,512,j);
    dictionary(c.res,j?["XObject"]:["ExtGState","XObject"]);
    c.identity();c.take("q");
    if(!j){
      const [gs,state]=single(get(c.res,"ExtGState"));
      dictionary(state,["BM"]);
      inkRequire(name(get(state,"BM"))==="Multiply");
      c.take(gs);c.take("gs");
    }
    for(const suffix of ["CS","cs"]){
      c.take("/DeviceGray");c.take(suffix);
      inkRequire(c.read(1,suffix==="CS"?"SCN":"scn")[0]===0);
    }
    const [id,form]=single(get(c.res,"XObject"));
    c.take("q");c.identity();c.take(id);c.take("Do");c.take("Q");c.take("Q");c.finish();
    child=form;
  }
  const c=await parse(child,512+q.length*32,2);
  dictionary(c.res,[]);
  c.identity();c.take("q");c.take("/DeviceRGB");c.take("CS");
  const stroke=c.read(3,"SCN");c.take("/DeviceRGB");c.take("cs");
  const paint=c.read(3,"scn");
  inkRequire(closeShape(fill?paint:stroke,rgb)&&identicalArray(fill?stroke:paint,[0,0,0]));
  ops.push("q",colour+(fill?" rg":" RG"));
  for(let i=0;i<q.length;i+=8){
    c.identity();
    if(fill){c.render(4,"re");c.take("f");ops.push("f")}
    else{c.render(2,"m");c.render(2,"l");c.take("S");ops.push("S")}
  }
  c.take("Q");c.finish();validate(fill?1:2);
  return {frames,opacity:false,ops:ops.join("\n")+"\nQ\n",rect,rgb};
}

function selectionForm(ctx,style,alpha){
  const {frames,ops}=style;
  const frame=(data,{box,mat},resources,group)=>ctx.register(ctx.flateStream(data,{
    Type:"XObject",Subtype:"Form",FormType:1,BBox:box,Matrix:mat,Resources:resources,
    Group:group?{S:"Transparency"}:undefined
  }));
  const res={ProcSet:["PDF"]};
  if(style.opacity)res.ExtGState={Opacity:{Type:"ExtGState",AIS:false,BM:"Normal",ca:alpha,CA:alpha}};
  let current=frame(ops,frames.at(-1),res,false);
  if(frames.length===1)return current;
  current=frame("/Stroke Do\n",frames[1],{ProcSet:["PDF"],XObject:{Stroke:current}},true);
  return frame("/Alpha gs /Blend gs /Layer Do\n",frames[0],{
    ExtGState:{Alpha:{Type:"ExtGState",AIS:false,ca:alpha,CA:alpha},Blend:{Type:"ExtGState",AIS:false,BM:"Multiply"}},
    ProcSet:["PDF"],XObject:{Layer:current}
  },false);
}

function roundedStyle(a){
  let load,budget=6_000_000;
  return async(r,s,q,alpha)=>{
    if(!a||!["Highlight","Underline"].includes(r.type)||r.manual||r.status!=="same"||s.tail||s.parts||
       !r.anchored||!q.length||q.length>640||!identicalArray(q,r.quad)||
       !(s.patch||r.sameQuadKey===spanKey(s))||!a.bytes||a.bytes.length>80*1024*1024)return;
    if((budget-=640+q.length*52)<0)return;
    try{
      const read=await (load??=inkReader(a,true));
      return await read(r,q,alpha);
    }catch{return}
  };
}
function roundHighlight(ctx,style,alpha){
  if(style.frames)return selectionForm(ctx,style,alpha);
  const paint={Type:"ExtGState",ca:alpha,CA:alpha,BM:"Multiply"};
  return ctx.register(ctx.flateStream(style.ops,{
    Type:"XObject",Subtype:"Form",FormType:1,BBox:style.rect,Matrix:[1,0,0,1,0,0],
    Resources:{ExtGState:{Paint:paint}}
  }));
}
