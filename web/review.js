// Compare words, numbers and individual CJK characters in MoonBit. The source PDF still owns
// all geometry, and every text fragment is escaped at the DOM boundary.
function highlightDiff(a,b) {
  if(a===b||!a||!b||normalizeSpaces(a)===normalizeSpaces(b))return [esc(a),esc(b),[]];
  const {parts,cues}=JSON.parse(project.a.core.comparison(a,b));
  const paint=side=>parts.map(d=>d.same?esc(d[side]):d[side]?"<mark>"+esc(d[side])+"</mark>":"").join("");
  const changes=parts.filter(p=>!p.same);
  let lead=null;
  if(changes.length===1){
    const d=changes[0],i=parts.indexOf(d);
    const unit=parts[i+1]?.same?parts[i+1].after.match(/^(?:工作日|小时|分钟|个月|年|月|天|日|周|岁|元|次|份|件|%)/u)?.[0]||"":"";
    if(d.before?.trim()&&d.after?.trim()&&Math.max(d.before.length,d.after.length)<=10){
      const suffix=/^[0-9一二三四五六七八九十百千万两点.]+$/u.test(d.before+d.after)?unit:"";
      lead={before:d.before+suffix,after:d.after+suffix};
    }
  }
  return [paint("before"),paint("after"),cues,lead];
}
// Compare the two flanks separately. The underlined phrase is the only
// material that will be annotated; a larger frame is just visual evidence.
function annotatedDiff(r){
  const old=clipText(project.a,r.from),to=chosen(r);
  const next=clipText(project.b,to),choice=r.choices[r.chosen];
  if(r.manual||!r.frame||!choice?.frame||!to)return highlightDiff(old,next);
  // Do not fuse an identical preceding numbered heading into the
  // changed sentence. Keep any difference in that heading visible.
  const prior=(p,s)=>p.raw.slice(Math.max(0,p.offsets[s.start]-320),p.offsets[s.start]).split("\n").at(-2);
  const title=choice.evidence==="field"&&prior(project.a.pages[r.from.page],r.from);
  const omit=title&&/^\s*\d{1,3}[.)、]\s*.{1,36}$/u.test(title)&&title===prior(project.b.pages[to.page],to);
  function sides(p,s,window) {
    const start=p.offsets[s.start],end=p.offsets[s.end];
    let l=p.raw.slice(p.offsets[window.start],start);
    if(omit)l=l.slice(l.lastIndexOf("\n")+1);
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
  return [line(0),line(1),[...new Set([...head[2],...tail[2],...main[2]])],main[3]||head[3]||tail[3]];
}
function headingText(book,span,token){
  if(!span||!token)return "";
  const page=book.pages[span.page];
  const begin=page.text.lastIndexOf(token,Math.max(0,span.start-token.length));
  return begin<0?"":simplify(describe(page,begin,begin+token.length));
}
function supportText(r){
  if(r.boundaries?.length!==2)return "";
  const [a,b]=r.boundaries;
  const page=a.page+1;
  const quote=s=>esc(simplify(clipText(project.b,s)));
  const body='<div class="witness"><span>前文</span> <bdi>'+quote(a)+'</bdi><span>后文</span> <bdi>'+quote(b)+'</bdi></div>';
  const selection=chosen(r);
  const fits=selection&&selection.page===a.page&&selection.start>=a.end&&selection.end<=b.start;
  const title=!selection?"前后文仍在新版第 "+page+" 页":fits?"两版中各出现一次 · 新版第 "+page+" 页":"第 "+page+" 页的前后文未指向所选位置";
  return '<section class="support"><h3>定位依据</h3><small>'+title+'</small>'+body+'</section>';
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
  if(!canvas.isConnected)return;
  const original=pg.getViewport({scale:1});
  const geo=validShape(q)?viewQuads(original,q):[0,0,original.width,original.height];
  const [l,t,r,b]=viewportBounds(geo);
  const cssWidth=Math.max(230,Math.round(canvas.parentElement.clientWidth||380));
  const px=Math.min(2.6,Math.max(1.85,window.devicePixelRatio||1));
  const targetW=Math.min(2680,cssWidth*px);
  // Fit the full horizontal and vertical selection, including multi-line
  // highlights. Use the entire sheet for unusually tall passages.
  const ratio=cssWidth<400 ? .45 : .43;
  const width=full?original.width:Math.min(original.width,Math.max(278,cssWidth/1.16,r-l+42,(b-t+26)/ratio));
  const zoom=Math.min(targetW/width,full?3700/original.height:6);
  const view=pg.getViewport({scale:zoom});
  const w=Math.min(view.width,Math.round(width*zoom));
  const h=full?view.height:Math.min(view.height,Math.max(w*ratio,(b-t+24)*zoom));
  const startX=full?0:Math.max(0,Math.min(view.width-w,(l+r)*.5*zoom-w*.5));
  const startY=full?0:Math.max(0,Math.min(view.height-h,(b+t)*.5*zoom-h*.51));
  canvas.width=Math.max(1,Math.floor(w));canvas.height=Math.max(1,Math.floor(h));
  const ctx=canvas.getContext("2d",{alpha:false});
  const {pdf}=await engine();
  if(!canvas.isConnected)return;
  const task=pg.render({canvasContext:ctx,canvas,viewport:view,transform:[1,0,0,1,-startX,-startY],
    annotationMode:highlight?pdf.AnnotationMode.DISABLE:pdf.AnnotationMode.ENABLE,
    background:"rgb(255,255,255)"});
  await task.promise;
  if(highlight&&validShape(q))paintQuads(ctx,viewQuads(view,q),book.role==="old"?"rgba(255,196,77,.70)":"rgba(100,163,255,.50)",startX,startY);
  canvas.dataset.ready="yes";
  return view;
}

const stateNames={same:"原文一致",changed:"有改写",review:"需核对",missing:"未定位",unsupported:"仅记录"};
const issues={
  standalone:"独立便签没有划线范围。请点“手动找位置”，在新版页边放置便签。",
  split:"新版有一处原文分到了相邻两页。请核对两页再确认。选择跨页位置会分两处标记，笔记和回复保留在前一页。",
  addition:"新版在标记旁补了一段文字。请决定是否连同补充一起标出。",
  interval:"别处也有原句。这一处的前后文都吻合，请核对改写。",
  outside:"原处可能已删除。别处有相同句子，请核对适用对象，或跳过这条。",
  surrounding:"划线附近的文字有变化。下划线是标记范围，底色是文字差异。请核对原意。",
  aligned:"原文和前后文一致。",
  slot:"前后文吻合，但中间的文字已变。请看改动后再确认。",
  reused:"原句也出现在另一个位置。请核对标题和适用对象，避免把笔记贴给另一段。",
  similar:"没有找到完全一样的句子。下方是相似段落，请核对改动。",
  removed:"这段的前后文在新版直接相连，原句可能已删。",
  claimed:"新版这句话更像是旧版的另一处原文，可能与当前批注无关。",
  scope:"相同的文字出现在不同小标题下。请打开原页，确认属于同一部分。",
  tie:"有多处几乎相同的内容。请选择正确位置。",
  sheet:"整页文字与分行一致，标记仍在原位置。",
  reflow:"整页文字相同，换行后仍能唯一定位到这处原文。",
  folio:"不计独立的页末编号，两版正文完整对应，标记离编号较远。",
  passage:"前后两段原文和所在位置都能相互印证。",
  window:"页标题唯一，原文及两边的连续文字也只对应这一处。",
  heading:"两版目录都指向这处标题，下文开头相同。批注不包含编号。",
  index_entry:"相邻目录项一致，正文中也各有唯一的对应标题。",
  unverified:"简化后的文字能对上，原始排版或字符仍需核对。",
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
  pinned:"新版方框标出了便签位置。请确认它不会遮住正文。",
  manual:"你已手动选择新版位置，请确认选中的文字范围。",
  typography:"原句的大小写、空格或字符形式发生变化，请核对是否影响含义。",
  bounds:"标记范围不完整，请手动定位。"
};
const markTitle=r=>clipText(project.a,r.from)||r.body||localizedKind[r.type]||r.type||"未命名批注";
const kindTitle=r=>localizedKind[r.type]||r.type||"其他";
const simplify=t=>String(t).replace(/\s+/g," ").trim();
const short=(t,n=90)=>t?.length>n?t.slice(0,n)+"…":t;
const statusOf=r=>r.byRule?"自动迁移":r.action==="keep"?"已确认":r.action==="skip"?"已跳过":r.manual?"手动定位":stateNames[r.status];
const badge=r=>'<span class="badge '+(r.action||(r.manual?"manual":r.status))+'">'+esc(statusOf(r))+'</span>';
const readyRows=()=>project.rows.filter(r=>r.batch&&!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact);
let listQuery="",wholePage=false,textOnly=true;
const compactSidebar=()=>matchMedia("(max-width: 830px)").matches;
const searchWords=s=>simplify(s).normalize("NFKC").trim().toLowerCase();
const matchQuery=r=>!listQuery||[markTitle(r),r.author,r.body,...r.replies.flatMap(c=>[c.body,c.author])].some(s=>searchWords(s||"").includes(listQuery));
const needsReview=r=>!r.action&&(r.status!=="same"||r.manual);
function matchesMode(r){
  return (mode==="all"||mode==="open"&&!r.action||mode==="risk"&&needsReview(r)||mode==="done"&&!!r.action||mode==="automatic"&&r.byRule)&&matchQuery(r);
}
function resetSearch(){
  listQuery="";
  $("listSearch").value="";
}
function setView(view){
  wholePage=view==="spread";textOnly=view==="text";
  for(const key of ["passage","spread","text"])$(key+"View").setAttribute("aria-pressed",String(key===view));
  $("focus").classList.toggle("whole",wholePage);
  $("focus").classList.toggle("textOnly",textOnly);
}
function resetReviewView(){resetSearch();setView("text")}
function openSide(){
  if(!compactSidebar())return;
  $("sidebar").classList.add("open");hide("shade",false);
  $("workspace").inert=true;
  document.querySelector(".mast").inert=true;
  $("sidebar").inert=false;
  $("closeSide").focus({preventScroll:true});
}
function closeSide(){
  const open=$("sidebar").classList.contains("open");
  $("sidebar").classList.remove("open");hide("shade");
  $("workspace").inert=false;document.querySelector(".mast").inert=false;
  $("sidebar").inert=compactSidebar();
  if(open&&compactSidebar())$("openSide").focus({preventScroll:true});
}
function navigate(index){
  if(!project||index<0||index>=project.rows.length)return;
  active=index;paint();closeSide();
}
function visibleBatch(){
  return readyRows().filter(matchesMode);
}
function refreshSide(){
  const {rows,b}=project;
  const n=rows.length;
  const done=rows.filter(r=>!!r.action).length;
  const kept=rows.filter(r=>r.action==="keep").length;
  const risk=rows.filter(r=>needsReview(r)&&matchQuery(r)).length;
  setText("total",n);
  setText("stats",done===n?"已处理完":"余 "+(n-done)+" 条");
  $("progress").style.width=100*done/Math.max(n,1)+"%";
  setText("trackN",kept);
  const auto=autoSummary(rows,done);
  put("filters",[["all","全部"],["open","待办"],["risk","需核对"],["done","已处理"]].map(([m,t])=>
     '<button data-filter="'+m+'" aria-pressed="'+(mode===m)+'"'+((m==="open"&&done===n||m==="done"&&!done||m==="risk"&&!risk&&mode!=="risk")?' disabled':'')+'>'+t+'</button>').join(""));
  const items=rows.filter(matchesMode);
  const list=$("list");
  hide("searchStat",!listQuery);hide("clearSearch",!$("listSearch").value);hide("searchKey",!!$("listSearch").value);
  setText("searchStat",listQuery?"在当前分类中找到 "+items.length+" 条":"");
  if(items.length&&!items.some(r=>r.index===active))active=items[0].index;
  put("list",items.length?items.map(listEntry).join(""):'<p class="blank">没有匹配的批注。</p>');
  const curr=list.querySelector(".active");
  if(curr){
    const y=curr.offsetTop;
    if(y<list.scrollTop||y+curr.offsetHeight>list.scrollTop+list.clientHeight){
      let first=curr;
      while(first.previousElementSibling&&y-first.previousElementSibling.offsetTop<=list.clientHeight*.46)
        first=first.previousElementSibling;
      list.scrollTop=first.offsetTop;
    }
  }
  const count=visibleBatch().length;
  hide("batch",!count);
  put("batch",icon("adv")+"批量确认"+(listQuery?"筛选的":"一致的")+" "+count+" 条");
  setText("scopeHint",count?"":done===n?"可导出已确认的 "+kept+" 条":"");
  hide("scopeHint",count>0||done!==n);
  $("undo").disabled=!log.length;
  const notices=[];
  if(!b.pages.some(p=>p.text))notices.push("新版没有可读取的文字，可手动放置独立便签。迁移划线前请先为扫描件添加文字层。");
  if(b.failed.length)notices.push("新版有 "+b.failed.length+" 页未能提取文字。");
  if(project.a.failed.length)notices.push("旧版有 "+project.a.failed.length+" 页未能提取文字。");
  hide("alerts",!notices.length);setText("alerts",notices.join(" "));
  const pos=items.findIndex(r=>r.index===active);
  setText("counter",auto&&(mode==="open"||mode==="automatic")?
    (pos+1)+" / "+items.length:items.length?(active+1)+" / "+n:"0 / "+n);
  $("prev").disabled=pos<=0;$("next").disabled=pos<0||pos>=items.length-1;
  $("overview").disabled=!rows.length;
  return !!items.length;
}
function displayedDestination(row){
  const s=chosen(row);
  return row.secondPage&&s?.tail?s.tail:s;
}
const showChoices=row=>row.choices.length>1||(!row.preselect&&row.choices.length>0&&row.choices[0].evidence!=="manual");
function folioPreview(side,row,html){
  const old=side==="old";
  const span=old?row.from:displayedDestination(row);
  const p=old?row.page:span?.page;
  const has=Number.isInteger(p),title=old?"旧版":"新版";
  const empty=(!row.preselect&&row.choices.length)?"请从下方选一个位置":row.status==="unsupported"?"此类批注只保留文字记录":row.type==="Text"?"请选择便签的位置":"未找到对应的文字";
  const hint=old?(row.type==="Text"?"独立便签":"请查看原标记"):row.type==="Text"&&has?"便签已定位":"";
  const name=old?project.a.file.name:project.b.file.name;
  const label=has?'<button class="sheetLink" id="zoom'+side+'" title="'+esc(name)+'" aria-label="查看'+title+'第 '+(p+1)+' 页原稿"><b>'+title+'</b><span>第 '+(p+1)+' 页</span>'+icon("area")+'</button>':'<b>'+title+'</b>';
  if(textOnly&&row.byRule&&html&&span&&!span.tail&&span.end-span.start<=16)html=spotExcerpt(old?project.a:project.b,span,html);
  const word=html||(hint?'<span class="quietText">'+hint+'</span>':"");
  const excerpt=has?'<div class="excerpt" dir="auto">'+word+'</div>':'<div class="noTarget"><p>'+empty+'</p>'+(row.status==="unsupported"?"":'<button class="textLink" id="findEmpty">手动找位置</button>')+'</div>';
  return '<section class="paper '+side+'"><div class="paperTop">'+label+'</div>'+
    (!has||textOnly?"":'<button class="crop" id="crop'+side+'" aria-label="放大'+title+'原页"><canvas id="canvas'+side+'"></canvas></button>')+
    (textOnly||!has?excerpt:"")+'</section>';
}
function noteMarkup(row){
  const replies=row.replies.map(r=>'<div class="reply"><b>'+esc(r.author||"回复")+'</b><p dir="auto">'+esc(r.body)+'</p></div>').join("");
  const edit=row.status==="unsupported"?"":'<button class="quiet" id="editNote" aria-label="'+(row.body?"编辑笔记":"添加笔记")+'">'+icon("edit")+'<span>'+(row.body?"编辑":"加笔记")+'</span></button>';
  const sender=esc(row.author||"笔记");
  return '<section class="note"><div class="noteMain"><b class="noteName">'+icon("note")+sender+'</b>'+
    (row.body?'<p dir="auto">'+esc(row.body)+'</p>':'<span class="noNote">'+esc(kindTitle(row))+'</span>')+edit+'</div>'+replies+'</section>';
}
function switchMarkup(row){
  if(row.status==="unsupported")return "";
  const search=chosen(row)?'<button class="quiet" id="findAnother">'+icon("lens")+'另找位置</button>':"";
  if(!showChoices(row))return search;
  const pages=row.choices.map(c=>rangePages(c.to));
  const sections=sectionPair(row);
  const labels=row.choices.map((c,i)=>{
    const type=c.evidence==="field"?"前后文有变":c.evidence==="manual"?"手选":row.reason==="addition"&&i<2?(c.exact?"原范围":"含补充"):c.exact?"原句":"改写";
    return '第 '+pages[i]+' 页 · '+(sections?sections[i]:type);
  });
  let html='<section class="refine"><h3>'+(row.reason==="addition"?"标记范围":"新版位置")+'</h3><div class="alternates">';
  html+=row.choices.map((c,i)=>{
    const quote=simplify(clipText(project.b,c.to)||"手动放置便签");
    const sub=headingText(project.b,c.to,c.label);
    const identical=labels.indexOf(labels[i])!==labels.lastIndexOf(labels[i]);
    const start=Math.max(0,c.to.start-15);
    const context=identical&&!c.to.pin?simplify(describe(project.b.pages[c.to.page],start,c.to.start)):"";
    const detail=identical?'<bdi>'+esc((i+1)+'. '+short(context||sub||quote,23))+'</bdi>':"";
    return '<button class="pickAlt" data-alt="'+i+'" title="'+esc(short([sub,quote].filter(Boolean).join(" · "),200))+'" aria-pressed="'+(i===row.chosen)+'">'+
      '<i aria-hidden="true">'+(i===row.chosen?icon("check"):"")+'</i><span>'+esc(labels[i])+detail+'</span></button>';
  }).join("");
  return html+'</div>'+search+'</section>';
}
function crossPageMarkup(row){
  const s=chosen(row);
  if(!s?.tail)return "";
  return '<div class="pageTabs"><span>新版跨页</span>'+[s,s.tail].map((part,i)=>'<button data-half="'+i+'" aria-pressed="'+(!!row.secondPage===!!i)+'">第 '+(part.page+1)+' 页</button>').join("")+'</div>';
}
async function preview(side,row,token){
  const canvas=$("canvas"+side);
  const old=side==="old";
  const book=old?project.a:project.b,s=displayedDestination(row);
  if(!canvas)return;
  try{
    const q=old?row.quad:await destination(book,s);
    if(token!==paintToken)return;
    await renderPage(book,old?row.page:s.page,q,canvas,wholePage,!(old&&(row.issue==="shape"||row.type==="Text")));
  }catch(e){
    if(token===paintToken&&canvas.isConnected)canvas.parentNode.textContent="预览失败，点击查看原页";
  }
}
function paint(){
  if(!project)return;
  const token=++paintToken;
  if(!refreshSide()){
    put("focus",'<div class="nothing">'+icon("lens")+'<h2>没有匹配的批注</h2><p>换个关键词，或返回全部批注。</p><button class="soft" id="allAgain">回到全部批注</button></div>');
    put("decision","");
    listen("allAgain",()=>{mode="all";resetSearch();paint()});return;
  }
  const row=rowAt();
  const s=chosen(row);
  const reason=s?.tail?"split":row.manual?(row.type==="Text"?"pinned":"manual"):row.reason;
  const connected=s&&row.status!=="unsupported";
  const [was,now,signals]=annotatedDiff(row);
  const explanation=readingHint(row,reason,signals);
  const context=row.from&&row.type!=="Text"?'<button class="textLink" id="contextInfo">看前后文</button>':"";
  const alt=row.byRule?"":switchMarkup(row);
  const message='<div class="explain"><p>'+esc(explanation)+'</p>'+context+(!showChoices(row)?alt:"")+'</div>';
  const heading='<div class="readLabel"><h2>'+esc(readingTitle(row,reason))+'</h2>'+
    '<span>'+esc(kindTitle(row))+(row.action?' · '+esc(statusOf(row)):"")+'</span></div>';
  const spread='<div class="papers">'+folioPreview("old",row,was)+folioPreview("new",row,now)+'</div>';
  const foot='<div class="readerNotes">'+(showChoices(row)?alt:"")+noteMarkup(row)+'</div>';
  put("focus",'<div class="deskPage">'+heading+crossPageMarkup(row)+spread+message+foot+'</div>');
  if($("contextInfo"))listen("contextInfo",()=>inspectContext(row,signals));
  $("focus").scrollTop=0;
  for(const side of ["old","new"]){
    if($("zoom"+side))listen("zoom"+side,()=>fullPage(side));
    if(!$("canvas"+side))continue;
    listen("crop"+side,()=>fullPage(side));
    if(!textOnly)void preview(side,row,token);
  }
  for(const id of ["findEmpty","findAnother"])if($(id))listen(id,findTarget);
  if($("editNote"))listen("editNote",editNote);
  document.querySelectorAll("[data-half]").forEach(btn=>btn.onclick=()=>{row.secondPage=!!Number(btn.dataset.half);paint()});
  document.querySelectorAll("[data-alt]").forEach(btn=>btn.onclick=()=>selectAlternate(+btn.dataset.alt));
  const instr=row.action==="keep"?"这条批注会写入副本。":row.action==="skip"?"这条不会写入副本。":
    connected?"仅导出已确认的批注":"未选位置，可跳过";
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

function snapshot(r){return {index:r.index,byRule:!!r.byRule,secondPage:!!r.secondPage,chosen:r.chosen,manual:!!r.manual,choices:r.choices,action:r.action,body:r.body}}
function applyRows(rows,fn,next=true){
  const prev={index:active,states:rows.map(snapshot)};
  log.push(prev);if(log.length>60)log.shift();
  for(const r of rows){r.byRule=false;fn(r)}
  dirty=true;
  if(mode==="automatic"&&!rowAt().byRule)mode=rowAt().action?"all":"open";
  if(next||!matchesMode(rowAt())){
    let remaining=project.rows.filter(r=>!r.action&&matchesMode(r));
    if(!remaining.length){
      if(listQuery)toast("搜索结果已处理完，已返回全部批注。");
      resetSearch();mode="all";remaining=project.rows.filter(r=>!r.action)
    }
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
  applyRows([r],row=>{row.chosen=i;row.secondPage=false;row.action="";row.manual=!row.preselect||i!==0||row.choices[i].evidence==="manual"},false);
}
function editNote(){
  const r=rowAt();
  modal("编辑副本里的笔记",'<label for="noteBody">只影响这条批注的文字，原件与已有回复保留。</label><textarea id="noteBody" maxlength="30000"></textarea>',
    [["取消",closeModal],["保存笔记",()=>{const t=$("noteBody").value;closeModal();if(t!==r.body)applyRows([r],row=>row.body=t,false)},"primary"]]);
  $("noteBody").value=r.body;$("noteBody").focus();
}
function setupReview(){
  // Re-rasterise only the visible pair when the reading column really
  // changes width. The previous canvas remains in place until then.
  let sizeTimer,previousWidth=0;
  const resize=new ResizeObserver(([entry])=>{
    const width=Math.round(entry.contentRect.width);
    if(width===previousWidth)return;
    const first=previousWidth===0;
    previousWidth=width;
    clearTimeout(sizeTimer);
    if(first||!width||!project||textOnly)return;
    const ticket=paintToken;
    sizeTimer=setTimeout(()=>{
      if(!project||textOnly||ticket!==paintToken)return;
      for(const side of ["old","new"]){
        const current=$("canvas"+side);
        if(!current)continue;
        const fresh=document.createElement("canvas");
        fresh.id=current.id;
        fresh.width=current.width;fresh.height=current.height;
        current.replaceWith(fresh);
        void preview(side,rowAt(),ticket);
      }
    },170);
  });
  resize.observe($("workspace"));
  const findInList=()=>{
    if(!project)return;
    listQuery=searchWords($("listSearch").value);
    paint();
  };
  const focusSearch=()=>{
    if(compactSidebar())openSide();
    $("listSearch").focus();
  };
  function clear(){
    resetSearch();findInList();focusSearch();
  }
  $("listSearch").addEventListener("input",e=>{
    if(!e.isComposing)findInList();
  });
  $("listSearch").addEventListener("compositionend",findInList);
  $("listSearch").addEventListener("keydown",e=>{
    if(e.isComposing)return;
    if(e.key==="Escape"){
      e.preventDefault();
      if($("listSearch").value)clear();
      else{closeSide();$("focus").focus({preventScroll:true})}
    }
    if(e.key==="Enter"){
      e.preventDefault();
      if(matchesMode(rowAt())){closeSide();$("focus").focus({preventScroll:true})}
    }
  });
  listen("clearSearch",clear);
  for(const name of ["spread","passage","text"])
    listen(name+"View",()=>{if($(name+"View").getAttribute("aria-pressed")!=="true"){setView(name);paint()}});
  closeSide();
  matchMedia("(max-width: 830px)").addEventListener("change",closeSide);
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
  setupAutoReview();
  listen("batch",()=>{
    const arr=visibleBatch();
    if(!arr.length)return;
    modal("批量确认 "+arr.length+" 条？",
      '<p>这些标记的原文、周边内容和位置已通过检查。相同的句子仍可能有不同含义，导出前可以在“已处理”中抽查。</p>'+
      '<p class="inlineWarn">其余 '+(project.rows.length-arr.length)+' 条维持现在的状态。批量确认后可以一次撤销。</p>',
      [["再看一下",closeModal],["确认这 "+arr.length+" 条",()=>{closeModal();closeSide();applyRows(arr,r=>r.action="keep")},"primary","applyBatch"]]);
  });
  listen("undo",()=>{
    const last=log.pop();if(!last)return;
    for(const obj of last.states)Object.assign(project.rows[obj.index],obj);
    mode="all";resetSearch();active=last.index;dirty=true;paint();toast("已撤销上一次操作。");
  });
  listen("overview",openOverview);
  listen("exportBtn",exportOptions);
  window.addEventListener("keydown",e=>{
    if(!project||$("modal").open||e.target.matches("input,textarea,select")||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==="/"){e.preventDefault();focusSearch();return}
    if(e.key==="Escape")closeSide();
    if($("sidebar").classList.contains("open"))return;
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

