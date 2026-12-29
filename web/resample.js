// A page-sized photo has a unit-square placement in PDF. It can have
// fewer samples without changing that placement. Only attempt the check
// for a modest reduction on both axes consistent with one scale factor.
function reduceShape(from,to){
  const a=from.width,b=from.height,c=to.width,d=to.height;
  if(c===a&&d===b)return 0;
  if(c>=a||d>=b||c<320||d<320||2*c+1<a||2*d+1<b||
     2*Math.abs(c*b-d*a)>a+b||a*b>16777216)return -1;
  return 1;
}

// Separable Lanczos with radius 3. Coefficients are normalized over
// available samples at each edge. For interoperability with 8-bit Pillow
// images we use 22 fractional bits and round after each axis. The kernel
// is a hypothesis. Only full reconstruction of target pixels is evidence.
function scaleBands(src,dst){
  const sinc=t=>t===0?1:Math.sin(Math.PI*t)/(Math.PI*t);
  const step=src/dst;
  // At half scale (including rounding), a band touches <= 13 pixels.
  const starts=new Int32Array(dst+1),offset=new Int32Array(dst);
  const coeff=new Int32Array(dst*13);
  const cache=new Float64Array(13);
  let cursor=0;
  for(let x=0;x<dst;x++){
    const center=(x+.5)*step;
    const a=Math.max(0,Math.ceil(center-3*step-.5));
    const b=Math.min(src,Math.floor(center+3*step-.5)+1);
    if(b-a<1||b-a>13)throw Error("采样范围无效");
    let sum=0;
    for(let i=a;i<b;i++){
      const t=(i+.5-center)/step;
      const value=Math.abs(t)<3?sinc(t)*sinc(t/3):0;
      sum+=value;cache[i-a]=value;
    }
    if(!(sum>0))throw Error("采样权重无效");
    offset[x]=a;
    for(let i=0;i<b-a;i++){
      const scaled=4194304*(cache[i]/sum);
      coeff[cursor++]=Math.sign(scaled)*Math.floor(Math.abs(scaled)+.5);
    }
    starts[x+1]=cursor;
  }
  return {starts,offset,coeff};
}
async function reducedPhoto(canvas,to,signal){
  const src=canvas.getContext("2d");
  const w=canvas.width,h=canvas.height,u=to.width,v=to.height;
  if(reduceShape({width:w,height:h},to)!==1)return;
  const horizontal=scaleBands(w,u),vertical=scaleBands(h,v);
  // Horizontal samples are needed only until their last matching band.
  // A rolling set of at most 13 rows keeps the intermediate storage
  // bounded even for a large page. Wait to resize the original canvas
  // until every source row needed for the reduction has been read.
  const stride=3*u;
  const lines=new Uint8ClampedArray(13*stride);
  const out=new Uint8ClampedArray(v*stride);
  let read=0,cache=null;
  const pass=32;
  function sample(row){
    const y=row%pass;
    if(!y)cache=src.getImageData(0,row,w,Math.min(pass,h-row)).data;
    let at=row%13*stride;
    for(let x=0;x<u;x++){
      let a=2097152,b=a,c=a;
      let i=4*(y*w+horizontal.offset[x]);
      const stop=horizontal.starts[x+1];
      for(let j=horizontal.starts[x];j<stop;j++){
        const weight=horizontal.coeff[j];
        a+=weight*cache[i];b+=weight*cache[i+1];c+=weight*cache[i+2];i+=4;
      }
      lines[at++]=a>>22;lines[at++]=b>>22;lines[at++]=c>>22;
    }
  }
  let pos=0;
  const address=new Int32Array(13);
  for(let y=0;y<v;y++){
    signal?.throwIfAborted();
    if(y&&y%192===0)await nextPaint();
    const start=vertical.starts[y],stop=vertical.starts[y+1],top=vertical.offset[y],n=stop-start;
    while(read<top+n)sample(read++);
    if(read-top>13)return false;
    for(let k=0;k<n;k++)address[k]=(top+k)%13*stride;
    for(let x=0;x<u;x++){
      let a=2097152,b=a,c=a;
      for(let k=0;k<n;k++){
        const weight=vertical.coeff[start+k],i=address[k]+3*x;
        a+=weight*lines[i];b+=weight*lines[i+1];c+=weight*lines[i+2];
      }
      out[pos++]=a>>22;out[pos++]=b>>22;out[pos++]=c>>22;
    }
  }
  canvas.width=u;canvas.height=v;
  const dest=canvas.getContext("2d");
  return streamRGB(dest,{format:"rgb",info:to,image:{contents:out}},signal,false);
}
