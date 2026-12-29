// Compare this group's appearance to the paper without saving a whole
// copy for every key press. Use the exporter's PDF annotation objects,
// including their original appearance programs, over a fresh copy of the background.
// No strokes are interpolated. This single-group view is independent of
// the final whole-document export preview.
function canPreviewMarks(row,where){
  return !!(row.pens?.length&&where?.patch&&row.pens.length===row.strokes.length);
}
async function previewPlate(book,index,row,viewport,canvas){
  const {lib,pdf,load}=await engine();
  const doc=await lib.PDFDocument.create();
  const [l,b,r,t]=book.pages[index].view;
  const page=doc.addPage([r-l,t-b]);
  page.setMediaBox(l,b,r-l,t-b);
  page.setCropBox(l,b,r-l,t-b);
  const profiles=new Map();
  for(const [k,pen]of row.pens.entries()){
    if(!canvas.isConnected)return;
    putPen(page,pen,profiles,{Type:"Annot",P:page.ref,NM:lib.PDFString.of("view-"+k),
      Contents:lib.PDFHexString.fromText(tidy(pen.row.body)),T:lib.PDFHexString.fromText(tidy(pen.row.author))});
    if(k%40===39)await nextPaint();
  }
  const data=await doc.save({useObjectStreams:false,updateFieldAppearances:false});
  if(!canvas.isConnected)return;
  const task=load(data);
  try{
    const paper=await task.promise;
    const pg=await paper.getPage(1);
    if(!canvas.isConnected)return;
    const cover=document.createElement("canvas");
    cover.width=canvas.width;cover.height=canvas.height;
    // Font rasterization on transparent canvas can differ from an
    // opaque PDF page. Start on the very same opaque paper instead.
    const g=cover.getContext("2d",{alpha:false,willReadFrequently:true});
    g.drawImage(canvas,0,0);
    await pg.render({canvasContext:g,canvas:cover,viewport,
      annotationMode:pdf.AnnotationMode.ENABLE,background:"rgba(0,0,0,0)"}).promise;
    if(!canvas.isConnected)return;
    // Confirm this sheet actually shows a difference. A blank
    // annotation preview is more confusing than an explicit fallback.
    const paperCtx=canvas.getContext("2d");
    for(let top=0;top<cover.height;top+=80){
      const h=Math.min(80,cover.height-top);
      const a=g.getImageData(0,top,cover.width,h).data;
      const b=paperCtx.getImageData(0,top,cover.width,h).data;
      for(let j=0;j<a.length;j++)if(Math.abs(a[j]-b[j])>9)return cover;
    }
    return;
  }finally{await task.destroy().catch(()=>{})}
}
async function markedView(book,index,row,view,canvas,toggle,caption,show=true){
  if(!canvas?.isConnected||!toggle||!view)return;
  toggle.disabled=true;
  toggle.onclick=null;
  toggle.textContent="正在叠加…";
  try{
    const layer=await previewPlate(book,index,row,view,canvas);
    if(!canvas.isConnected||!toggle.isConnected)return;
    if(!layer)throw Error("没有可显示的笔迹");
    // Keep the paper unchanged. The two canvases have the same CSS
    // fit rules and intrinsic size, even on a narrow rotated screen.
    layer.className="ferryMarks";
    layer.dataset.ready="yes";
    layer.setAttribute("aria-hidden","true");
    canvas.parentNode.append(layer);
    const refresh=()=>{
      layer.hidden=!show;
      toggle.textContent=show?"只看底图":"显示这组标记";
      toggle.setAttribute("aria-label",show?"只看新版底图":"在新版上显示这组标记");
      canvas.dataset.preview=show?"group":"paper";
      if(caption)caption.textContent=show?"本组预览":"新版底图";
    };
    refresh();
    toggle.disabled=false;
    toggle.onclick=()=>{show=!show;refresh()};
  }catch{
    if(!canvas.isConnected||!toggle.isConnected)return;
    toggle.textContent="仅显示底图";
    toggle.disabled=true;
    if(caption)caption.textContent="新版底图";
    canvas.dataset.preview="paper";
  }
}
