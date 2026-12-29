// A sixth scenario uses the public pdf-lib embedPages / drawPage
// operations without passing any target coordinates to the matcher.
async function reducePaper(study,note,signal){
 const src=study.raw,items=src.getPages(),spec=[];
 const volume=await runtimeLib.PDFDocument.create({updateMetadata:false});
 for(const page of items){
   const {x,y,width:w,height:h}=page.getMediaBox();
   const crop=page.getCropBox();
   if(page.getRotation().angle!==0||x!==0||y!==0||
      !Number.isFinite(w+h)||w<=0||h<=0||w>4800||h>4800||
      crop.x!==0||crop.y!==0||crop.width!==w||crop.height!==h||
      (readObj(page.node,"UserUnit")?.asNumber?.()??1)!==1||
      readObj(page.node,"Group"))
     fail("缩版只适合未旋转、未裁切也没有透明组的普通页面，其余练习仍可使用。");
   spec.push({w,h,s:5/6,x:w/12,y:h/12});
 }
 // Use a throw-away reader, so the PDF library cannot normalize any
 // of the original streams in RAM between test runs.
 const duplicateDoc=await duplicate(src,orderFor(items.length,study.active,"same"),signal);
 const available=duplicateDoc.getPages().filter(p=>p.node.Contents());
 const forms=available.length?await volume.embedPages(available):[];
 let at=0;
 for(const [i,q]of spec.entries()){
   signal.throwIfAborted();note("缩小正文并保留纸张大小",i,spec.length);
   const p=volume.addPage([q.w,q.h]);
   if(duplicateDoc.getPage(i).node.Contents())
     p.drawPage(forms[at++],{x:q.x,y:q.y,xScale:q.s,yScale:q.s});
   if(i%8===0)await nextPaint();
 }
 if(at!==forms.length)fail("没有完整生成缩版。");
 return {volume,spec};
}
function projectRow(w,m){
 const f=w.spec?.[m.page];
 if(!f)return m;
 const move=vs=>vs.map((v,i)=>v*f.s+(i%2?f.y:f.x));
 return {...m,data:m.data.map(move),box:move(m.box)};
}
