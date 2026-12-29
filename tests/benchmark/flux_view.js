// Browser adapter. Instrumented PDF.js exposes glyph locations. The
// transfer algorithm in PageFerry is never called. Map offsets only.
window.testing.flux=async([x,y])=>{
 const {load,core,pdf}=await engine();
 const reports=[],texts=[],old=[];
 // Same PDF.js layer as our other selector comparison. Build the
 // page-local text following the line-boundary policy in PdfView.svelte
 // (Flux commit 0bd56fdbf00bc4790b8ec2c5848ca11bcac893f3).
 async function paint(pg,data){
   const viewport=pg.getViewport({scale:1});
   const container=document.createElement("div");
   container.className="textLayer";
   container.style.cssText="position:fixed;visibility:hidden;--scale-factor:1;--total-scale-factor:1;";
   document.body.append(container);
   try{
     const layer=new pdf.TextLayer({textContentSource:data,container,viewport});
     await layer.render();
     const scan=document.createTreeWalker(container,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
     let q,text="",line=false;
     while((q=scan.nextNode())){
       if(q.nodeType===Node.ELEMENT_NODE){
         if(q.tagName==="BR")line=true;
       }else{
         const part=q.textContent||"";
         if(part&&line){
           if(text&&!/[\s\-\u00ad]$/u.test(text)&&!/^\s/u.test(part))text+=" ";
           line=false;
         }
         text+=part;
       }
     }
     return text;
   }finally{container.remove()}
 }

 function index(data,s){
   const flat=mapText(data,true);
   let cleaned="",start=[],end=[];
   for(let i=0;i<s.length;){
     const ch=String.fromCodePoint(s.codePointAt(i)),len=ch.length,v=norm(ch);
     for(let j=0;j<v.length;j++){start.push(i);end.push(i+len)}
     cleaned+=v;
     i+=len;
   }
   return {s,flat,start,end,valid:cleaned===flat.text}
 }
 const quads=({flat},a,b)=>a>=0&&b>a?JSON.parse(core.quadPoints(flat.grid,a,b)):[];
 const from=async x=>{
   const job=load(from64(x));
   try{
     const doc=await job.promise;
     for(let k=0;k<doc.numPages;k++){
       const pg=await doc.getPage(k+1);
       const data=await pg.getTextContent({normalizeWhitespace:true});
       const marks=(await pg.getAnnotations({intent:"any"})).filter(z=>z.subtype==="Highlight");
       if(marks.length){
         const text=await paint(pg,data);old[k]=text;
         const m=index(data,text);
         for(const r of marks){
           const id=r.contentsObj?.str||"";
           if(!/^case-[0-9]+$/.test(id))throw Error("unlabelled old span");
           const step={id,source:k,sourceQ:[]};reports.push(step);
           if(!m.valid){step.dropped="inputMap";continue}
           const q=Array.from(r.pfQuad||r.quadPoints||[]);
           const t=JSON.parse(core.selectGlyphs(m.flat.grid,new Float64Array(q)));
           if(!t.used||t.end<=t.start){step.dropped="noText";continue}
           const start=m.start[t.start],end=m.end[t.end-1];
           if(!(start>=0&&end>start&&end<=text.length)){step.dropped="bounds";continue}
           step.sourceQ=quads(m,t.start,t.end);
           step.start=start;step.end=end;
         }
       }
       pg.cleanup()
     }
   }finally{await job.destroy()}
 };
 await from(x);
 const job=load(from64(y));const doc=await job.promise;
 for(let k=0;k<doc.numPages;k++){
    const pg=await doc.getPage(k+1);
    const data=await pg.getTextContent({normalizeWhitespace:true});
    texts.push(await paint(pg,data));
    pg.cleanup()
 }
 window.testing.fluxMap=async items=>{
   try{
     const pages=new Map();
     for(const item of items){
       const z=item.result;
       if(!z)continue;
       if(!pages.has(z.index))pages.set(z.index,[]);
       pages.get(z.index).push(item);
     }
     for(const [page,rows]of pages){
       const pg=await doc.getPage(page+1);
       const data=await pg.getTextContent({normalizeWhitespace:true});
       const m=index(data,texts[page]);
       for(const item of rows){
         const z=item.result;
         if(!m.valid||m.s!==texts[page]){item.dropped="outputMap";continue}
         const begin=m.end.findIndex(v=>v>z.start);
         const end=m.start.findLastIndex(v=>v<z.end)+1;
         const quad=quads(m,begin,end);
         if(quad.length)item.quad=quad;
         else item.dropped="noBox";
       }
       pg.cleanup()
     }
     return items
   }finally{await job.destroy()}
 };
 return {reports,texts,old}
}
