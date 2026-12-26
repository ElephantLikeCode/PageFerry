// Replacements in the old and new quote are shown in full, even when the
// preview canvas is clipped. Surrogate pairs remain intact in this view.
function highlightDiff(a,b){
  const x=Array.from(a),y=Array.from(b);
  if(a===b||!x.length||!y.length)return [esc(a),esc(b)];
  const m=x.length,n=y.length;
  if(m*n>260000)return [esc(a),esc(b)];
  const dp=Array.from({length:m+1},()=>new Uint32Array(n+1));
  for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)
    dp[i][j]=x[i]===y[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
  const old=[],next=[];
  let i=0,j=0;
  while(i<m||j<n){
    if(i<m&&j<n&&x[i]===y[j]){old.push(esc(x[i++]));next.push(esc(y[j++]))}
    else if(i<m&&(j===n||dp[i+1][j]>=dp[i][j+1]))old.push("<mark>"+esc(x[i++])+"</mark>");
    else next.push("<mark>"+esc(y[j++])+"</mark>");
  }
  return [old,next].map(v=>v.join("").replaceAll("</mark><mark>",""));
}
function viewQuads(view,q){
  const coords=[];
  for(let i=0;i<q.length;i+=2)coords.push(...view.convertToViewportPoint(q[i],q[i+1]));
  return coords;
}
function paintQuads(ctx,coords,color,shiftX=0,shiftY=0){
  ctx.save();ctx.translate(-shiftX,-shiftY);ctx.globalCompositeOperation="multiply";
  ctx.fillStyle=color;
  for(let i=0;i<coords.length;i+=8){
    ctx.beginPath();
    for(const off of [0,2,6,4])ctx[off?"lineTo":"moveTo"](coords[i+off],coords[i+off+1]);
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
async function renderPage(book,index,q,canvas,full=false,highlight=true){
  if(!canvas.isConnected)return;
  const pg=await book.doc.getPage(index+1);
  const original=pg.getViewport({scale:1});
  const geo=validShape(q)?viewQuads(original,q):[0,0,original.width,original.height];
  const [l,t,r,b]=viewportBounds(geo);
  const cssWidth=Math.max(230,Math.round(canvas.parentElement.clientWidth||380));
  const px=Math.min(2.6,Math.max(1.85,window.devicePixelRatio||1));
  const targetW=Math.min(2680,cssWidth*px);
  const width=full?original.width:Math.min(original.width,Math.max(286,cssWidth/1.13,r-l+58));
  const zoom=Math.min(targetW/width,full?3700/original.height:6);
  const view=pg.getViewport({scale:zoom});
  const w=Math.min(view.width,Math.round(width*zoom));
  const h=full?view.height:Math.min(view.height,w*(cssWidth<400 ? .51 : .48));
  const startX=full?0:Math.max(0,Math.min(view.width-w,(l+r)*.5*zoom-w*.5));
  const startY=full?0:Math.max(0,Math.min(view.height-h,(b+t)*.5*zoom-h*.55));
  canvas.width=Math.max(1,Math.floor(w));canvas.height=Math.max(1,Math.floor(h));
  const ctx=canvas.getContext("2d",{alpha:false});
  const {pdf}=await engine();
  if(!canvas.isConnected)return;
  const task=pg.render({canvasContext:ctx,canvas,viewport:view,transform:[1,0,0,1,-startX,-startY],
    annotationMode:highlight?pdf.AnnotationMode.DISABLE:pdf.AnnotationMode.ENABLE,
    background:"rgb(255,255,255)"});
  await task.promise;
  if(highlight&&validShape(q))paintQuads(ctx,viewQuads(view,q),book.role==="old"?"rgba(255,202,59,.66)":"rgba(56,209,153,.48)",startX,startY);
  if(!full&&highlight){
    ctx.fillStyle=book.role==="old"?"#eaa72d":"#118367";
    ctx.fillRect(0,Math.max(1,t*zoom-startY),Math.max(4,3*px),Math.min(h,Math.max(12,(b-t)*zoom)));
  }
  return view;
}

const stateNames={same:"原文一致",changed:"有改写",review:"需核对",missing:"未定位",unsupported:"仅记录"};
const issues={
  aligned:"原文相同，周围的文字也吻合。",
  slot:"前后文吻合，但中间的文字已变。请看改动后再确认。",
  reused:"原句也出现在另一个位置。请核对标题和适用对象，避免把笔记贴给另一段。",
  similar:"没有找到完全一样的句子。下方是相似段落，请核对改动。",
  removed:"这段的前后文在新版直接相连，原句可能已删。",
  claimed:"新版这句话更像是旧版的另一处原文，可能与当前批注无关。",
  scope:"相同的文字出现在不同小标题下。请打开原页，确认属于同一部分。",
  tie:"有多处几乎相同的内容。请选择正确位置。",
  short:"标记文字较短，容易和其他段落混淆。",
  weak:"原句仍在，但附近文字变化较大。请检查前后文。",
  many:"相同内容出现很多次，这里只列出部分候选。",
  collision:"另一条不同位置的标记也指向这里，请检查两条是否应该重合。",
  no_hit:"没有找到有依据的位置。你可以搜索改写后保留的词，或手动选取新版文字。",
  unmapped:"原标记没有覆盖可识别的文字，请在新版手动选择对应内容。",
  shape:"这种批注可在核对清单保留文字记录，暂不写入新版 PDF。",
  fragment:"原标记跨越不连续的文字，可能来自多栏或公式。请手动选取新版文字。",
  no_text:"旧版这一页没有可定位的文字。请对照原页，在新版手动选择。",
  geometry:"这里有特殊字符、阅读顺序或位置问题，建议查看原页再确认。",
  partial_index:"新版部分页面未能提取文字，请检查其他页是否也有同一段。",
  duplicate:"新版在此已有相同标记和笔记。再次确认会多写一份，建议跳过。",
  manual:"你已手动选择新版位置，请确认选中的文字范围。",
  typography:"原句的大小写、空格或字符形式发生变化，请核对是否影响含义。",
  bounds:"标记范围不完整，请手动定位。"
};
const markTitle=r=>clipText(project.a,r.from)||r.body||localizedKind[r.type]||r.type||"未命名批注";
const kindTitle=r=>localizedKind[r.type]||r.type||"其他";
const simplify=t=>String(t).replace(/\s+/g," ").trim();
const short=(t,n=90)=>t?.length>n?t.slice(0,n)+"…":t;
const statusOf=r=>r.action==="keep"?"已确认":r.action==="skip"?"已跳过":r.manual?"手动定位":stateNames[r.status];
const badge=r=>'<span class="badge '+(r.action||(r.manual?"manual":r.status))+'">'+esc(statusOf(r))+'</span>';
const readyRows=()=>project.rows.filter(r=>!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact);
function matchesMode(r){
  return mode==="all"||mode==="open"&&!r.action||mode==="risk"&&!r.action&&(r.status!=="same"||r.manual)||mode==="done"&&!!r.action;
}
function openSide(){$("sidebar").classList.add("open");hide("shade",false)}
function closeSide(){$("sidebar").classList.remove("open");hide("shade")}
function navigate(index){
  if(!project||index<0||index>=project.rows.length)return;
  active=index;paint();closeSide();
}
function listEntry(r){
  const dest=chosen(r);
  const range=(r.page+1)+" 页"+(dest?" → "+(dest.page+1)+" 页":"");
  const text=short(simplify(markTitle(r)),105);
  return '<button data-row="'+r.index+'" class="listItem '+(r.index===active?"active":"")+'" aria-current="'+(r.index===active)+'">'+
    '<span class="itemTop"><span>'+esc(kindTitle(r))+' · '+range+'</span>'+badge(r)+'</span>'+
    '<span class="itemContent">'+esc(text)+'</span></button>';
}
function refreshSide(){
  const {rows,b}=project;
  const n=rows.length;
  const done=rows.filter(r=>!!r.action).length;
  const kept=rows.filter(r=>r.action==="keep").length;
  const risk=rows.filter(r=>!r.action&&(r.status!=="same"||r.manual)).length;
  setText("total",n);
  setText("stats",kept+" 条已确认 · "+(done-kept)+" 条跳过 · "+(n-done)+" 条待处理");
  $("progress").style.width=100*done/n+"%";
  setText("trackN",kept);
  put("filters",[["all","全部"],["open","待处理"],["risk","需核对 "+risk],["done","已处理"]].map(([m,t])=>
     '<button data-filter="'+m+'" aria-pressed="'+(mode===m)+'">'+t+'</button>').join(""));
  const items=rows.filter(matchesMode);
  const list=$("list");
  put("list",items.length?items.map(listEntry).join(""):'<p class="blank">这个分类中暂无批注。</p>');
  const curr=list.querySelector(".active");
  if(curr){
    const y=curr.offsetTop-list.offsetTop;
    if(y<list.scrollTop||y+curr.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=curr.offsetTop-list.offsetTop-list.clientHeight*.31;
  }
  const count=readyRows().length;
  hide("batch",!count);
  put("batch",icon("adv")+"批量确认原文一致的 "+count+" 条");
  setText("scopeHint",count?"有改写或歧义的条目会留给你逐条核对。":done===n?"全部处理完毕，可导出副本。":"仅将已确认的批注写入新版。");
  $("undo").disabled=!log.length;
  let notices=[];
  if(!b.pages.some(p=>p.text))notices.push("新版没有可读取的文字。扫描件请先在本地完成文字识别，再重新选择文件。");
  if(b.failed.length)notices.push("新版有 "+b.failed.length+" 页未能提取文字。");
  if(project.a.failed.length)notices.push("旧版有 "+project.a.failed.length+" 页未能提取文字。");
  hide("alerts",!notices.length);setText("alerts",notices.join(" "));
  setText("counter",(active+1)+" / "+n);
  const pos=items.findIndex(r=>r.index===active);
  $("prev").disabled=pos<=0;$("next").disabled=pos<0||pos>=items.length-1;
  put("currentType",badge(rowAt())+'<span>'+esc(kindTitle(rowAt()))+'</span>');
}
function card(side,row,html){
  const old=side==="old";
  const span=old?row.from:chosen(row);
  const p=old?row.page:span?.page;
  const has=Number.isInteger(p);
  return '<section class="paper '+side+'"><div class="paperTop"><div><b>'+(old?"旧版":"新版")+
    '</b>'+(has?' · 第 '+(p+1)+' 页':'')+'</div>'+(has?'<button class="quiet" id="zoom'+side+'">'+icon("area")+'看原页</button>':'')+'</div>'+
    (has?'<button class="crop" id="crop'+side+'" aria-label="展开'+(old?"旧版":"新版")+'原页"><canvas id="canvas'+side+'"></canvas></button>':
    '<div class="noTarget">'+icon("lens")+'<p>'+(row.status==="unsupported"?"这种标记暂时无法迁移":"没有选定新版位置")+'</p>'+(row.status==="unsupported"?"":'<button class="soft" id="findEmpty">手动找位置</button>')+'</div>')+
    '<div class="excerpt">'+(html||'<span class="quietText">'+(old?"未能提取选区文字":"暂缺对应文字")+'</span>')+'</div></section>';
}
function noteMarkup(row){
  const notes=row.replies.map(r=>'<div class="reply"><b>'+esc(r.author||"回复")+'</b> '+esc(r.body)+'</div>').join("");
  return '<section class="note"><div class="noteName">'+icon("note")+'<b>'+esc(row.author||"笔记")+'</b>'+
   (row.replies.length?'<span> · '+row.replies.length+' 条回复</span>':"")+
   (row.status==="unsupported"?'':'<button class="quiet" id="editNote">'+icon("edit")+(row.body?"编辑笔记":"加笔记")+'</button>')+
   '</div>'+(row.body?'<p>'+esc(row.body)+'</p>':'')+notes+'</section>';
}
function switchMarkup(row){
  if(row.status==="unsupported")return "";
  let html="";
  if(row.choices.length>1){
    html+='<div class="alternates"><span>新版候选</span>'+
    row.choices.map((c,i)=>'<button class="pickAlt" data-alt="'+i+'" title="'+esc(short(clipText(project.b,c.to),80))+'" aria-pressed="'+(i===row.chosen)+'">'+
      (i+1)+' · 第 '+(c.to.page+1)+' 页'+(c.evidence==="manual"?" 手选":c.exact?" 同文":" 改写")+'</button>').join("")+'</div>';
  }
  return '<div class="refine">'+html+(chosen(row)?'<button class="quiet" id="findAnother">'+icon("lens")+'另找位置</button>':"")+'</div>';
}
async function preview(side,row,token){
  const canvas=$("canvas"+side);
  const old=side==="old";
  const book=old?project.a:project.b,s=chosen(row);
  if(!canvas)return;
  try{
    const q=old?row.quad:await destination(book,s);
    if(token!==paintToken)return;
    await renderPage(book,old?row.page:s.page,q,canvas,false,!(old&&row.issue==="shape"));
  }catch(e){
    if(token===paintToken&&canvas.isConnected)canvas.parentNode.textContent="预览失败，点击查看原页";
  }
}
function paint(){
  if(!project)return;
  const row=rowAt();
  const token=++paintToken;
  const s=chosen(row);
  const reason=row.manual?"manual":row.reason;
  const connected=s&&row.status!=="unsupported";
  refreshSide();
  const [was,now]=highlightDiff(clipText(project.a,row.from),clipText(project.b,s));
  const explanation=issues[reason]||"请检查原文和新版的对应位置。";
  put("focus",'<div class="explain '+(row.status==="same"&&!row.manual?"calm":"")+'">'+
    esc(explanation)+'</div><div class="papers">'+card("old",row,was)+card("new",row,now)+'</div>'+
    switchMarkup(row)+noteMarkup(row));
  $("focus").scrollTop=0;
  if(matchMedia("(max-width: 760px)").matches)window.scrollTo(0,0);
  for(const side of ["old","new"]){
    if(!$("canvas"+side))continue;
    listen("crop"+side,()=>fullPage(side));
    listen("zoom"+side,()=>fullPage(side));
    void preview(side,row,token);
  }
  for(const id of ["findEmpty","findAnother"])if($(id))listen(id,findTarget);
  if($("editNote"))listen("editNote",editNote);
  document.querySelectorAll("[data-alt]").forEach(btn=>btn.onclick=()=>selectAlternate(+btn.dataset.alt));
  const instr=row.action==="keep"?"这条批注会写入副本。":row.action==="skip"?"这条不会写入副本。":
    connected?"确认后才会写入新版副本。":"未选位置的条目不会写入副本。";
  put("decision",'<span>'+instr+'</span>'+
    (row.action?'<button class="soft" id="reopen">重新核对</button>':'')+
    (row.action!=="skip"?'<button id="skip" class="soft">'+icon("skip")+'跳过</button>':'')+
    (row.action!=="keep"&&connected?'<button id="keep" class="primary">'+icon("check")+(row.reason==="duplicate"&&!row.manual?"仍要添加":"确认这条")+'</button>':"")+
    (row.action&&!project.rows.some(r=>!r.action)?'<button class="primary" id="finish">查看导出选项 '+icon("go")+'</button>':""));
  if($("reopen"))listen("reopen",()=>applyRows([row],r=>r.action="",false));
  if($("skip"))listen("skip",()=>applyRows([row],r=>r.action="skip"));
  if($("keep"))listen("keep",()=>approve(row));
  if($("finish"))listen("finish",exportOptions);
}

function snapshot(r){return {index:r.index,chosen:r.chosen,manual:!!r.manual,choices:r.choices,action:r.action,body:r.body}}
function applyRows(rows,fn,next=true){
  const prev={index:active,states:rows.map(snapshot)};
  log.push(prev);if(log.length>60)log.shift();
  for(const r of rows)fn(r);
  dirty=true;
  if(next||!matchesMode(rowAt())){
    let remaining=project.rows.filter(r=>!r.action&&matchesMode(r));
    if(!remaining.length){mode="all";remaining=project.rows.filter(r=>!r.action)}
    if(remaining.length)active=(remaining.find(r=>r.index>active)||remaining[0]).index;
    else{mode="all";toast("核对完毕。你可以导出副本，也可以返回查看每一条。")}
  }
  paint();
}
function approve(row){
  if(!chosen(row)||row.status==="unsupported")return;
  const take=()=>{closeModal();applyRows([row],r=>r.action="keep")};
  const already=project.rows.some(r=>r!==row&&r.action==="keep"&&spanKey(chosen(r))===spanKey(chosen(row))&&r.type===row.type&&r.body===row.body);
  if(already||row.reason==="duplicate"&&!row.manual){
    modal("在同一处重复添加？","<p>这个位置已经有相同批注，再添加一次会出现两份。</p>",[["返回",closeModal],["保留两份",take,"primary"]]);return
  }
  take();
}
function selectAlternate(i){
  const r=rowAt();
  if(!r.choices[i]||r.chosen===i)return;
  applyRows([r],row=>{row.chosen=i;row.action="";row.manual=true},false);
}
function editNote(){
  const r=rowAt();
  modal("编辑副本里的笔记",'<label for="noteBody">只影响这条批注的文字，原件与已有回复保留。</label><textarea id="noteBody" maxlength="30000"></textarea>',
    [["取消",closeModal],["保存笔记",()=>{const t=$("noteBody").value;closeModal();if(t!==r.body)applyRows([r],row=>row.body=t,false)},"primary"]]);
  $("noteBody").value=r.body;$("noteBody").focus();
}
function setupReview(){
  listen("openSide",openSide);listen("closeSide",closeSide);listen("shade",closeSide);
  $("list").onclick=e=>{
    const entry=e.target.closest("[data-row]");if(entry)navigate(Number(entry.dataset.row));
  };
  $("filters").onclick=e=>{
    const f=e.target.closest("[data-filter]");if(!f)return;
    mode=f.dataset.filter;
    if(!matchesMode(rowAt())){
      const first=project.rows.find(matchesMode);
      if(first)active=first.index;
    }
    paint();
  };
  for(const [id,step] of [["prev",-1],["next",1]]){
    listen(id,()=>{
      const items=project.rows.filter(matchesMode);
      const dest=items[items.findIndex(r=>r.index===active)+step];if(dest)navigate(dest.index);
    })
  }
  listen("batch",()=>{
    const arr=readyRows();
    if(!arr.length)return;
    modal("批量确认 "+arr.length+" 条？",
      '<p>这些标记的原文、周边内容和位置已通过检查。相同的句子仍可能有不同含义，导出前可以在“已处理”中抽查。</p>'+
      '<p class="inlineWarn">其余 '+(project.rows.length-arr.length)+' 条维持现在的状态。批量确认后可以一次撤销。</p>',
      [["再看一下",closeModal],["确认这 "+arr.length+" 条",()=>{closeModal();closeSide();applyRows(arr,r=>r.action="keep")},"primary","applyBatch"]]);
  });
  listen("undo",()=>{
    const last=log.pop();if(!last)return;
    for(const obj of last.states)Object.assign(project.rows[obj.index],obj);
    mode="all";active=last.index;dirty=true;paint();toast("已撤销上一次操作。");
  });
  listen("exportBtn",exportOptions);
  window.addEventListener("keydown",e=>{
    if(!project||$("modal").open||e.target.matches("input,textarea,select")||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==="Escape")closeSide();
    if(e.key==="ArrowLeft")$("prev").click();
    if(e.key==="ArrowRight")$("next").click();
  });
}
async function fullPage(side) {
  const row=rowAt(),old=side==="old";
  const book=old?project.a:project.b;
  const s=chosen(row),p=old?row.page:s.page;
  modal((old?"旧版":"新版")+" · 第 "+(p+1)+" 页",'<div class="viewTools"><span id="viewLegend">彩色区域是当前核对的范围</span><button class="soft" id="enlarge">放大</button></div><div class="viewSheet"><div id="zoomArea"><canvas id="fullCanvas"></canvas></div></div>',[],"wide");
  const token=modalToken;
  let large=false;
  const draw=async()=>{
    const q=old?row.quad:await destination(book,s);
    if(token!==modalToken)return;
    $("zoomArea").style.width=large?"150%":"100%";
    put("zoomArea",'<canvas id="fullCanvas"></canvas>');
    const canvas=$("fullCanvas");
    const v=await renderPage(book,p,q,canvas,true,!(old&&row.issue==="shape"));
    if(!v||!validShape(q)||token!==modalToken)return;
    const [l,t,r]=viewportBounds(viewQuads(v,q));
    const scale=canvas.clientWidth/v.width;
    $("modalContent").scrollTop=t*scale-$("modalContent").clientHeight*.30;
    canvas.parentNode.parentNode.scrollLeft=(l+r)*.5*scale-canvas.parentNode.parentNode.clientWidth/2;
  };
  const safe=()=>draw().catch(()=>{if(token===modalToken)setText("zoomArea","这一页无法显示，请用 PDF 阅读器确认原件。")});
  listen("enlarge",()=>{large=!large;setText("enlarge",large?"还原":"放大");safe()});
  await safe();
}

async function findTarget(){
  const row=rowAt(),book=project.b;
  let page=chosen(row)?.page??Math.min(book.count-1,row.page), proposed=null,first=null,serial=0;
  const prompt='<div class="findTools"><div class="findBar"><label for="needle">搜索新版</label><input type="search" autocomplete="off" maxlength="250" id="needle" placeholder="搜几个未改动的字"><button id="runSearch" class="soft">查找</button></div>'+
    '<div id="hits" hidden></div><div class="manualTools"><label>第 <input type="number" id="manualP" min="1" max="'+book.count+'" value="'+(page+1)+'"> / '+book.count+' 页</label><button class="mini" id="manualL" aria-label="前一页">'+icon("prev")+'</button><button class="mini" id="manualR" aria-label="后一页">'+icon("next")+'</button><span id="manualHint">依次点选起点和终点，或直接搜词定位。</span></div>'+
    '<div id="positionText" role="status"></div></div><div id="targetCanvas"></div>';
  modal("在新版另找位置",prompt,[["取消",closeModal],["使用选中位置",()=>{
    if(!proposed)return;
    const s=proposed;
    closeModal();
    applyRows([row],r=>{
      r.choices=[{to:s,exact:false,evidence:"manual"},...r.choices.filter(c=>c.evidence!=="manual"&&spanKey(c.to)!==spanKey(s))];
      r.chosen=0;r.action="";r.manual=true;
    },false);
  },"primary","usePick"]],"wide finder");
  const token=modalToken;
  const setProposed=s=>{
    proposed=s;
    $("usePick").disabled=!s;
    setText("positionText",s?"第 "+(s.page+1)+" 页 · "+short(clipText(book,s),135):"选择新版中要标记的文字。");
  };
  async function draw(index,s=null){
    const seq=++serial;
    page=Math.min(book.count-1,Math.max(0,index));
    first=null;
    setProposed(null);
    $("manualP").value=page+1;
    $("manualL").disabled=!page;$("manualR").disabled=page===book.count-1;
    put("targetCanvas",'<canvas id="manualCanvas" role="img" aria-label="点击新版起点和终点"></canvas>');
    const canvas=$("manualCanvas");
    const valid=()=>seq===serial&&token===modalToken&&canvas.isConnected;
    setText("manualHint","依次点选起点和终点，或直接搜词定位。");
    try{
      const [view,grid]=await Promise.all([renderPage(book,page,[],canvas,true),book.grid(page)]);
      if(!valid()||!view)return;
      if(!grid.length){setText("positionText","这页没有可定位的文字，请换页。");return}
      const base=document.createElement("canvas");
      base.width=canvas.width;base.height=canvas.height;base.getContext("2d").drawImage(canvas,0,0);
      const ctx=canvas.getContext("2d");
      const show=(span,scroll=false)=>{
        ctx.drawImage(base,0,0);
        const q=quadFrom(book,span,grid);
        if(!q.length){setProposed(null);return}
        const coords=viewQuads(view,q);
        paintQuads(ctx,coords,"rgba(46,212,142,.48)");
        setProposed(span);
        if(scroll){
          const y=viewportBounds(coords)[1]*canvas.clientWidth/view.width;
          const box=$("modalContent");
          box.scrollTop=Math.max(0,y-140);
        }
      };
      if(s)show(s,true);
      canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect();
        const [x,y]=view.convertToPdfPoint((e.clientX-rect.left)*view.width/rect.width,(e.clientY-rect.top)*view.height/rect.height);
        let best=-1,min=Infinity;
        for(let k=0;k<grid.length;k+=8){
          const scale=(grid[k+6]+grid[k+7])*.5;
          const d=Math.hypot(x-(grid[k]+grid[k+2])*.5-grid[k+4]*scale,y-(grid[k+1]+grid[k+3])*.5-grid[k+5]*scale);
          if(d<min&&d<=Math.max(8,Math.hypot(grid[k+4],grid[k+5])*1.2)){best=k/8;min=d}
        }
        if(best<0){setText("manualHint","请点在具体文字上。");return}
        if(first===null){
          first=best;show({page,start:best,end:best+1});
          $("usePick").disabled=true;setText("manualHint","再点选末字。只标一个字时，请再点它一次。");
        }else{
          const map=book.pages[page];
          let start=Math.min(best,first),end=Math.max(best,first)+1;
          while(start>0&&map.offsets[start]===map.offsets[start-1])start--;
          while(end<map.text.length&&map.offsets[end]===map.offsets[end-1])end++;
          show({page,start,end});first=null;
          setText("manualHint","请核对绿色文字。再点原页可以重新选择。");
        }
      };
    }catch(e){if(valid())setText("targetCanvas",reportError(e))}
  }
  const search=()=>{
    const term=norm($("needle").value);
    if(!term){hide("hits");return}
    const matches=[];
    for(const [i,map] of book.pages.entries()){
      let pos=0;
      while(pos<map.text.length&&matches.length<80){
        const k=map.text.indexOf(term,pos);if(k<0)break;
        matches.push({page:i,start:k,end:k+term.length});
        pos=k+Math.max(1,term.length);
      }
      if(matches.length>=80)break;
    }
    hide("hits",false);
    if(!matches.length){
      setText("hits","没有完全相同的文字。可以缩短关键词，或直接在下方页面点选。");
      setProposed(null);return;
    }
    put("hits",matches.map((s,i)=>{
      const map=book.pages[s.page];
      return '<button data-hit="'+i+'"><b>第 '+(s.page+1)+' 页</b><span>'+
        esc(describe(map,s.start-14,s.start))+'<mark>'+esc(clipText(book,s))+'</mark>'+
        esc(describe(map,s.end,s.end+14))+'</span></button>';
    }).join("")+(matches.length>=80?"仅显示前 80 个结果。":""));
    $("hits").onclick=e=>{
      const target=e.target.closest("[data-hit]");if(!target)return;
      const s=matches[+target.dataset.hit];
      hide("hits");draw(s.page,s);
    };
    if(matches.length===1){hide("hits");draw(matches[0].page,matches[0])}
    else{setProposed(null);setText("positionText","多个位置包含关键词，请选择其中一项。")}
  };
  listen("runSearch",search);
  $("needle").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)search()};
  listen("manualL",()=>draw(page-1));listen("manualR",()=>draw(page+1));
  $("manualP").onchange=e=>draw(Math.trunc(Number(e.target.value)||1)-1);
  await draw(page);
}

// Save decisions explicitly. A session is bound to the exact two files and
// does not contain page images or PDFs. Edited notes may be private.
async function fingerprints(){
  if(!project.fingerprints)project.fingerprints=Promise.all([project.a,project.b].map(async book=>{
    const digest=await crypto.subtle.digest("SHA-256",book.bytes);
    return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  }));
  return project.fingerprints;
}
async function saveSession(){
  const docs=await fingerprints();
  const data={format:"pageferry/1",docs,rows:project.rows.map(r=>({
    id:r.id,action:r.action,to:chosen(r)||null,manual:!!r.manual,body:r.body===r.originalBody?null:r.body
  }))};
  saveBlob(JSON.stringify(data),"application/json",fileBase()+".pageferry.json");
  dirty=false;closeModal();toast("核对进度已导出。下次选择同一对 PDF 后可以恢复。");
}
async function restoreSession(file){
  if(!file)return;
  try {
    if(file.size>12*1024*1024)throw Error("进度文件太大。");
    const record=JSON.parse(await file.text());
    const docs=await fingerprints();
    if(record.format!=="pageferry/1"||!Array.isArray(record.rows)||!Array.isArray(record.docs)||
      docs.some((d,i)=>record.docs[i]!==d)||record.rows.length!==project.rows.length)
      throw Error("这份进度和当前两个 PDF 不匹配。请按原顺序选择完全相同的文件。");
    const changes=record.rows.map((data,k)=>{
      const r=project.rows[k];
      if(data.id!==r.id||!["","keep","skip"].includes(data.action)||
         (data.body!==null&&(typeof data.body!=="string"||data.body.length>30000))||
         (data.to!==null&&!checkSpan(project.b,data.to))||
         (data.action==="keep"&&(!SUPPORTED.includes(r.type)||!data.to)))throw Error("核对记录不完整，没有更改当前进度。");
      const choices=r.choices.filter(c=>c.evidence!=="manual");
      let chosen=choices.findIndex(c=>spanKey(c.to)===spanKey(data.to));
      let manual=!!data.manual;
      if(data.to&&chosen<0){
        choices.unshift({to:{page:data.to.page,start:data.to.start,end:data.to.end},exact:false,evidence:"manual"});chosen=0;manual=true;
      }
      return {choices,chosen:Math.max(0,chosen),body:data.body??r.originalBody,action:data.action,manual};
    });
    modal("恢复已保存的进度？","<p>两个文件和批注编号都已核对。记录包含 "+changes.filter(x=>x.action==="keep").length+" 条已确认批注，会替换当前的选择和笔记。请只使用自己保存的进度文件。</p>",
      [["取消",closeModal],["恢复进度",()=>{
        closeModal();mode="all";active=0;
        applyRows(project.rows,r=>Object.assign(r,changes[r.index]),false);
        const first=project.rows.findIndex(r=>!r.action);if(first>=0)navigate(first);
        dirty=false;toast("已经恢复核对进度。")
      },"primary","restoreOK"]]);
  }catch(e){setText("saveHint","无法恢复。"+reportError(e))}
}
function exportReport(){
  const {a,b,rows}=project;
  const groups=rows.map((r,k)=>{
    const s=chosen(r);
    const notes=[r,...r.replies].map(n=>'<p><strong>'+esc(n.author||"未署名")+'</strong> '+esc(n.body||"（无文字笔记）")+'</p>').join("");
    return '<article><h2>'+(k+1)+' · '+esc(kindTitle(r))+'　'+esc(statusOf(r))+'</h2><p>'+esc(issues[r.manual?"manual":r.reason])+'</p>'+
     '<blockquote>旧版第 '+(r.page+1)+' 页　'+esc(clipText(a,r.from)||"没有可提取的文字")+'</blockquote>'+
     (s?'<blockquote>新版第 '+(s.page+1)+' 页'+(r.action==="keep"?"":"（仅候选）")+'　'+esc(clipText(b,s))+'</blockquote>':"")+notes+
     (r.body!==r.originalBody?'<p>原笔记　'+esc(r.originalBody)+'</p>':"")+'</article>';
  });
  const report='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><title>页渡 · 核对清单</title>'+
  '<style>body{color:#173932;margin:3em auto;max-width:840px;padding:0 25px;font:16px/1.65 system-ui;overflow-wrap:anywhere}article{border-top:1px solid #abc;margin-top:1.6em;break-inside:avoid}h2{font-size:18px}blockquote,p{white-space:pre-wrap}blockquote{margin:8px 0;padding-left:1em;border-left:4px solid #f6c750}blockquote+blockquote{border-color:#47bd9a}</style>'+
  '<h1>页渡 · 批注核对清单</h1><p>'+esc(a.file.name)+'　→　'+esc(b.file.name)+'</p><p>共 '+rows.length+' 条，确认 '+rows.filter(r=>r.action==="keep").length+' 条。仅记录文字、页码与核对结果，图形请查看原文件。</p>'+groups.join("")+'</html>';
  saveBlob(report,"text/html;charset=utf-8",fileBase()+"-核对清单.html");
}
function exportOptions(){
  const {rows,b}=project;
  const kept=rows.filter(r=>r.action==="keep");
  const skipped=rows.filter(r=>r.action==="skip").length;
  const open=rows.length-kept.length-skipped;
  const n=kept.length;
  const notes=kept.reduce((a,r)=>a+r.replies.length,0);
  const summary='<div class="summary"><b>'+n+' 条批注</b> 写入副本'+(notes?"，附带 "+notes+" 条回复":"")+
      '<p>'+skipped+' 条已跳过，'+open+' 条尚未确认。它们不会进入 PDF。</p></div>'+
      '<p>副本保留新版原有批注。笔记和署名也会跟随写入，分享前请核对内容。</p>'+
      '<p class="saveName">'+icon("down")+'<span>'+esc(fileBase())+'-含批注.pdf</span></p>'+
      '<div class="utilities"><button id="report" class="textLink">另存核对清单</button><button id="save" class="textLink">保存进度</button><button id="resume" class="textLink">恢复进度</button><input type="file" accept=".json" hidden id="sessionFile"></div>'+
      '<p id="saveHint" role="status" class="small">清单含所有文字笔记。进度文件含你编辑的笔记，不含 PDF，请妥善保管。</p>';
  modal("导出副本",summary,[["继续核对",closeModal],["保存 PDF 副本",exportPDF,"primary","savePDF"]]);
  listen("report",exportReport);listen("save",saveSession);listen("resume",()=>$("sessionFile").click());
  $("sessionFile").onchange=e=>{restoreSession(e.target.files[0]);e.target.value=""};
  $("savePDF").disabled=!n;
  if(!n)setText("saveHint","还没有确认任何批注。回到清单确认后即可保存 PDF。");
}
async function exportPDF(){
  if(exporting)return;
  exporting=true;
  modal("正在生成副本",'<p id="saveProcess" role="status">准备写入已确认的批注…</p>');
  $("modalX").disabled=true;
  try{
    const bytes=await writeCopy(project,(i,n)=>setText("saveProcess",i===n?"重新打开副本，检查文字和标记位置…":"已写入 "+i+" / "+n+" 条批注"));
    const filename=fileBase()+"-含批注.pdf";
    const download=()=>saveBlob(bytes,"application/pdf",filename);
    const count=project.rows.filter(r=>r.action==="keep").length;
    const unsettled=project.rows.length-count;
    download();
    dirty=unsettled>0;
    modal("副本已生成",'<p>已写入并回读核对 '+count+' 条批注。请在浏览器下载列表中打开 <b>'+esc(filename)+'</b>。</p>'+
      (unsettled?'<p class="inlineWarn">另有 '+unsettled+' 条未写入，建议保存进度或导出核对清单。</p>':"")+
      '<div class="utilities"><button class="textLink" id="again">重新下载</button><button class="textLink" id="afterReport">另存核对清单</button></div>',
      [["保存进度",saveSession],["返回清单",closeModal,"primary"]]);
    listen("again",download);listen("afterReport",exportReport);
  }catch(e){
    modal("没能生成副本",'<p class="trouble">'+esc(reportError(e))+'</p><p>原文件和核对进度都保留着，你可以先保存核对清单。</p>',
    [["另存核对清单",exportReport],["返回清单",closeModal,"primary"]]);
  }finally{exporting=false;$("modalX").disabled=false}
}

