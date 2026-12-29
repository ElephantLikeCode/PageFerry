import assert from "node:assert/strict";
import fs from "node:fs";
import { deflateSync } from "node:zlib";
const {streamRGB}=new Function(fs.readFileSync('web/recode.js','utf8')+'\nreturn {streamRGB};')();
// A tiny independent raster. Height is not divisible by the strip size.
// Count bytes from the public browser transport, including the final row.
const width=337,height=259;
const bytes=Buffer.alloc(width*height*3);
let n=280927;
for(let j=0;j<bytes.length;j++){n=(Math.imul(n,1664525)+1013904223)>>>0;bytes[j]=n>>>24}
const make=(b,format='zip')=>({format,info:{width,height},image:{contents:b}});
const buf={canvas:new Uint8ClampedArray(width*height*4),max:0,
 createImageData(w,h){assert.equal(w,width);this.max=Math.max(h,this.max);return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData(block,x,y){assert.equal(x,0);this.canvas.set(block.data,width*y*4)},
 getImageData(x,y,w,h){assert.equal(x,0);this.max=Math.max(h,this.max);
 return {data:this.canvas.slice(width*y*4,width*(y+h)*4)}}};
const compressed=deflateSync(bytes);
for(const sample of [make(bytes,'rgb'),make(compressed)]){
  buf.canvas.fill(0);
  assert.equal(await streamRGB(buf,sample,null,false),true);
  for(let i=0,k=0;i<bytes.length;i+=3,k+=4){
    assert.equal(bytes[i],buf.canvas[k]);assert.equal(bytes[i+1],buf.canvas[k+1]);
    assert.equal(bytes[i+2],buf.canvas[k+2]);assert.equal(255,buf.canvas[k+3]);
  }
  assert.equal(await streamRGB(buf,sample,null,true),true);
  for(let i of [0,4*width*64,4*width*height-2]){
    buf.canvas[i]^=1;
    assert.equal(await streamRGB(buf,sample,null,true),false);buf.canvas[i]^=1;
  }
}
assert(buf.max<=64);
for(const img of [make(bytes.slice(0,-1),'rgb'),make(deflateSync(bytes.slice(0,-1))),
   make(deflateSync(Buffer.concat([bytes,Buffer.of(0)]))),make(compressed.slice(0,-1)),
   make(Buffer.concat([compressed,Buffer.of(1)]))]){
  const ok=await streamRGB(buf,img,null,true).catch(()=>false);
  assert.equal(ok,false);
}
const ctl=new AbortController();ctl.abort();await assert.rejects(streamRGB(buf,make(compressed),ctl.signal,true));
console.log("verified RGB bands, alpha, one-sample differences, invalid lengths, truncation and cancellation");
