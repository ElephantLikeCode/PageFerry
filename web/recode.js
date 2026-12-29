// Decode only a small, regular JPEG profile. No EXIF rotation, extra
// images, color overrides, progressive scans, external tables or masks.
// Quantization tables identify a local encoder setting, never a page.
function jpegTables(data,local=false){
  if(!data||data.length<100||data.length>16*1024*1024||
     data[0]!==255||data[1]!==216)return null;
  const dqt=[];
  let frame=null,channels=0,jfif=false;
  const word=i=>256*data[i]+data[i+1];
  let at=2;
  for(let n=0;n<25&&at+4<data.length;n++){
    if(data[at++]!==255)return null;
    const tag=data[at++];
    const size=word(at),end=at+size;
    at+=2;
    if(size<=2||end>data.length)return null;
    switch(tag){
      case 224:
        if(n!==0||size!==16||data[at+12]||data[at+13]||
           String.fromCharCode(...data.slice(at,at+5))!=="JFIF\0")return null;
        jfif=true;break;
      case 226:
        // Chrome emits a built-in ICC profile on its own canvas output.
        // Neither of the two PDF resources can take this exception.
        if(!local||size<17||String.fromCharCode(...data.slice(at,at+12))!=="ICC_PROFILE\0")return null;
        break;
      case 219:
        if((size-2)%65!==0)return null;
        for(let i=at;i<end;i+=65){
          if(data[i]>1||dqt[data[i]])return null;
          const values=data.slice(i+1,i+65);
          if(values.includes(0))return null;
          dqt[data[i]]=values.join(",");
        }
        break;
      case 192:
        if(frame||size!==17||data[at]!==8||data[at+5]!==3)return null;
        frame={height:word(at+1),width:word(at+3)};
        if(frame.height<8||frame.width<8||frame.height>8192||frame.width>8192||
           frame.height*frame.width>16777216)return null;
        channels=data[at+7];
        if(channels!==34&&channels!==17)return null;
        if(data[at+6]!==1||data[at+8]!==0||data[at+9]!==2||
           data[at+10]!==17||data[at+11]!==1||data[at+12]!==3||
           data[at+13]!==17||data[at+14]!==1)return null;
        break;
      case 196:break;
      case 218:{
        if(!jfif||!frame||size!==12||!dqt[0]||!dqt[1]||
          data[at]!==3||data[at+1]!==1||data[at+3]!==2||data[at+5]!==3||
          data[at+7]!==0||data[at+8]!==63||data[at+9]!==0)return null;
        // One scan, byte stuffing, and an unambiguous end marker.
        if(data.length<end+4||word(data.length-2)!==65497)return null;
        for(let i=end;i<data.length-2;i++)if(data[i]===255&&data[++i]!==0)return null;
        return {...frame,table:channels+"/"+dqt.join("/")};
      }
      default:return null;
    }
    at=end;
  }
  return null;
}
let jpegSettings;
async function qualityFromTables(key,signal){
  // Derive usable quality settings from this browser. Never try several
  // different transformations of a document and accept the closest.
  if(!jpegSettings){
    const map=new Map();
    const c=new OffscreenCanvas(16,16);
    const g=c.getContext("2d",{alpha:false});
    g.fillStyle="#456273";g.fillRect(0,0,16,16);
    for(let i=50;i<=94;i++){
      signal?.throwIfAborted();
      const out=await c.convertToBlob({type:"image/jpeg",quality:i/100});
      const data=jpegTables(new Uint8Array(await out.arrayBuffer()),true);
      if(!data)continue;
      map.set(data.table,map.has(data.table)?0:i/100);
    }
    jpegSettings=map;
  }
  return jpegSettings.get(key)||0;
}
// Keep only a tiny grey grid on pages without a text layer. This is for
// finding candidates and detecting near duplicates, never for acceptance.
function scanGrid(pixels,w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<40)return;
  const grid=new Float64Array(1024);
  for(let r=0;r<32;r++){
    const y0=Math.floor(r*h/32),y1=Math.floor((r+1)*h/32);
    for(let k=0;k<32;k++){
      const x0=Math.floor(k*w/32),x1=Math.floor((k+1)*w/32);
      let ink=0;
      for(let y=y0;y<y1;y++){
        for(let x=x0;x<x1;x++){
          const i=4*(w*y+x);
          ink+=765-pixels[i]-pixels[i+1]-pixels[i+2];
        }
      }
      grid[32*r+k]=ink/(3*(y1-y0)*(x1-x0));
    }
  }
  return grid;
}
function scanIndex(a,b){
  if(a.count+b.count>256||!a.count||!b.count)return [];
  function flatten(book){
    const g=new Float64Array(book.count*1024);
    for(const [i,p]of book.pages.entries()){
      if(p.scanGrid)g.set(p.scanGrid,i*1024);
      else g[1024*i]=-1;
    }
    return g;
  }
  const text=a.core.isolatedScans(flatten(a),flatten(b));
  return JSON.parse(text);
}

// The small fingerprint used for page identity can undersample thin
// lines after downsampling. Rebuild the candidate grids from larger
// unmarked pages, including all possible duplicates in both books.
// Failure or two conflicting unique nominations stops the placement.
// Bound to this comparison. A page can carry both highlighter ink and
// pen annotations. Rendering every competing page once keeps the coarse
// pass independent of data recorded by the second pass.
function detailScans(a,b,progress,signal){
  return b.scanAssignment??=scanAssignments(a,b,progress,signal);
}
async function scanAssignments(a,b,progress,signal){
  if(a.count+b.count>256)return [];
  const coarse=scanIndex(a,b);
  if(!coarse.length)return [];
  const total=a.count+b.count;
  let n=0;
  for(const book of [a,b]){
    for(let page=0;page<book.count;page++){
      signal?.throwIfAborted();
      progress?.(++n,total,"sheets");
      await paperPixels(book,page,1024,false,null,true);
    }
  }
  const fine=scanIndex(a,b);
  if(fine.length!==a.count)throw Error("扫描件页数不符");
  return fine.map((j,i)=>coarse[i]>=0&&coarse[i]!==j?-1:j);
}

// One image, one paint program, one color treatment. No masks, unusual
// decoding parameters, document-specific metadata or additional filters.
function regularPhoto(lib,doc,index,allowProgressive=false){
  const {PDFName:Name,PDFDict:Dict,PDFArray:Arr,PDFRawStream:Stream,PDFNumber:Num}=lib;
  const key=k=>Name.of(k);
  const resources=doc.getPage(index).node.Resources();
  const items=resources?.lookup(key("XObject"));
  if(!(items instanceof Dict)||items.keys().length!==1)return;
  const image=items.lookup(items.keys()[0]);
  if(!(image instanceof Stream))return;
  const fields=image.dict;
  const permit=["Type","Subtype","Width","Height","BitsPerComponent","ColorSpace","Length"];
  const extras=["Filter","DecodeParms"];
  if(fields.keys().some(k=>![...permit,...extras].some(name=>k===key(name)))||
      permit.some(k=>!fields.has(key(k))))return;
  const value=k=>fields.lookup(key(k));
  const number=k=>value(k)instanceof Num?value(k).asNumber():NaN;
  const filter=fields.has(key("Filter"))?value("Filter"):false;
  const jpeg=filter===key("DCTDecode"),zipped=filter===key("FlateDecode");
  if(!jpeg&&!zipped&&filter!==false)return;
  if(fields.has(key("DecodeParms"))){
    const options=value("DecodeParms");
    if(!zipped||!(options instanceof Dict)||options.keys().length!==0)return;
  }
  const width=number("Width"),height=number("Height");
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<160||height<160||
     width>8192||height>8192||width*height>16777216||
     value("Subtype")!==key("Image")||value("Type")!==key("XObject")||
     number("BitsPerComponent")!==8||number("Length")!==image.contents.length)return;
  const cs=value("ColorSpace");
  if(cs!==key("DeviceRGB")){
    if(!(cs instanceof Arr)||cs.size()!==2||cs.lookup(0)!==key("ICCBased"))return;
    const profile=cs.lookup(1);
    if(!(profile instanceof Stream)||profile.dict.lookup(key("N"),Num).asNumber()!==3)return;
  }
  if(!jpeg){
    if(!zipped&&width*height*3!==image.contents.length)return;
    return {image,info:{width,height},format:zipped?"zip":"rgb"};
  }
  const info=jpegTables(image.contents);
  if(!info&&allowProgressive){
    const progressive=progressivePhoto(image.contents,width,height);
    if(progressive)return {image,info:progressive,format:"progressive"};
  }
  if(!info||info.width!==width||info.height!==height)return;
  return {image,info,format:"jpeg"};
}
// Decode only as many RGB samples as declared by an ordinary image.
// Transfer one short band at a time. In compare mode, the reference
// canvas is immutable and no second full-size copy is necessary.
async function streamRGB(g,photo,signal,compare,sink){
  const {width,height}=photo.info,bytes=photo.image.contents;
  const step=Math.min(64,Math.floor(1048576/(3*width)));
  if(step<1||width*height>16777216)return false;
  const size=3*width*height;
  if(sink&&(compare||sink.byteLength!==size))return false;
  let row=0,filled=0,count=0;
  const pixels=new Uint8Array(3*width*step);
  function consume(src){
    let cursor=0;
    if(count+src.length>size)return false;
    count+=src.length;
    while(cursor<src.length){
      signal?.throwIfAborted();
      const lines=Math.min(step,height-row);
      const target=3*width*lines;
      const take=Math.min(target-filled,src.length-cursor);
      if(take<=0)return false;
      pixels.set(src.subarray(cursor,cursor+take),filled);
      cursor+=take;filled+=take;
      if(filled!==target)continue;
      if(sink){
        sink.set(pixels.subarray(0,target),3*width*row);
        filled=0;row+=lines;
        continue;
      }
      const part=compare?g.getImageData(0,row,width,lines):g.createImageData(width,lines);
      const rgba=part.data;
      if(compare){
        for(let i=0,j=0;i<rgba.length;i+=4,j+=3){
          if(rgba[i]!==pixels[j]||rgba[i+1]!==pixels[j+1]||rgba[i+2]!==pixels[j+2]||rgba[i+3]!==255)return false;
        }
      }else{
        for(let i=0,j=0;i<rgba.length;i+=4,j+=3){
          rgba[i]=pixels[j];rgba[i+1]=pixels[j+1];rgba[i+2]=pixels[j+2];rgba[i+3]=255;
        }
        g.putImageData(part,0,row);
      }
      filled=0;row+=lines;
    }
    return true;
  }
  if(photo.format==="rgb")return bytes.length===size&&consume(bytes)&&row===height;
  if(photo.format!=="zip"||typeof DecompressionStream!=="function")return false;
  // A decoder may ignore trailing input. Require a normal zlib
  // envelope and the checksum at the actual end of this PDF stream.
  const len=bytes.length;
  if(len<8||(bytes[0]&15)!==8||bytes[0]>127||(bytes[1]&32)||
     (bytes[0]*256+bytes[1])%31)return false;
  const footer=new DataView(bytes.buffer,bytes.byteOffset+len-4,4).getUint32(0);
  let s1=1,s2=0;
  // The PDF library already owns the encoded bytes. A second Blob
  // containing every compressed image would double peak storage.
  let offset=0;
  const feed=new ReadableStream({
    pull(ctrl){
      if(offset>=bytes.length){ctrl.close();return}
      const stop=Math.min(offset+65536,bytes.length);
      ctrl.enqueue(bytes.subarray(offset,stop));
      offset=stop;
    }
  });
  const reader=feed.pipeThrough(new DecompressionStream("deflate")).getReader();
  try{
    for(;;){
      signal?.throwIfAborted();
      const {done,value}=await reader.read();
      if(done)return count===size&&!filled&&row===height&&offset===bytes.length&&s2*65536+s1===footer;
      if(!value.length||!consume(value))return false;
      for(let i=0;i<value.length;){
        const end=Math.min(i+4096,value.length);
        for(;i<end;i++){s1+=value[i];s2+=s1}
        s1%=65521;s2%=65521;
      }
    }
  }finally{await reader.cancel().catch(()=>{})}
}
// A JPEG image is decoded once by the browser. Compare each row at
// its original sampling resolution, using integer offsets and no scaling.
async function visitPhoto(g,photo,signal,compare=false){
  signal?.throwIfAborted();
  if(photo.format!=="jpeg")return streamRGB(g,photo,signal,compare);
  const {width,height}=photo.info;
  const blob=photo.blob||new Blob([photo.image.contents],{type:"image/jpeg"});
  const im=await createImageBitmap(blob,{colorSpaceConversion:"none"});
  let stripe;
  try{
    if(im.width!==width||im.height!==height)return false;
    if(!compare){g.drawImage(im,0,0);return true}
    const step=64;
    stripe=new OffscreenCanvas(width,step);
    const d=stripe.getContext("2d",{alpha:false,willReadFrequently:true});
    for(let y=0;y<height;y+=step){
      signal?.throwIfAborted();
      const h=Math.min(step,height-y);
      d.drawImage(im,0,-y);
      const expected=g.getImageData(0,y,width,h).data,seen=d.getImageData(0,0,width,h).data;
      for(let i=0;i<expected.length;i++)if(expected[i]!==seen[i])return false;
    }
    return true;
  }finally{
    im.close();
    if(stripe)stripe.width=stripe.height=1;
  }
}
async function rebuiltPixels(before,after,signal){
  const {width,height}=after.info;
  const scale=reduceShape(before.info,after.info);
  if(scale<0)return false;
  const lossless=after.format!=="jpeg";
  const quality=lossless?0:await qualityFromTables(after.info.table,signal);
  if(!lossless&&!quality)return false;
  const canvas=new OffscreenCanvas(before.info.width,before.info.height);
  const g=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  try{
    if(!await visitPhoto(g,before,signal))return false;
    if(scale&&!await reducedPhoto(canvas,after.info,signal))return false;
    if(!lossless){
      const blob=await canvas.convertToBlob({type:"image/jpeg",quality});
      if(blob.type!=="image/jpeg")return false;
      const info=jpegTables(new Uint8Array(await blob.arrayBuffer()),true);
      if(!info||info.width!==width||info.height!==height||
         info.table!==after.info.table)return false;
      if(!await visitPhoto(g,{blob,info,format:"jpeg"},signal))return false;
    }
    // Compare full decoded color values. A single differing sample in
    // any channel is a veto, even if it is outside the selected area.
    if(!await visitPhoto(g,after,signal,true))return false;
    return scale?"reduced_markup":lossless?"rgb_markup":"jpeg_markup";
  }finally{canvas.width=canvas.height=1}
}
// This path is not available to text anchors or normalized
// content. An isolated candidate must also pass the complete graph check,
// except for the encoding and sample count of one reconstructed image.
function reproducedScan(a,i,b,j,signal){
  b.recodeChecks??=new Map();
  const key=i+"/"+j;
  if(!b.recodeChecks.has(key))b.recodeChecks.set(key,verifyScan(a,i,b,j,signal));
  return b.recodeChecks.get(key);
}
async function verifyScan(a,i,b,j,signal){
  const x=a.pages[i],y=b.pages[j];
  if(x.text||y.text||x.raw||y.raw||x.dynamic||y.dynamic||x.rotation||y.rotation||
     !identicalArray(x.view,y.view)||x.unit!==y.unit||x.unit<=0||
     a.inkStamps.has(i)||b.inkStamps.has(j)||a.failed.length||b.failed.length||
     a.count+b.count>256||a.bytes.length+b.bytes.length>144*1024*1024||
     typeof OffscreenCanvas==="undefined"||typeof createImageBitmap!=="function")return false;
  try{
    const {lib}=await engine();
    const open=book=>lib.PDFDocument.load(book.bytes,{updateMetadata:false,throwOnInvalidObject:true});
    const src=await (a.programSource??=open(a));
    const dst=await (b.programSource??=open(b));
    signal?.throwIfAborted();
    if(src.getPageCount()!==a.count||dst.getPageCount()!==b.count)return false;
    const old=regularPhoto(lib,src,i),next=regularPhoto(lib,dst,j,true);
    if(!old||!next)return false;
    const scale=reduceShape(old.info,next.info);
    // A renderer can round the two outer page edges up instead of
    // to nearest. Only the print proof may admit this extra pixel.
    const {width:w,height:h}=old.info,{width:u,height:v}=next.info;
    const printable=old.format==="jpeg"&&["zip","rgb"].includes(next.format)&&
      w>u&&h>v&&w<=2*u&&h<=2*v&&u>=320&&v>=320&&
      Math.abs(w*v-h*u)<Math.max(w,h)&&w*h<=12000000&&u*v*3<=16777216;
    if(scale<0&&!printable)return false;
    const pair={l:old.image,r:next.image,seen:false,codecs:true,resize:scale===1||printable};
    if(!samePageProgram(lib,src,i,dst,j,pair)){
      pair.seen=false;
      if(!await sameSinglePhoto(lib,src,i,dst,j,pair))return false;
    }
    if(!pair.seen)return false;
    if(next.format==="progressive"){
      if(scale!==0||old.format!=="jpeg")return false;
      const count=old.info.width*old.info.height;
      a.jpegWork??=240000000;
      if(a.jpegWork<count)return false;
      a.jpegWork-=count;
      return await sameRecompression(old,next,signal)?"jpeg_markup":false;
    }
    if(scale>=0){
      const matching=await rebuiltPixels(old,next,signal);
      if(matching)return matching;
    }
    if(!printable)return false;
    a.jpegWork??=240000000;
    if(a.jpegWork<w*h)return false;
    a.jpegWork-=w*h;
    return await samePrintedPhoto(old,next,signal)?"reduced_markup":false;
  }catch{signal?.throwIfAborted();return false}
}
