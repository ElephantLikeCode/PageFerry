// Compare by Unicode scalar in the MoonBit core. The source PDF still owns
// all geometry, and every text fragment is escaped at the DOM boundary.
function highlightDiff(a,b) {
  if(a===b||!a||!b||normalizeSpaces(a)===normalizeSpaces(b))return [esc(a),esc(b),[]];
  const {parts,cues}=JSON.parse(project.a.core.comparison(a,b));
  const paint=side=>parts.map(d=>d.same?esc(d[side]):d[side]?"<mark>"+esc(d[side])+"</mark>":"").join("");
  return [paint("before"),paint("after"),cues];
}
// Compare the two flanks separately. The underlined phrase is the only
// material that will be annotated; a larger frame is just visual evidence.
function annotatedDiff(r){
  const old=clipText(project.a,r.from),to=chosen(r);
  const next=clipText(project.b,to),choice=r.choices[r.chosen];
  if(r.manual||!r.frame||!choice?.frame||!to)return highlightDiff(old,next);
  function sides(p,s,window) {
    const start=p.offsets[s.start],end=p.offsets[s.end];
    const l=p.raw.slice(p.offsets[window.start],start);
    const gap=p.raw.slice(start,end).match(/\s*$/u)[0];
    const right=gap+p.raw.slice(end,p.offsets[window.end]);
    return [l.trimStart().replace(/\s+/gu," "),right.trimEnd().replace(/\s+/gu," ")];
  }
  const [x,y]=sides(project.a.pages[r.from.page],r.from,r.frame);
  const [u,v]=sides(project.b.pages[to.page],to,choice.frame);
  function show(a,b){
    if(a&&b)return highlightDiff(a,b);
    const painted=t=>t?"<mark>"+esc(t)+"</mark>":"";
    return [painted(a),painted(b),[]];
  }
  const head=show(x,u),tail=show(y,v),main=highlightDiff(old,next);
  const line=i=>head[i]+"<u>"+main[i]+"</u>"+tail[i];
  return [line(0),line(1),[...new Set([...head[2],...tail[2],...main[2]])]];
}
function headingText(book,span,token){
  if(!span||!token)return "";
  const page=book.pages[span.page];
  const begin=page.text.lastIndexOf(token,Math.max(0,span.start-token.length));
  return begin<0?"":simplify(describe(page,begin,begin+token.length));
}
function supportText(r,print=false){
  if(r.manual||r.boundaries?.length!==2)return "";
  const [a,b]=r.boundaries;
  const page=a.page+1;
  const quote=s=>esc(simplify(clipText(project.b,s)));
  const body='<div class="witness"><span>前文</span> <bdi>'+quote(a)+'</bdi><span>后文</span> <bdi>'+quote(b)+'</bdi></div>';
  const title="两版都只出现了一次的前后文 · 新版第 "+page+" 页";
  return print?'<div class="support"><small>'+title+'</small>'+body+'</div>':
    '<details class="support"><summary>查看两处定位依据</summary><p>'+title+'</p>'+body+'</details>';
}
function comparisonNote(r,signals){
  const o=headingText(project.a,r.from,r.label),candidate=r.choices[r.chosen];
  const n=headingText(project.b,candidate?.to,candidate?.label);
  const headings=o&&n&&o!==n&&(r.reason==="scope"||r.reason==="reused"||r.reason==="interval"||r.reason==="outside"||r.risks.includes("scope"));
  const risks=signals.map(k=>({condition:"限制或许可",time:"时限或日期",amount:"数字或金额",unit:"单位或时间"})[k]).filter(Boolean);
  if(!headings&&!risks.length)return "";
  const note=risks.length?'<span class="cue">请复核'+esc(risks.join("、"))+'</span>':"";
  return '<div class="insight">'+(headings?'<span>附近小标题　<b>'+esc(short(o,56))+'</b>　→　<b>'+esc(short(n,56))+'</b></span>':"")+note+'</div>';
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
  standalone:"独立便签没有划线范围。请点“手动找位置”，在新版页边放置便签。",
  split:"新版有一处原文分到了相邻两页。请核对两页再确认。选择跨页位置会分两处标记，笔记和回复保留在前一页。",
  interval:"另一页仍有原句，但旧段落前后的两行文字都指向这里。请核对改写内容和适用对象。",
  outside:"前后的两行文字还在，原句却只出现在别处。它可能已被删掉或移用，建议先看原页。",
  surrounding:"划线附近的文字有变化。下方用下划线标出要迁移的范围，用底色标出文字差异。请核对原意。",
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
  pinned:"绿色方框标出了新版的便签位置。请确认它不会遮住正文。",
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
const readyRows=()=>project.rows.filter(r=>r.batch&&!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact);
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
  const range=(r.page+1)+" 页"+(dest?" → "+rangePages(dest)+" 页":"");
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
     '<button data-filter="'+m+'" aria-pressed="'+(mode===m)+'"'+((m==="open"&&done===n||m==="risk"&&!risk||m==="done"&&!done)?" disabled":"")+'>'+t+'</button>').join(""));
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
  if(!b.pages.some(p=>p.text))notices.push("新版没有可读取的文字，仍可手动放置独立便签。若要迁移划线，需先为扫描件添加文字层。");
  if(b.failed.length)notices.push("新版有 "+b.failed.length+" 页未能提取文字。");
  if(project.a.failed.length)notices.push("旧版有 "+project.a.failed.length+" 页未能提取文字。");
  hide("alerts",!notices.length);setText("alerts",notices.join(" "));
  setText("counter",(active+1)+" / "+n);
  const pos=items.findIndex(r=>r.index===active);
  $("prev").disabled=pos<=0;$("next").disabled=pos<0||pos>=items.length-1;
  put("currentType",badge(rowAt())+'<span>'+esc(kindTitle(rowAt()))+'</span>');
}
function displayedDestination(row){
  const s=chosen(row);
  return row.secondPage&&s?.tail?s.tail:s;
}
function card(side,row,html){
  const old=side==="old";
  const span=old?row.from:displayedDestination(row);
  const p=old?row.page:span?.page;
  const has=Number.isInteger(p);
  return '<section class="paper '+side+'"><div class="paperTop"><div><b>'+(old?"旧版":"新版")+
    '</b>'+(has?' · 第 '+(p+1)+' 页':'')+'</div>'+(has?'<button class="quiet" id="zoom'+side+'">'+icon("area")+'看原页</button>':'')+'</div>'+
    (has?'<button class="crop" id="crop'+side+'" aria-label="展开'+(old?"旧版":"新版")+'原页"><canvas id="canvas'+side+'"></canvas></button>':
    '<div class="noTarget">'+icon("lens")+'<p>'+(row.status==="unsupported"?"这种标记暂时无法迁移":row.type==="Text"?"请给便签选择一个位置":"没有选定新版位置")+'</p>'+(row.status==="unsupported"?"":'<button class="soft" id="findEmpty">手动找位置</button>')+'</div>')+
    '<div class="excerpt">'+(html||'<span class="quietText">'+(row.type==="Text"?(old?"独立便签 · 内容见下方笔记":has?"已选择便签位置":"请手动放置便签"):old?"未能提取选区文字":"暂缺对应文字")+'</span>')+'</div></section>';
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
      (i+1)+' · 第 '+rangePages(c.to)+' 页'+(c.evidence==="manual"?" 手选":c.exact?" 同文":" 改写")+'</button>').join("")+'</div>';
  }
  const s=chosen(row);
  if(s?.tail)html='<div class="alternates pageTabs"><span>查看两页</span>'+[s,s.tail].map((part,i)=>'<button class="pickAlt" data-half="'+i+'" aria-pressed="'+(!!row.secondPage===!!i)+'">第 '+(part.page+1)+' 页</button>').join("")+'</div>'+html;
  return '<div class="refine">'+html+(chosen(row)?'<button class="quiet" id="findAnother">'+icon("lens")+'另找位置</button>':"")+'</div>';
}
async function preview(side,row,token){
  const canvas=$("canvas"+side);
  const old=side==="old";
  const book=old?project.a:project.b,s=displayedDestination(row);
  if(!canvas)return;
  try{
    const q=old?row.quad:await destination(book,s);
    if(token!==paintToken)return;
    await renderPage(book,old?row.page:s.page,q,canvas,false,!(old&&(row.issue==="shape"||row.type==="Text")));
  }catch(e){
    if(token===paintToken&&canvas.isConnected)canvas.parentNode.textContent="预览失败，点击查看原页";
  }
}
function paint(){
  if(!project)return;
  const row=rowAt();
  const token=++paintToken;
  const s=chosen(row);
  const reason=s?.tail?"split":row.manual?(row.type==="Text"?"pinned":"manual"):row.reason;
  const connected=s&&row.status!=="unsupported";
  refreshSide();
  const [was,now,signals]=annotatedDiff(row);
  const explanation=issues[reason]||"请检查原文和新版的对应位置。";
  put("focus",'<div class="explain '+(row.status==="same"&&!row.manual?"calm":"")+'">'+
    esc(explanation)+comparisonNote(row,signals)+supportText(row)+'</div><div class="papers">'+card("old",row,was)+card("new",row,now)+'</div>'+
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
  document.querySelectorAll("[data-half]").forEach(btn=>btn.onclick=()=>{row.secondPage=!!Number(btn.dataset.half);paint()});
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
  applyRows([r],row=>{row.chosen=i;row.secondPage=false;row.action="";row.manual=i!==0||row.choices[i].evidence==="manual"},false);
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
  const s=displayedDestination(row),p=old?row.page:s.page;
  modal((old?"旧版":"新版")+" · 第 "+(p+1)+" 页",'<div class="viewTools"><span id="viewLegend">彩色区域是当前核对的范围</span><button class="soft" id="enlarge">放大</button></div><div class="viewSheet"><div id="zoomArea"><canvas id="fullCanvas"></canvas></div></div>',[],"wide");
  const token=modalToken;
  let large=false;
  const draw=async()=>{
    const q=old?row.quad:await destination(book,s);
    if(token!==modalToken)return;
    $("zoomArea").style.width=large?"150%":"100%";
    put("zoomArea",'<canvas id="fullCanvas"></canvas>');
    const canvas=$("fullCanvas");
    const v=await renderPage(book,p,q,canvas,true,!(old&&(row.issue==="shape"||row.type==="Text")));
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

