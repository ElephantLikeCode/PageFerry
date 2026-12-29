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
  const to=chosen(r);
  if(r.strokes)return [esc(r.labelText),to?esc("新版第 "+(to.page+1)+" 页 · 保留原"+sheetLabel(r)):"",[]];
  const old=r.patch?.label||clipText(project.a,r.from);
  const next=clipText(project.b,to),choice=r.choices[r.chosen];
  if(!r.manual&&r.changedHeading&&r.chosen===0&&to){
    const head=highlightDiff(...r.changedHeading),body=highlightDiff(old,next);
    const line=i=>head[i]+"<br>… <u>"+body[i]+"</u>";
    return [line(0),line(1),head[2],head[3]];
  }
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
async function renderPage(book,index,q,canvas,full=false,highlight=true,spot=null){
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
  const ratio=spot&&!full?(cssWidth<460 ? .43 : .277):(cssWidth<400 ? .45 : .43);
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
  if(spot)markSpot(ctx,view,spot,startX,startY);
  else if(highlight&&validShape(q))paintQuads(ctx,viewQuads(view,q),book.role==="old"?"rgba(255,196,77,.70)":"rgba(100,163,255,.50)",startX,startY);
  canvas.dataset.ready="yes";
  return view;
}

const stateNames={same:"原文一致",changed:"有改写",review:"需核对",missing:"未定位",unsupported:"仅记录"};
const issues={
  form_edit:"同一页的标题和两处原句吻合，这一栏改过。请核对整段标记是否仍适用。",
  sentence:"原句跨行改写，请核对整句以及笔记是否仍适用。",
  wrap_context:"原句和两侧的独有文字一致，分行或上方版式有变化。",
  printed_break:"断词两侧是相邻的印刷行，两版还另有完整拼写。已核对选区和两边的原文。",
  running_date:"页眉日期有变。已核对论文编号、印刷页眉、选区和前后的独有段落。",
  soft_break:"英文单词在行末分开。同一版本中另有这个单词的完整拼写。",
  note_sheet:"两版里都只有这一张对应页，原文、字形坐标和底图一致。便签与回复将留在原位置。",
  edit_sheet:"同页的删除线和插入标记属于一条替换意见，保留它们的关联，连同回复一起迁移。",
  caret_sheet:"原页只对应新文件里的一页，文字位置和底图一致。保留原来的插入位置。",
  edit_link:"这组修改的关联不完整或暂不支持，不能只带走其中一部分。请保留原件。",
  edit_hold:"未能确认这一页完全相同，或修改标记带有未支持的属性。请对照原件处理。",
  ink_signed:"新版带有数字签名。独立批注文件暂不支持手写、图形或文本框。",
  printed_sheet:"整页文字、字形位置和底图都与原稿吻合",
  reduced_markup:"页面的印刷尺寸和图片位置没变。按新版的分辨率重做旧图并核对颜色后，每个像素都能对上。黄色是原标记，蓝色是新版预览。",
  rgb_markup:"两版存图方式不同，但原图解码后每个像素都一样，页面尺寸和画图位置也相同。黄色是原标记，蓝色是新版预览。",
  jpeg_markup:"把旧图按新版的 JPEG 压缩设置重做后，整幅图的每个像素都能对上。页面尺寸和画图位置也没变。黄色是原标记，蓝色是新版预览。",
  page_markup:"这页的内容和底图都没变。黄色是旧标记，蓝色是新版中的对应位置。",
  view_turn:"只旋转了页面，图形仍贴着原来的位置",mounted_drawing:"已核对整页缩放、图形轮廓和线宽",
  mounted_ink:"整页等比缩放或移动，已核对图文和笔迹坐标",
  ink_choose:"底图重复或内容过少，请核对新版页码",disjoint:"多个选区的字形和位置逐一吻合",ink_sheet:"底图、尺寸与方向一致",
  ink_unmatched:"底图、尺寸或方向有变化，或缺少足够的页面特征。该组标记未迁移。",
  ink_ambiguous:"有多页底图相同，无法确定这些标记属于哪一页。",
  ink_present:"新版这一页已有同类标记。为避免重叠，保留新版原有内容。",
  ink_unreadable:"未能完整核对底图，原有标记仍在旧版中。",
  ink_unsupported:"这组标记含未支持的外观或回复，无法完整复制。",
  text_box_complex:"无法核实文本框的文字、字体或外观。可从原件查看，清单中仍保留可读文字。",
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
  citation_list:"页首的引文编号变了。两版的论文编号相同，核对参考文献后，引用的仍是同一篇。",
  preprint_date:"论文编号相同。重复页眉只改了预印本日期，页眉到选区的文字也对得上。",
  journal_year:"论文编号相同。核对多页刊名、卷号、页码和作者后，确认这处页眉只改了年份。",
  numbered_insert:"旧页都能按原顺序找到。这页的正文、排版和划线范围都吻合，页眉的页码随插页变化。",
  heading_change:"标题有变化。请核对这条笔记是否仍适用于新版。",
  scope:"相同的文字出现在不同小标题下。请打开原页，确认属于同一部分。",
  tie:"有多处几乎相同的内容。请选择正确位置。",
  bracket:"短标记前后的两段文字各自只出现一次，都指向这里。",
  island:"只找到一处相同的长句，前后文都变了。请确认这句话仍在原来的位置。",
  chapter_case:"章号相同，章名前的标签只换了大小写。标题和开头的正文也对得上。",
  page_owner:"这页在两版中都能唯一定位，正文、页面绘制指令、画面和字形坐标一致。保留原划线范围。",
  printed_title:"这条划线在同一节的标题里。两版印刷目录标出的页码都对得上正文，章节名和划线位置也一致。",
  interline:"段落换行后，两边各有一段原文能单独定位，已核对附近的小标题。",
  line_number:"页边有连续行号。按纸面位置核实行号后，重新核对了原句和前后文。",
  reading_pair:"段落重排后，选区原文和两侧各自唯一的文字仍然对得上。",
  context_pair:"标记两边各有一段原文在两版中都只出现一次，字形、前后文和所属标题均已核对。",
  contents_pair:"小节编号或排版变了。两份目录和正文仍指向同一标题，标记两侧的原文都能唯一定位。",
  intact_block:"换行后两侧的原文仍连续，分别在两份文档中锁定同一个位置。",
  run:"分别向前和向后查找。两侧未改的文字各自只出现一次，都指向这里。",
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
// On scans, a repeated placeholder like “page 2” conveys no location.
function visualMark(r){
  return !!r&&!r.strokes&&!r.manual&&SUPPORTED.includes(r.type)&&
    (["page_markup","jpeg_markup","rgb_markup","reduced_markup"].includes(r.reason)||r.issue==="no_text"&&safeQuad(r.quad));
}
function pictureLabel(r){
  if(r.body?.trim())return r.body;
  const page=project.a.pages[r.page];
  if(!page?.view||page.rotation||!safeQuad(r.quad))return kindTitle(r)+" · 第 "+(r.page+1)+" 页";
  const [,low,,high]=page.view;
  const [,y0,,y1]=viewportBounds(r.quad);
  const percent=Math.round(100*(high-.5*(y0+y1))/(high-low));
  return kindTitle(r)+(percent>=0&&percent<=100?" · 距页顶 "+percent+"%":"");
}
const noLetterTarget=r=>visualMark(r)&&!project.b.pages.some(p=>p.text);
const markTitle=r=>visualMark(r)?pictureLabel(r):r.labelText||r.patch?.label||clipText(project.a,r.from)||r.body||localizedKind[r.type]||r.type||"未命名批注";
const kindTitle=r=>r.components?"成组替换":localizedKind[r.type]||r.type||"其他";
const simplify=t=>String(t).replace(/\s+/g," ").trim();
const short=(t,n=90)=>t?.length>n?t.slice(0,n)+"…":t;
const statusOf=r=>r.byRule?"自动迁移":r.action==="keep"?"已确认":r.action==="skip"?"已跳过":r.manual?"手动定位":(r.inkPlacement||r.viewTurn)&&r.status==="same"?"随页调整":r.inkImageProof&&r.status==="same"?"重建后吻合":r.reason==="reduced_markup"&&r.status==="same"?"缩图后吻合":r.reason==="jpeg_markup"&&r.status==="same"?"压缩后吻合":(r.strokes||r.onPaper||["page_markup","rgb_markup"].includes(r.reason))&&r.status==="same"?"底图一致":stateNames[r.status];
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
  active=index;hide("toast");paint();closeSide();
}
function visibleBatch(){
  return readyRows().filter(matchesMode);
}
function refreshSide(){
  const {rows,b}=project;
  const n=rows.length;
  const done=rows.filter(r=>!!r.action).length;
  const selected=rows.filter(r=>r.action==="keep");
  const kept=selected.length;
  const amount=b.signed||b.outputUnavailable?kept:writtenMarkers(selected);
  const grouped=rows.some(r=>r.strokes)||amount!==kept;
  setText("totalLabel",grouped?"核对项":"批注");
  const risk=rows.filter(r=>needsReview(r)&&matchQuery(r)).length;
  setText("total",n);
  setText("stats",done===n?"已处理完":"余 "+(n-done)+(rows.some(r=>r.strokes)?" 项":" 条"));
  $("progress").style.width=100*done/Math.max(n,1)+"%";
  setText("trackN",kept);
  $("trackN").toggleAttribute("data-items",grouped);
  $("exportBtn").title=amount!==kept?kept+" 项，共 "+amount+" 个标记":"";
  const auto=autoSummary(rows,done);
  updateCardEntry(auto);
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
  put("batch",icon("adv")+"批量确认"+(listQuery?"筛选的":"一致的")+" "+count+(rows.some(r=>r.strokes)?" 项":" 条"));
  setText("scopeHint",count?"":done===n?(amount!==kept?"可导出 "+kept+" 项，共 "+amount+" 个标记":"可导出已确认的 "+kept+(grouped?" 项":" 条")):"");
  hide("scopeHint",count>0||done!==n);
  $("undo").disabled=!log.length;
  const notices=[];
  $("exportBtn").querySelector("span").textContent=b.signed?"导出批注":"导出副本";
  if(b.signed)notices.push("新版含数字签名标记。只导出独立批注，不改写 PDF。");
  if(b.outputUnavailable)notices.push("新版结构或权限阻止直接写入。可导出核对清单。");
  if(!b.pages.some(p=>p.text)&&!b.failed.length&&!b.outputUnavailable){
    const pending=rows.filter(r=>!r.action&&SUPPORTED.includes(r.type)&&!chosen(r));
    if(pending.length)notices.push("新版没有文字层。"+pending.length+" 条划线未能核实位置，暂不写入。");
    else if(rows.some(r=>r.type==="Text"&&!r.action&&!chosen(r)))notices.push("新版没有文字层。便签可以手动选位置。");
  }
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
  const has=Number.isInteger(p),marks=!old&&has&&canPreviewMarks(row,span);
  const title=old?"旧版":marks?"新版预览":row.strokes?"新版底图":"新版";
  const compare=marks?'<button id="markView" class="textLink" disabled>正在叠加…</button>':"";
  const empty=row.strokes?(row.pens?"请选择这组"+sheetLabel(row)+"的新版页码":"这组"+sheetLabel(row)+"留在旧版"):(!row.preselect&&row.choices.length)?"请从下方选一个位置":row.status==="unsupported"?"此类批注只保留文字记录":row.type==="Text"?"请选择便签的位置":visualMark(row)?"未核实唯一且内容相同的原页":"未找到对应的文字";
  const hint=old?(row.type==="Text"?"独立便签":"请查看原标记"):row.type==="Text"&&has?"便签已定位":"";
  const name=old?project.a.file.name:project.b.file.name;
  const labelPages=!old&&textOnly&&chosen(row)?.tail?rangePages(chosen(row)):p+1;
  const label=has?'<button class="sheetLink" id="zoom'+side+'" title="'+esc(name)+'" aria-label="查看'+title+'第 '+(p+1)+' 页"><b>'+title+'</b><span>第 '+labelPages+' 页</span>'+icon("area")+'</button>':'<b>'+title+'</b>';
  if(!row.patch&&textOnly&&row.byRule&&html&&span&&!span.tail&&span.end-span.start<=16)html=spotExcerpt(old?project.a:project.b,span,html);
  const showText=textOnly&&!row.strokes&&!visualMark(row);
  const word=html||(hint?'<span class="quietText">'+hint+'</span>':"");
  const excerpt=has?'<div class="excerpt" dir="auto">'+word+'</div>':'<div class="noTarget"><p>'+empty+'</p>'+(row.status==="unsupported"||row.strokes||noLetterTarget(row)?"":'<button class="textLink" id="findEmpty">手动找位置</button>')+'</div>';
  return '<section class="paper '+side+'"><div class="paperTop">'+label+compare+'</div>'+
    (!has||showText?"":'<button class="crop" id="crop'+side+'" aria-label="放大'+title+'原页"><canvas id="canvas'+side+'"></canvas></button>')+
    (showText||!has?excerpt:"")+'</section>';
}
function noteMarkup(row){
  if(row.strokes){
    return row.body?'<div class="note"><div class="noteMain"><b class="noteName">原笔记</b><p dir="auto">'+esc(row.body)+'</p></div></div>':"";
  }
  const replies=row.replies.map(r=>'<div class="reply"><b>'+esc(r.author||"回复")+'</b><p dir="auto">'+esc(r.body)+'</p></div>').join("");
  const edit=row.status==="unsupported"?"":'<button class="quiet" id="editNote" aria-label="'+(row.body?"编辑笔记":"添加笔记")+'">'+icon("edit")+'<span>'+(row.body?"编辑":"加笔记")+'</span></button>';
  const sender=esc(row.author||"笔记");
  return '<section class="note"><div class="noteMain"><b class="noteName">'+icon("note")+sender+'</b>'+
    (row.body?'<p dir="auto">'+esc(row.body)+'</p>':'<span class="noNote">'+esc(kindTitle(row))+'</span>')+edit+'</div>'+replies+'</section>';
}
function switchMarkup(row){
  if(row.strokes&&row.reason==="ink_choose"){
    const used=project.rows.filter(r=>r.pens&&r.action==="keep");
    const picks=row.choices.map((o,i)=>{
      const taken=used.some(r=>conflicts(row,o.to.page,r,chosen(r).page));
      return '<button class="pickAlt" data-alt="'+i+'" aria-pressed="'+(row.chosen===i)+'"'+(taken?' disabled':'')+'><i>'+(row.chosen===i?icon("check"):"")+'</i>第 '+(o.to.page+1)+' 页'+(taken?" · 已用":"")+'</button>';
    });
    const link=orderLink(row);
    const cue=!link&&!row.manual&&!row.action&&project.b.sheetIDs&&
      project.rows.some(r=>r!==row&&r.pens&&r.page!==row.page&&!r.action&&r.reason==="ink_choose")?
      '<small class="small">知道对应页码时先选一页，可以再核对能否连续迁移。</small>':"";
    return '<section class="refine"><h3>新版页码</h3><div class="alternates">'+picks.join("")+'</div>'+link+cue+'</section>';
  }
  if(row.strokes||noLetterTarget(row)||row.patch&&row.type!=="Text")return "";
  if(row.status==="unsupported")return "";
  const search=chosen(row)&&row.type!=="Caret"?'<button class="quiet" id="findAnother">'+icon("lens")+'另找位置</button>':"";
  if(!showChoices(row))return search;
  const pages=row.choices.map(c=>rangePages(c.to));
  const sections=sectionPair(row);
  const labels=row.choices.map((c,i)=>{
    const type=c.evidence==="edited_box"?"同一栏":c.evidence==="field"?"前后文有变":c.evidence==="manual"?"手选":row.reason==="addition"&&i<2?(c.exact?"原范围":"含补充"):c.exact?"原句":"改写";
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
  return '<div class="pageTabs"><span>查看新版</span>'+[s,s.tail].map((part,i)=>'<button data-half="'+i+'" aria-pressed="'+(!textOnly&&!!row.secondPage===!!i)+'">第 '+(part.page+1)+' 页</button>').join("")+'</div>';
}
async function preview(side,row,token){
  const canvas=$("canvas"+side);
  const old=side==="old";
  const book=old?project.a:project.b,s=displayedDestination(row);
  if(!canvas)return;
  try{
    const spot=!old&&row.onPaper&&s?.patch?row:null;
    let q=old?row.quad:await destination(book,s,row);
    if(spot?.components)q=q.concat(spot.components.flatMap(c=>c.quad));
    if(token!==paintToken)return;
    const view=await renderPage(book,old?row.page:s.page,q,canvas,!!row.strokes||wholePage,!row.strokes&&!(old&&(row.issue==="shape"||row.type==="Text")),spot);
    if(!old&&token===paintToken&&canPreviewMarks(row,s))
      await markedView(book,s.page,row,view,canvas,$("markView"));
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
  const reason=row.strokes?row.reason:s?.tail?"split":row.manual?(row.type==="Text"?"pinned":"manual"):row.reason;
  const connected=s&&row.status!=="unsupported";
  const [was,now,signals]=annotatedDiff(row);
  const explanation=readingHint(row,reason,signals)+(row.marginSource?
    " 旧页边有一枚小图章，位置与本标记分开。图章未迁移，请核对批注意图。":"")+(row.pictureText?
    " 其中有 "+row.pictureText+" 个文本框用图片显示文字。原图和可编辑文字都保留，请分别核对。再次编辑时样式可能变化。":"");
  const context=!row.patch&&!visualMark(row)&&row.from&&row.type!=="Text"?'<button class="textLink" id="contextInfo">看前后文</button>':"";
  const alt=row.byRule?"":switchMarkup(row);
  const also=project.rows.filter(r=>r.status==="unsupported"&&!r.action&&r.type===row.type);
  const ignore=row.status==="unsupported"&&!row.action&&also.length>1?
    '<button class="textLink" id="skipOther">跳过同类的 '+also.length+' 项</button>':"";
  const message='<div class="explain"><p>'+esc(explanation)+'</p>'+context+ignore+(!showChoices(row)?alt:"")+'</div>';
  const heading='<div class="readLabel"><h2>'+esc(readingTitle(row,reason))+'</h2>'+
    '<span>'+esc(kindTitle(row))+(row.action?' · '+esc(statusOf(row)):"")+'</span></div>';
  const sheet=!!row.strokes;
  const scan=visualMark(row);
  hide("views",sheet);
  hide("textView",scan);
  setText("passageView",scan?"局部":"段落");
  // Keep the user's chosen comparison mode for the next text passage.
  $("passageView").setAttribute("aria-pressed",String(!wholePage&&(!textOnly||scan)));
  $("textView").setAttribute("aria-pressed",String(textOnly&&!scan));
  $("focus").classList.toggle("textOnly",textOnly&&!sheet&&!scan);
  $("focus").classList.toggle("sheetReview",sheet);
  const spread=textOnly&&row.onPaper&&s?.patch?paperSummary(row,s):'<div class="papers">'+folioPreview("old",row,was)+folioPreview("new",row,now)+'</div>';
  const foot='<div class="readerNotes">'+(showChoices(row)?alt:"")+(!sheet?noteMarkup(row):"")+'</div>';
  put("focus",'<div class="deskPage">'+heading+crossPageMarkup(row)+(sheet&&row.reason==="ink_choose"?noteMarkup(row):"")+spread+message+foot+(sheet&&row.reason!=="ink_choose"?noteMarkup(row):"")+'</div>');
  if($("contextInfo"))listen("contextInfo",()=>inspectContext(row,signals));
  if($("inspectOrder"))listen("inspectOrder",inspectOrder);
  $("focus").scrollTop=0;
  for(const side of ["old","new"]){
    if($("zoom"+side))listen("zoom"+side,()=>fullPage(side));
    if(!$("canvas"+side))continue;
    listen("crop"+side,()=>fullPage(side));
    if(!textOnly||row.strokes||row.onPaper||scan)void preview(side,row,token);
  }
  for(const id of ["findEmpty","findAnother"])if($(id))listen(id,findTarget);
  if($("editNote"))listen("editNote",editNote);
  if($("skipOther"))listen("skipOther",()=>applyRows(also,r=>r.action="skip"));
  document.querySelectorAll("[data-half]").forEach(btn=>btn.onclick=()=>{row.secondPage=!!Number(btn.dataset.half);if(textOnly)setView("passage");paint()});
  document.querySelectorAll("[data-alt]").forEach(btn=>btn.onclick=()=>selectAlternate(+btn.dataset.alt));
  const instr=row.action==="keep"?"这项将随批注导出。":row.action==="skip"?"这项不会导出。":
    connected?"仅导出已确认的批注":"未选位置，可跳过";
  put("decision",'<span>'+instr+'</span>'+
    (row.action?'<button class="soft" id="reopen">重新核对</button>':'')+
    (row.action!=="skip"?'<button id="skip" class="soft">'+icon("skip")+'跳过</button>':'')+
    (row.action!=="keep"&&connected?'<button id="keep" class="primary">'+icon("check")+(row.strokes?"保留这页"+sheetLabel(row):row.reason==="duplicate"&&!row.manual?"仍要添加":"确认这条")+'</button>':"")+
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
  if(row.strokes&&project.rows.some(r=>r.pens&&r.action==="keep"&&conflicts(row,chosen(row).page,r,chosen(r).page))){
    toast("和已确认的页码冲突，请重新选择。");return;
  }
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
  hide("toast");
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
    if(first||!width||!project||textOnly&&!rowAt()?.strokes&&!rowAt()?.onPaper&&!visualMark(rowAt()))return;
    const ticket=paintToken;
    sizeTimer=setTimeout(()=>{
      if(!project||textOnly&&!rowAt()?.strokes&&!rowAt()?.onPaper&&!visualMark(rowAt())||ticket!==paintToken)return;
      for(const side of ["old","new"]){
        const current=$("canvas"+side);
        if(!current)continue;
        const fresh=document.createElement("canvas");
        fresh.id=current.id;
        fresh.width=current.width;fresh.height=current.height;
        current.parentNode.querySelector(".ferryMarks")?.remove();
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
    const unit=arr.some(r=>r.strokes)?" 项":" 条";
    modal("批量确认 "+arr.length+unit+"？",
      (arr.some(r=>r.strokes)?'<p>已核对文字或底图。手写、图形和文本框按页分组迁移，下载前可预览实际副本。</p>':'<p>这些标记的原文、周边内容和位置已通过检查。相同的句子仍可能有不同含义，导出前可以在“已处理”中抽查。</p>')+
      '<p class="inlineWarn">其余 '+(project.rows.length-arr.length)+' 条维持现在的状态。批量确认后可以一次撤销。</p>',
      [["再看一下",closeModal],["确认这 "+arr.length+unit,()=>{closeModal();closeSide();applyRows(arr,r=>r.action="keep")},"primary","applyBatch"]]);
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
  const compare=!old&&canPreviewMarks(row,s);
  let showGroup=$("canvasnew")?.dataset.preview!=="paper";
  const toggle=compare?'<button id="largeMarkView" class="textLink" disabled>正在叠加…</button>':"";
  modal((old?"旧版":"新版")+" · 第 "+(p+1)+" 页",'<div class="viewTools"><span id="viewLegend">彩色区域是当前核对的范围</span>'+toggle+'<button class="soft" id="enlarge">放大</button></div><div class="viewSheet"><div id="zoomArea"><canvas id="fullCanvas"></canvas></div></div>',[],"wide");
  if(row.strokes)setText("viewLegend",old?"原始"+sheetLabel(row):compare?"新版底图":"新版底图，尚未写入"+sheetLabel(row));
  const token=modalToken;
  let large=false;
  const draw=async()=>{
    const q=old?row.quad:await destination(book,s,row);
    if(token!==modalToken)return;
    $("zoomArea").style.width=large?"150%":"100%";
    if($("fullCanvas")?.dataset.preview)showGroup=$("fullCanvas").dataset.preview==="group";
    put("zoomArea",'<canvas id="fullCanvas"></canvas>');
    const canvas=$("fullCanvas");
    const spot=!old&&row.onPaper&&s?.patch?row:null;
    if(spot)setText("viewLegend","新版位置示意，实际外观请看导出预览");
    const v=await renderPage(book,p,q,canvas,true,!row.strokes&&!(old&&(row.issue==="shape"||row.type==="Text")),spot);
    if(v&&compare&&token===modalToken){
      await markedView(book,p,row,v,canvas,$("largeMarkView"),$("viewLegend"),showGroup);
    }
    if(!v||!validShape(q)||token!==modalToken||!canvas.isConnected)return;
    const [l,t,r]=viewportBounds(viewQuads(v,q));
    const scale=canvas.clientWidth/v.width;
    $("modalContent").scrollTop=t*scale-$("modalContent").clientHeight*.30;
    canvas.parentNode.parentNode.scrollLeft=(l+r)*.5*scale-canvas.parentNode.parentNode.clientWidth/2;
  };
  const safe=()=>draw().catch(()=>{if(token===modalToken)setText("zoomArea","这一页无法显示，请用 PDF 阅读器确认原件。")});
  listen("enlarge",()=>{large=!large;setText("enlarge",large?"还原":"放大");safe()});
  await safe();
}
