// Local proposal adapters, using Zotero PDF Update's official test loader.
// No connection to a running Zotero instance. All PDFs are public fixtures.
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
// The reader also runs on browsers with ES2025 Promise.try. Node 22.11
// requires the equivalent synchronous callback / Promise rejection adapter.
Promise.try??=function(callback,...args){return new this(resolve=>resolve(callback(...args)))};
// Raw byte serialization used by reader 11 in newer JavaScript runtimes.
if(!Uint8Array.prototype.toHex)Object.defineProperty(Uint8Array.prototype,"toHex",{
  configurable:true,writable:true,value:function(){return Buffer.from(this).toString("hex")}
});
const [root,source,destination,zout,mout]=process.argv.slice(2);
const mod=rel=>import(pathToFileURL(path.join(root,rel)).href);
const {loadDocument}=await mod("zupdate/test-node/pdfjs.ts");
const {getTextFromChars,getRectsFromChars}=await mod("zupdate/src/core/geometry.ts");
const {Transferer}=await mod("zupdate/src/core/transfer.ts");
const {analyze}=await mod("margin/src/analysis.ts");
const input=JSON.parse(fs.readFileSync(0,"utf8"));
const old=await loadDocument(source),next=await loadDocument(destination);
const annotations=input.annotations;
const captured=new Map();
for(const a of annotations){
  // Restore a native selection from the SOURCE page only. Match the reader's
  // text and rectangles on contiguous selections, keeping the original
  // boxes if the PDF's extraction order interleaves multiple text columns.
  if(a.type==="highlight"||a.type==="underline"){
    const box=a.position;
    const chars=old.pages[box.pageIndex].chars;
    const ids=[];
    chars.forEach((g,i)=>{
      const [l,b,r,t]=g.rect,x=(l+r)*.5,y=(b+t)*.5;
      if(box.rects.some(([x0,y0,x1,y1])=>x>=x0&&x<x1&&y>=y0&&y<y1))ids.push(i);
    });
    const glyphs=ids.map(i=>chars[i]);
    const original=a.text;
    const contiguous=!!ids.length&&ids.at(-1)-ids[0]+1===ids.length;
    if(contiguous){
      a.position={pageIndex:box.pageIndex,rects:getRectsFromChars(glyphs)};
      a.text=getTextFromChars(glyphs);
    }
    captured.set(a.key,{contiguous,position:a.position,changed:original!==a.text});
  }
  a.pageLabel=old.pageLabels?.[a.position.pageIndex]||String(a.position.pageIndex+1);
}
const timings={};
if(zout!=="-"){
  const start=performance.now();
  const engine=new Transferer(old,next);
  const out=annotations.map(a=>{
    const placed=engine.transfer(structuredClone(a));
    return {key:a.key,input:captured.get(a.key),status:placed.status,score:placed.score,recommended:placed.status==="exact"?placed.position:null,
      positions:[placed.position]};
  });
  timings.zupdate=performance.now()-start;
  fs.writeFileSync(zout,JSON.stringify(out));
}
if(mout!=="-"){
  const start=performance.now();
  const pages=d=>d.pages.map((p,index)=>({index,label:d.pageLabels?.[index]||String(index+1),viewBox:p.viewBox,partial:false,
    chars:JSON.parse(JSON.stringify(p.chars))}));
  const oldPages=pages(old), newPages=pages(next);
  const snapshot=id=>({id,key:"pdf-"+id,annotations:id===1?annotations:[],itemFingerprint:String(id),file:{path:"test",hash:input.input_sha256[id-1],size:1,modified:1}});
  const adapter={pair:async()=>[snapshot(1),snapshot(2)],snapshot:async id=>snapshot(id),pages:async id=>id===1?oldPages:newPages,yield:async()=>{}};
  const res=await analyze(adapter,1,2,new AbortController().signal,()=>{});
  const out=res.proposals.map(p=>({key:p.source.key,input:captured.get(p.source.key),n:p.candidates.length,status:p.status,reason:p.reason,
    recommended:p.candidates.find(c=>c.id===p.recommendedID)?.position??null,positions:p.candidates.map(c=>c.position)}));
  timings.marginz=performance.now()-start;
  fs.writeFileSync(mout,JSON.stringify(out));
}
console.log("ms:",JSON.stringify(timings));
