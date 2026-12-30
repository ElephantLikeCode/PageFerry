// A selection can intersect the tip of an integral sign belonging
// to the next line. Only inspect the same printed line, on request.
async function captureLine(book,page,box){
  const {pdf}=await engine();
  const pg=await book.doc.getPage(page+1),viewport=pg.getViewport({scale:1});
  const [left,top]=viewport.convertToViewportPoint(box[0],box[1]);
  const [right,bottom]=viewport.convertToViewportPoint(box[2],box[5]);
  const delta=bottom-top;
  if(!(delta>=4&&delta<=60&&right>left&&left>=0&&top>=0&&right<=viewport.width&&bottom<=viewport.height))return;
  const x=Math.max(0,left-delta),y=Math.max(0,top-1.5*delta);
  const k=3,w=Math.round((Math.min(viewport.width,right+delta)-x)*k);
  const h=Math.round((Math.min(viewport.height,bottom+1.5*delta)-y)*k);
  if(!(w>=64&&h>=36&&w<=2800&&h<=440&&w*h<=720000))return;
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  try{
    const ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
    await pg.render({canvas,canvasContext:ctx,viewport,transform:[k,0,0,k,-k*x,-k*y],
      annotationMode:pdf.AnnotationMode.DISABLE,background:"rgb(255,255,255)"}).promise;
    const data=ctx.getImageData(0,0,w,h).data;
    // A blank or undrawable text layer is not a visual witness.
    let dark=0,light=0;
    for(let y0=Math.ceil(k*(top-y));y0<Math.floor(k*(bottom-y));y0++){
      for(let x0=Math.ceil(k*(left-x));x0<Math.floor(k*(right-x));x0++){
        const i=4*(w*y0+x0),v=data[i]+2*data[i+1]+data[i+2];
        if(v<670)dark++;
        if(v>970)light++;
      }
    }
    if(dark<w/3||light<w)return;
    return {data,w,h};
  }finally{canvas.width=canvas.height=0}
}
async function matchingLine(old,book,row,live){
  const page=row.page,p=old.pages[page],q=book.pages[page];
  if(!p?.offsets||!q?.offsets||!equalView(p,q)||p.rotation!==0||q.rotation!==0||
    p.unit!==q.unit||!checkQuads(book,{page},row.quad))return;
  const box=new Float64Array(row.quad);
  const read=async doc=>{
    const grid=await doc.grid(page);
    const span=stripEngine(grid,box);
    if(span.length!==2)return;
    const [start,end]=span,s={page,start,end},map=doc.pages[page];
    if(!quoteBoundary(map,start)||!quoteBoundary(map,end)||uncertainAt(map,s))return;
    const text=clipText(doc,s);
    if(!text||text.length>550||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufffd\u202a-\u202e\u2066-\u2069]/u.test(text))return;
    const quad=quadFrom(doc,s,grid);
    if(!quad.length||!checkQuads(doc,s,quad))return;
    return {s,text,quad,geometry:grid.slice(8*start,8*end)};
  };
  const a=await read(old);
  if(!a||!live())return;
  const b=await read(book);
  if(!b||!live()||!validTarget(book,row,b.s)||a.text!==b.text||
    a.geometry.length!==b.geometry.length||
    !a.geometry.every((v,i)=>Math.abs(v-b.geometry[i])<.025))return;
  // Do not offer a new mark over an existing mark of the same type.
  if(book.existing.some(r=>r.page===page&&r.type===row.type&&
    (r.body&&r.body===row.body||r.quad?.some((_,i,t)=>i%8===0&&
    t[i]<box[2]&&t[i+2]>box[0]&&t[i+1]>box[5]&&t[i+5]<box[1]))))return;
  const left=await captureLine(old,page,box);
  if(!left||!live())return;
  const right=await captureLine(book,page,box);
  if(!right||!live()||left.w!==right.w||left.h!==right.h||
    !left.data.every((v,i)=>right.data[i]===v))return;
  return b;
}
function bindLineCheck(row,book,busy,open,clear){
  if(row.from||!row.anchored||row.issue!=="fragment"||row.action||row.strokes||
    row.patch||row.brokenEdit||row.replyTo||row.components||row.readerLocked||
    row.readerHold||!SUPPORTED.includes(row.type)||!safeQuad(row.quad)||row.quad.length!==8||
    !book.pages[row.page])return;
  $("needle").closest(".findBar").insertAdjacentHTML("afterend",
    '<div class="quoteTools"><button class="textLink" id="findBand">按旧框核对同页</button>'+
    '<bdi>第 '+(row.page+1)+' 页 · 原选区可能碰到了邻行</bdi></div>');
  const button=$("findBand"),panel=button.closest(".findTools");
  let ticket=0;
  const stop=()=>{ticket++;button.disabled=false};
  // A fresh search or manual click cancels even an unfinished paint.
  for(const event of ["click","input","keydown"])panel.addEventListener(event,stop,{capture:true});
  $("targetCanvas").addEventListener("pointerdown",stop,{capture:true});
  listen("findBand",async()=>{
    if(!button.isConnected||busy()){
      setText("positionText","请先退出分段框选，或返回前段，再核对旧框。");
      return;
    }
    const id=++ticket,live=()=>id===ticket&&button.isConnected&&row===rowAt();
    clear();
    hide("hits");button.disabled=true;
    setText("positionText","正在对照这行字和邻行的印刷画面…");
    let hit;
    try{hit=await matchingLine(project.a,book,row,live)}
    catch{if(live())setText("positionText","未能核对这页。仍可搜词或手动点选。");return}
    finally{if(live())button.disabled=false}
    if(!live())return;
    if(!hit){
      setText("positionText","无法证实两版同页的这行文字和画面一致。请搜词或手动点选。");
      return;
    }
    const hits=$("hits");
    setText("positionText","两版局部画面一致。点这行预览，再核对上下标、符号和行尾。");
    put("hits",'<button data-quote-hit="0"><b>第 '+(hit.s.page+1)+' 页</b><bdi dir="auto"><mark>'+
      esc(quoteClean(hit.text))+'</mark></bdi></button>');
    hide("hits",false);hits.scrollTop=0;
    hits.onclick=e=>{
      if(!e.target.closest("[data-quote-hit]")||!button.isConnected||busy()||rowAt()!==row)return;
      hide("hits");open(hit.s);
    };
  });
}
