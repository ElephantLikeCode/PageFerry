// A separate, opt-in path for a PDF with no live records. No automatic
// selection, no restored sessions, no interaction with the ordinary ledger.
function offerLayerReview(oldFile,newFile){
  const el=document.createElement("button");
  el.id="liftEntry";el.type="button";el.textContent="还能看见笔迹？尝试分离";
  el.onclick=()=>reviewLayers(oldFile,newFile);
  $("formError").append(el);
  el.scrollIntoView({block:"nearest"});
}
async function blankLayerPage(row,target){
  const {lib}=await engine();
  const temp=await lib.PDFDocument.create();
  temp.addPage(target.pages[row.page].view.slice(2));
  pasteLayer(temp.context,{...row,page:0},temp,lib,nameFor(1));
  return layerDocument(await temp.save({useObjectStreams:false}),1);
}
async function drawLayerPage(book,n,withMarks,canvas,size=1740){
  const pg=await book.doc.getPage(n+1);
  const v=pg.getViewport({scale:1});
  const viewport=pg.getViewport({scale:size/Math.max(v.width,v.height)});
  // Render into the same detached canvas used during export. Chromium
  // may paint text on a displayed canvas with different antialiasing.
  const pixels=await paperPixels(book,n,size,withMarks);
  canvas.width=Math.max(1,Math.ceil(viewport.width));
  canvas.height=Math.max(1,Math.ceil(viewport.height));
  const context=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  context.putImageData(new ImageData(pixels,canvas.width,canvas.height),0,0);
}
async function reviewLayers(oldFile,newFile){
  const dialog=$("liftBook"),frame=$("liftFrame"),picker=$("liftSelect");
  if(abort||project||dialog.open||files.A!==oldFile||files.B!==newFile)return;
  const ctl=abort=new AbortController(),{signal}=ctl;
  const views=["Old","Marks","Clean","After"];
  const labels=["旧版原页","已分离的画面","新版原页","加上笔迹后"];
  const picked=new Set(),seen=new Set();
  const bottom=dialog.querySelector(".liftBottom");
  let job,at=0,tab=3,version=0,zoom=false,busy=false,pending=true;
  let queue=Promise.resolve(),last=null,closed=false,submitted="";
  const selection=()=>[...picked].sort((a,b)=>a-b).join(",");
  const push=(id,state)=>$(id).setAttribute("aria-pressed",String(state));
  const tell=t=>setText("liftMessage",t);
  const working=(title,content)=>{
    $("liftState").className="workNote";
    const head=document.createElement("strong");head.textContent=title;
    $("liftState").replaceChildren(head,document.createTextNode(content));
    hide("liftStrip");bottom.hidden=true;
  };
  function discardCheck(ask){
    hide("liftConfirm",!ask);bottom.hidden=ask||!job?.rows.length;
    $("liftStrip").inert=ask;
    if(ask)$("liftStay").focus();
  }
  function leave(){
    if(closed||busy)return;
    if(dirty&&$("liftConfirm").hidden){discardCheck(true);return}
    if(dirty){discardCheck(false);$("liftExit").focus();return}
    dispose();
  }
  async function dispose(){
    if(closed)return;
    closed=true;dirty=false;version++;ctl.abort();
    dialog.close();
    $("liftEntry")?.focus();
    dialog.onkeydown=dialog.oncancel=dialog.onclose=picker.onchange=null;
    dialog.querySelectorAll("button").forEach(btn=>{btn.onclick=null});
    picker.replaceChildren();
    try{await queue}finally{
      for(const id of ["liftCanvas","liftOldPage"])$(id).width=$(id).height=1;
      await job?.a.destroy();await job?.b.destroy();await job?.sample?.destroy();
      if(abort===ctl)abort=null;
    }
  }
  function updateControls(){
    if(closed||!job?.rows.length)return;
    const selected=picked.has(at),n=picked.size;
    dirty=selection()!==submitted;
    for(const [k,r]of job.rows.entries()){
      const flag=picked.has(k)?"✓ ":seen.has(k)?"– ":"";
      picker.options[k].textContent=flag+"旧 "+(r.old+1)+" → 新 "+(r.page+1)+"　("+ (k+1)+"/"+job.rows.length+")";
    }
    picker.selectedIndex=at;
    push("liftChoose",selected);
    setText("liftChoose",selected?"撤回这页":"保留这页");
    setText("liftPass",selected||seen.has(at)?"下一页":"跳过");
    setText("liftSave",busy?"回读中…":n?"导出副本 ("+n+")":"导出副本");
    $("liftSave").disabled=busy||!n||pending;
    $("liftChoose").disabled=busy||pending||(!selected&&tab!==3);
    $("liftPass").disabled=busy||job.rows.length<2;
    $("liftExit").disabled=busy;
    picker.disabled=busy;
    $("liftPrev").disabled=busy||at<=0;
    $("liftNext").disabled=busy||at>=job.rows.length-1;
    for(const [i,key]of views.entries()){
      push("lift"+key,i===tab);$("lift"+key).disabled=busy;
    }
    const r=job.rows[at];
    setText("liftOldCaption","旧版原页　"+(r.old+1));
    setText("liftCaption",labels[tab]+"　"+(tab===0?r.old+1:r.page+1));
  }
  function setZoom(v){
    zoom=v;frame.classList.toggle("zoomed",zoom);push("liftZoom",zoom);
    setText("liftZoom",zoom?"整页查看":"放大查看");
    const row=job?.rows[at];
    frame.querySelectorAll("figure>div").forEach(div=>{
      if(!zoom||!row||!div.clientWidth){div.scrollTo(0,0);return}
      const [x,y,X,Y]=row.rect,old=div.parentElement.id==="liftLeft"||tab===0;
      const sheet=old?row.view:job.b.pages[row.page].view;
      const u=((x+X)/2-(old?row.shift[0]:0))/sheet[2];
      const v=1-((y+Y)/2-(old?row.shift[1]:0))/sheet[3];
      div.scrollTo(u*div.scrollWidth-div.clientWidth/2,v*div.scrollHeight-div.clientHeight/2);
    });
  }
  function paintLayer(){
    if(busy||closed)return;
    const token=++version,r=job.rows[at],which=tab;
    pending=true;updateControls();frame.classList.add("wait");tell("正在绘制这页…");
    queue=queue.then(async()=>{
      if(closed||token!==version)return;
      let sheet;
      try{
        if(last!==r){
          await drawLayerPage(job.a,r.old,false,$("liftOldPage"),r.reviewSize);last=r;
        }
        if(closed||token!==version)return;
        if(which===1)sheet=await blankLayerPage(r,job.b);
        const [book,i,marks]=[[job.a,r.old,false],[sheet,0,true],[job.b,r.page,false],[job.sample,r.page,true]][which];
        await drawLayerPage(book,i,marks,$("liftCanvas"),r.reviewSize);
        if(closed||token!==version)return;
        if(which===3){
          const c=$("liftCanvas");
          const pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
          const stamp=await sealStampPixels(job.sample,r,pixels,r.reviewSize??1740);
          const content=await fingerprint(pixels);
          if(closed||token!==version)return;
          r.displayed=content;r.displayedClip=stamp;
        }
        pending=false;frame.classList.remove("wait");updateControls();
        const msg=!r.identical?"两版文字提取有差异，请仔细检查落点。":r.bag.omitted?"原页的绘图设置不全，请核对颜色和范围。":r.bag.kind==="pencil"?"这页的画线将合为一枚图章，请核对颜色和落点。":"请检查有没有夹带原图或漏掉笔迹。";
        tell(which===3?(picked.has(at)?"将保留这页。":msg):"切回“合上笔迹”后可保留这页。");
      }catch{
        if(!closed&&token===version){
          tell("无法显示这页，请切换页面重试。");pending=false;updateControls();
          $("liftChoose").disabled=true;
        }
      }finally{await sheet?.destroy()}
    });
  }
  function move(to){
    if(busy||closed||to<0||to>=job.rows.length)return;
    at=to;tab=3;setZoom(false);paintLayer();
  }
  function decide(keep){
    if(closed||busy)return;
    if(keep&&(pending||tab!==3&&!picked.has(at)))return;
    const remove=keep&&picked.has(at);
    if(remove){picked.delete(at);seen.delete(at);job.checked.delete(job.rows[at]);job.checkedClip.delete(job.rows[at]);delete job.rows[at].screenProof;delete job.rows[at].screenClip}
    else{if(keep){if(!job.rows[at].displayed)return;job.rows[at].screenProof=job.rows[at].displayed;job.checked.set(job.rows[at],job.rows[at].displayed);job.rows[at].screenClip=job.rows[at].displayedClip;job.checkedClip.set(job.rows[at],job.rows[at].displayedClip);picked.add(at)}seen.add(at)}
    updateControls();
    if(remove){tell("已撤回这页。");return}
    const next=job.rows.findIndex((r,k)=>k>at&&!seen.has(k));
    const remaining=next<0?job.rows.findIndex((r,k)=>!seen.has(k)):next;
    if(remaining>=0)move(remaining);
    else if(!keep&&job.rows.length>1)move((at+1)%job.rows.length);
    else tell("已看完全部候选。保留 "+picked.size+" 页，导出时会保留新版的全部页面。");
  }
  async function exportChoice(){
    if(closed||busy||pending||!picked.size)return;
    busy=true;updateControls();tell("正在生成副本并逐页回读…");
    try{
      const selected=job.rows.filter((r,k)=>picked.has(k));
      const bytes=await writeLayers(job,selected,signal);
      signal.throwIfAborted();
      const base=newFile.name.replace(/\.pdf$/i,"").replace(/[\\/:*?"<>|]/g,"_").slice(0,120);
      saveBlob(bytes,"application/pdf",base+"-纸面笔迹.pdf");
      submitted=selection();
      tell("已请求下载新版全本。"+selected.length+" 页带有可移除的图章，请打开复查。");
    }catch(e){if(!closed)tell(reportError(e))}
    finally{busy=false;updateControls()}
  }
  $("liftExit").disabled=false;discardCheck(false);setZoom(false);
  working("检查纸面笔迹","两份文件只在这里比对。可随时关闭。");
  dialog.showModal();
  listen("liftExit",leave);listen("liftStay",()=>{discardCheck(false);$("liftExit").focus()});
  listen("liftDiscard",dispose);
  dialog.oncancel=e=>{e.preventDefault();if(!busy)leave()};
  dialog.onclose=()=>dispose();
  let result;
  try{
    const stage={old:"旧版",new:"新版",drawing:"分离绘图",proof:"合回新版核对"};
    result=await layerStudy(oldFile,newFile,(key,i,n)=>{
      if(!closed)working(stage[key]+"　"+i+" / "+n,"只查独立绘制的线条或透明画面。不会自动写入。");
    },signal);
    if(closed){await result.a.destroy();await result.b.destroy();await result.sample?.destroy();return}
    job=result;
    if(!job.rows.length){
      const reason=job.info.read?"两版页面无法唯一对应，或合上笔迹后，画面与原页不够接近。":"没有找到可单独取出的绘图。";
      working("没有能稳妥分开的页",reason+" 如果笔迹和底纸已经合成一张图片，请从原阅读器重新导出，保留可编辑批注。");return;
    }
    $("liftState").className="";
    setText("liftState","旧版 "+job.a.count+" 页，找到 "+job.rows.length+" 页可核对。导出新版全本，选中页各加一枚可移除的图章。可能有色差，不含单笔、作者或日期。请勿用于遮盖或签章。");
    hide("liftStrip",false);bottom.hidden=false;
    for(const r of job.rows)picker.add(new Option());
    picker.onchange=()=>move(picker.selectedIndex);
    for(const [i,key]of views.entries())listen("lift"+key,()=>{if(!busy){tab=i;paintLayer()}});
    listen("liftPrev",()=>move(at-1));listen("liftNext",()=>move(at+1));
    listen("liftPass",()=>decide(false));listen("liftChoose",()=>decide(true));
    listen("liftSave",exportChoice);listen("liftZoom",()=>setZoom(!zoom));
    dialog.onkeydown=e=>{
      if(busy||e.target===picker||!$("liftConfirm").hidden||e.altKey||e.metaKey||e.ctrlKey)return;
      if(["ArrowRight","ArrowLeft"].includes(e.key)){e.preventDefault();move(at+(e.key==="ArrowRight"?1:-1))}
    };
    paintLayer();
  }catch(e){
    if(!closed)working("无法分离这两份文件",reportError(e));
  }
}
