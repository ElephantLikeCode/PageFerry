// Some editors recompress RGB images with a progressive JPEG encoder.
// A nearby page image is a candidate only. Rebuild the entire stream in a
// short-lived worker, from source samples and standard encoder settings.
// The worker accepts a single pair of image byte arrays, not the PDFs.
function progressivePhoto(data,width,height) {
  if(width*height>12000000||data.length<200||data.length>16777216)return;
  const u=k=>data[k]*256+data[k+1];
  if(u(0)!==0xffd8||u(2)!==0xffe0||u(4)!==16||
     String.fromCharCode(...data.subarray(6,11))!=="JFIF\0"||
     u(11)!==257||data[13]>2||u(18)!==0||
     u(20)!==0xffdb||u(22)!==67||data[24]!==0||
     u(89)!==0xffdb||u(91)!==67||data[93]!==1||
     u(158)!==0xffc2||u(160)!==17||data[162]!==8||
     u(163)!==height||u(165)!==width||data[167]!==3||
     u(168)!==0x0111||u(171)!==0x0211||u(174)!==0x0311||
     u(data.length-2)!==0xffd9)return;
  return {width,height};
}
function jpegComparisonWorker(unpack){
  self.onmessage=async({data:{checker,a,b,width,height,paper}})=>{
    try{
      const deny=()=>{throw Error("Unavailable operation")};
      // No file-system, clock, random, environment, or network services.
      const imports=Object.create(null);
      for(const spec of WebAssembly.Module.imports(checker)){
        if(spec.module!=="wasi_snapshot_preview1"||spec.kind!=="function")deny();
        imports[spec.name]=deny;
      }
      // Tell the C runtime it has an empty environment. Do not pass
      // any host data or provide access to real WASI functions.
      imports.environ_sizes_get=(count,bytes)=>{
        const v=new DataView(e.memory.buffer);
        v.setUint32(count,0,true);v.setUint32(bytes,0,true);
        return 0;
      };
      imports.environ_get=()=>0;
      const {exports:e}=new WebAssembly.Instance(checker,{wasi_snapshot_preview1:imports});
      if(e._initialize)e._initialize();
      const bytes=paper?3*paper.width*paper.height:b.length;
      const ptr=e.reserve(a.length,bytes);
      if(!ptr)deny();
      const heap=new Uint8Array(e.memory.buffer,ptr,a.length+bytes);
      heap.set(a);
      if(paper){
        const photo={info:paper,image:{contents:b},format:paper.format};
        if(!await unpack(null,photo,undefined,false,heap.subarray(a.length)))deny();
        self.postMessage(e.reprint(width,height,paper.width,paper.height)===1);
      }else{
        heap.set(b,a.length);
        self.postMessage(e.matches(width,height)===1);
      }
    }catch{self.postMessage(false)}
  };
}
let exactEncoder;
async function sameRecompression(old,next,signal){
  if(old.format!=="jpeg"||next.format!=="progressive"||
     old.info.width!==next.info.width||old.info.height!==next.info.height||
     typeof WebAssembly==="undefined"||typeof Worker==="undefined")return false;
  return runPhotoCheck(old,next,signal,null);
}
// Compare to a full lossless raster inside an isolated worker. Dimensions
// alone cannot distinguish a page rendered to an image from an edited page.
async function samePrintedPhoto(old,next,signal){
  const u=next.info.width,v=next.info.height;
  if(old.format!=="jpeg"||!["zip","rgb"].includes(next.format)||
     u<320||v<320||u>=old.info.width||v>=old.info.height||
     2*u<old.info.width||2*v<old.info.height||3*u*v>16777216||
     next.image.contents.length>16908288||typeof WebAssembly==="undefined"||
     typeof Worker==="undefined")return false;
  return runPhotoCheck(old,next,signal,{width:u,height:v,format:next.format});
}
async function runPhotoCheck(old,next,signal,paper){
  const {width,height}=old.info;
  if(!width||!height||width*height>12000000||old.image.contents.length>16777216)return false;
  signal?.throwIfAborted();
  const checker=await (exactEncoder??=resource("scanProof").then(bytes=>WebAssembly.compile(bytes)));
  signal?.throwIfAborted();
  const code="("+jpegComparisonWorker.toString()+")("+streamRGB.toString()+")";
  const url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
  let task,timer,cancel;
  try{
    task=new Worker(url);
    const ok=await new Promise(resolve=>{
      timer=setTimeout(()=>resolve(false),12000);
      cancel=()=>resolve(false);
      signal?.addEventListener("abort",cancel,{once:true});
      task.onmessage=e=>resolve(e.data===true);
      task.onerror=e=>{e.preventDefault();resolve(false)};
      task.onmessageerror=cancel;
      const a=new Uint8Array(old.image.contents),b=new Uint8Array(next.image.contents);
      task.postMessage({checker,a,b,width,height,paper},[a.buffer,b.buffer]);
    });
    signal?.throwIfAborted();
    return ok;
  }finally{
    if(cancel)signal?.removeEventListener("abort",cancel);
    clearTimeout(timer);
    task?.terminate();
    URL.revokeObjectURL(url);
  }
}
