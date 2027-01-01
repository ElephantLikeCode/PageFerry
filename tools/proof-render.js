// The source of truth is the writer's checked output. Only the guide
// rectangles are painted on a separate transparent canvas, never in a PDF.
// Coalesce input and use one writer at a time. A page or decision change
// invalidates in-flight pixels immediately, including the narrow previews.
function makeProofRenderer(book,root,buttons){
  const id=name=>root.querySelector("#"+name);
  const frame=root.querySelector(".leafFrame"),pageCanvas=id("leafPage"),zoom=id("leafZoom");
  const boxes=document.createElement("canvas");
  boxes.className="proofBoxes";boxes.setAttribute("aria-hidden","true");frame.append(boxes);
  const info=id("proofLegend"),notice=id("proofBusy"),detail=id("leafDetails");
  const signed=book.b.signed||book.b.outputUnavailable||book.readOnly;
  let serial=0,alive=true,timer=null,tail=false,old=false,more=false,explicit=false;
  let latest=null,running=false,paint=null,cached=null,previewTask=null;
  let items=[],lastSelection=[],blocked=false,rendered=false,failed=false;
  const live=()=>alive&&root.open&&project===book;
  const valid=ticket=>live()&&ticket===serial;
  const ready=()=>live()&&!blocked&&!failed&&cached?.bytes;
  const large=()=>book.b.bytes.length>9*1024*1024||book.b.count>120||lastSelection.length>60;
  const wantCopy=()=>!signed&&lastSelection.length>0&&(explicit||!large());
  const originalOf=r=>r.page;
  const targetOf=r=>tail?chosen(r)?.tail:chosen(r);
  const targetPage=()=>targetOf(items[0])?.page;
  function release(){
    if(previewTask){const task=previewTask;previewTask=null;void task.destroy().catch(()=>{})}
    cached=null;
  }
  function invalidate(){
    const chosenNow=book.rows.filter(r=>r.action==="keep").map(r=>[r,chosen(r),r.body,r.manual,r.chosen,r.choices]);
    const equal=chosenNow.length===lastSelection.length&&
      chosenNow.every((key,i)=>key.every((v,k)=>v===lastSelection[i][k]));
    if(!equal){release();lastSelection=chosenNow;explicit=false}
  }
  function pageTitle(){
    const index=old?originalOf(items[0]):targetPage();
    const label=(old?"旧稿":"新稿")+"第 "+(index+1)+" 页";
    id("leafCaption").textContent=label;
    pageCanvas.setAttribute("aria-label",label+(!old&&cached?"，已写入所选批注":""));
    id("leafBefore").setAttribute("aria-pressed",String(old));
    id("leafAfter").setAttribute("aria-pressed",String(!old));
    id("leafAfter").textContent=wantCopy()?"新稿副本":"新稿";
    id("leafAfter").disabled=!Number.isInteger(targetPage());
    id("proofTail").hidden=old||!chosen(items[0])?.tail;
    id("proofTail").textContent=tail?"看前半段":"看跨页部分";
    id("proofExact").hidden=old||signed||!lastSelection.length||wantCopy()&&!failed;
    id("proofExact").textContent=failed?"重试预览":"预览写入后的副本";
    const labelFile=old?book.a.file.name:book.b.file.name;
    const heading=id("proofName");
    heading.textContent=(old?"旧稿":"新稿")+(matchMedia("(max-width:340px)").matches?"":"　"+labelFile);
    heading.setAttribute("aria-label",(old?"旧稿 ":"新稿 ")+labelFile+"。查看两份文件名");
    heading.title=labelFile;
    return index;
  }
  function displayZoom(){
    const enabled=more&&rendered&&detail.childElementCount>0;
    detail.hidden=!enabled;frame.hidden=enabled;
    zoom.disabled=!rendered||!detail.childElementCount;
    zoom.setAttribute("aria-pressed",String(enabled));
    zoom.textContent=enabled?"整页":items.length===2?"放大两处":"放大标记";
  }
  function setBusy(pending){
    frame.setAttribute("aria-busy",String(pending));
    for(const cut of root.querySelectorAll(".leafCut"))cut.setAttribute("aria-busy",String(pending));
    buttons();
  }
  // Fit the actual selection plus context in both dimensions. The embedded
  // preview uses the actual pixels even on a rotated or cropped source page.
  function cut(sheet,bounds,small){
    const [l,t,r,b]=bounds,{width:w,height:h}=sheet;
    const edge=w*(small?.023:.055);
    let width=Math.min(w,Math.max(w*(small?.30:.64),r-l+edge*2,(b-t)*1.65));
    const height=Math.min(h,Math.max(b-t+w*(small?.024:.054),width*(small?.11:.117)));
    let x=Math.max(0,Math.min(w-width,(l+r-width)/2));
    const y=Math.max(0,Math.min(h-height,(t+b-height)/2));
    // Find a nearby word space rather than slicing the first and last
    // word in half. This crops a raster only, never the stored PDF geometry.
    if(small&&b-t>4&&b-t<h*.065&&width<w*.9){
      const top=Math.max(0,Math.floor(t)),bottom=Math.min(h,Math.ceil(b));
      const pixels=sheet.getContext("2d").getImageData(0,top,w,Math.max(1,bottom-top)).data;
      function boundary(edge,a,z){
        let start=-1,best=edge,cost=Infinity;
        const lo=Math.max(0,Math.round(edge-.065*w),Math.ceil(a));
        const hi=Math.min(w,Math.round(edge+.065*w),Math.floor(z));
        for(let i=lo;i<=hi;i++){
          let white=i<hi;
          for(let j=4*i;white&&j<pixels.length;j+=4*w){
            if(Math.min(pixels[j],pixels[j+1],pixels[j+2])<221)white=false;
          }
          if(white){if(start<0)start=i;continue}
          if(start>=0&&i-start>=Math.max(3,Math.min(.005*w,.17*(b-t)))){
            const mid=Math.round(Math.max(start+2,Math.min(i-2,edge)));
            if(Math.abs(mid-edge)<cost){best=mid;cost=Math.abs(mid-edge)}
          }
          start=-1;
        }
        return best;
      }
      const x2=boundary(x+width,r+.008*w,w);
      x=boundary(x,0,l-.008*w);width=x2-x;
    }
    const out=document.createElement("canvas");
    const ratio=Math.min(1,(small?960:1850)/width,1100/height);
    out.width=Math.max(1,Math.round(width*ratio));out.height=Math.max(1,Math.round(height*ratio));
    out.getContext("2d").drawImage(sheet,x,y,width,height,0,0,out.width,out.height);
    return out;
  }
  function guide(quads,view,selected){
    const ctx=boxes.getContext("2d"),unit=Math.max(1,view.width/540);
    ctx.save();ctx.lineWidth=unit*1.12;ctx.strokeStyle="#00675e";
    if(!selected)ctx.setLineDash([unit*3.4,unit*2.25]);
    ctx.beginPath();
    for(let i=0;i<quads.length;i+=8){
      const [l,t,r,b]=viewportBounds(quads.slice(i,i+8)),extra=unit*1.4;
      ctx.rect(l-extra,t-extra,r-l+2*extra,b-t+2*extra);
    }
    ctx.stroke();ctx.restore();
  }
  async function render(ticket){
    if(!valid(ticket))return;
    const original=old,withCopy=!original&&wantCopy(),index=pageTitle();
    const group=items.slice(),source=original?book.a:book.b;
    if(!Number.isInteger(index)||index<0||index>=source.count)throw Error("没有可核对的页码。");
    const {pdf,load}=await engine();
    if(!valid(ticket))return;
    if(withCopy&&!cached){
      const bytes=await writeCopy(book,()=>{});
      if(!valid(ticket))return;
      const task=load(bytes);
      previewTask=task;
      try{
        const doc=await task.promise;
        if(!valid(ticket)){
          if(previewTask===task)release();
          return;
        }
        cached={doc,bytes};
      }catch(problem){if(previewTask===task)release();throw problem}
    }
    if(!valid(ticket))return;
    const doc=withCopy?cached.doc:source.doc;
    const page=await doc.getPage(index+1);
    if(!valid(ticket))return;
    const initial=page.getViewport({scale:1});
    const long=Math.max(initial.width,initial.height);
    if(!Number.isFinite(long)||long<=0)throw Error("无法读取页面尺寸。");
    const mobile=matchMedia("(max-width:940px)").matches;
    const view=page.getViewport({scale:(mobile?1800:2400)/long});
    const sheet=document.createElement("canvas");
    sheet.width=Math.ceil(view.width);sheet.height=Math.ceil(view.height);
    const task=paint=page.render({canvasContext:sheet.getContext("2d"),viewport:view,annotationMode:pdf.AnnotationMode.ENABLE});
    try{await task.promise}finally{if(paint===task)paint=null}
    if(!valid(ticket))return;
    const spots=[];
    for(const row of group){
      try{
        const range=targetOf(row);
        const q=original?row.quad:await destination(source,range,tail?undefined:row);
        if(!valid(ticket))return;
        if(!safeQuad(q)||row.strokes)continue;
        const qs=viewQuads(view,q);
        const bounds=viewportBounds(qs);
        const [l,t,r,b]=bounds;
        if(!safeQuad(qs)||l>=view.width||r<=0||t>=view.height||b<=0||r<=l||b<=t)continue;
        spots.push({row,qs,bounds});
      }catch{ /* If geometry is not verified, show the whole page only. */ }
    }
    if(!valid(ticket))return;
    for(const canvas of [pageCanvas,boxes]){canvas.width=sheet.width;canvas.height=sheet.height}
    frame.style.aspectRatio=sheet.width+" / "+sheet.height;
    root.querySelector(".leafSheet").style.setProperty("--paper-aspect",String(sheet.width/sheet.height));
    pageCanvas.getContext("2d").drawImage(sheet,0,0);
    let dashed=false,outline=false;
    for(const {row,qs,bounds} of spots){
      if(!original&&!row.readerHold&&row.status!=="unsupported"&&row.action!=="skip"&&
         (row.action!=="keep"||!withCopy)){
        const selected=row.action==="keep";
        guide(qs,view,selected);
        if(selected)outline=true;else dashed=true;
      }
      const name="第 "+(row.index+1)+" 条";
      const fig=editionText("figure","","");
      const caption=editionText("figcaption","",name+"　"+(original?"旧稿":row.action==="keep"&&withCopy?"已选入副本":row.action==="skip"?"仅留旧稿":"新稿原文"));
      const enlarged=cut(sheet,bounds,false);enlarged.setAttribute("role","img");enlarged.setAttribute("aria-label",caption.textContent);
      fig.append(caption,enlarged);detail.append(fig);
      const inline=id("proofCut"+row.index);
      if(inline){
        inline.replaceChildren(cut(sheet,bounds,true));inline.hidden=false;
        inline.dataset.origin=original?"旧稿局部":row.action==="keep"&&withCopy?"副本局部":"新稿局部";
      }
    }
    sheet.width=0;
    const keys=[];
    if(original)keys.push("旧稿原页，保留原有批注。");
    else{
      if(dashed)keys.push("虚线框是待选位置，不会写入 PDF。");
      if(outline)keys.push("实线框是已选位置，框线只供定位。");
      if(withCopy)keys.push("副本保留新稿已有的批注。");
      else if(!keys.length)keys.push("新稿原页，未叠加旧稿批注。");
    }
    info.textContent=keys.join("");
    pageTitle();rendered=true;blocked=false;notice.hidden=true;
    frame.classList.remove("proofError");
    displayZoom();setBusy(false);
  }
  async function drain(){
    if(!live()||running||latest===null)return;
    running=true;
    const ticket=latest;latest=null;
    try{await render(ticket)}
    catch(error){
      if(valid(ticket)){
        failed=true;blocked=false;rendered=false;
        notice.textContent="本页预览未生成";
        frame.classList.add("proofError");
        info.textContent="选择仍保留。可重试，或切到并排查看原文。";
        pageTitle();displayZoom();setBusy(false);
      }
    }finally{running=false;if(live()&&latest!==null)void drain()}
  }
  function schedule(){
    if(!live()||!items.length)return;
    const ticket=++serial;clearTimeout(timer);latest=null;
    paint?.cancel();invalidate();
    if(!Number.isInteger(targetPage()))old=true;
    failed=false;blocked=true;rendered=false;pageTitle();
    notice.hidden=false;frame.classList.remove("proofError");
    notice.textContent=!old&&wantCopy()&&!cached?"正在写入并核对副本…":"正在打开页面…";
    detail.replaceChildren();info.textContent="";
    for(const cut of root.querySelectorAll(".leafCut")){cut.hidden=true;cut.replaceChildren()}
    pageCanvas.width=0;boxes.width=0;
    displayZoom();setBusy(true);
    timer=setTimeout(()=>{if(valid(ticket)){latest=ticket;void drain()}},!old&&wantCopy()&&!cached?125:0);
  }
  id("leafBefore").onclick=()=>{if(!old||failed){old=true;tail=false;schedule()}};
  id("leafAfter").onclick=()=>{if(old||failed){old=false;schedule()}};
  id("proofTail").onclick=()=>{tail=!tail;schedule()};
  id("proofExact").onclick=()=>{explicit=true;old=false;schedule()};
  zoom.onclick=()=>{more=!more;displayZoom()};
  return {
    ready,large,
    locked:()=>blocked&&wantCopy()&&!old,
    show(group,reveal){
      const changedPage=items[0]!==group[0];
      items=group;
      if(changedPage||reveal||!chosen(group[0])?.tail)tail=false;
      if(changedPage||reveal)old=false;
      schedule();
    },
    destroy(){
      alive=false;serial++;clearTimeout(timer);paint?.cancel();release();
      pageCanvas.width=0;boxes.width=0;detail.replaceChildren();
    }
  };
}
