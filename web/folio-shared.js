// The approval sheet is a reading tool. A suggestion is never a user
// decision, so don't pre-check boxes or include marks hidden by a filter.
function pageCompanions(current){
  const items=reviewTogether.get(current);
  if(!items||!project||!simpleHeading(current))return [];
  const occupied=new Set(project.rows.filter(r=>r.type==="Highlight"&&r.action==="keep"&&chosen(r))
    .map(r=>spanKey(chosen(r))));
  const rows=items.filter(({r,src,dst})=>project.rows[r.index]===r&&simpleHeading(r)&&
    matchesMode(r)&&!occupied.has(dst)&&spanKey(r.from)===src&&
    spanKey(chosen(r))===dst&&r.changedHeading[0]===current.changedHeading[0]&&
    r.changedHeading[1]===current.changedHeading[1]).map(({r})=>r);
  return rows.length>=2&&rows.includes(current)?rows:[];
}

function openPageReview(lead){
  const dated=project,rows=pageCompanions(lead);
  if(!rows.length||rowAt()!==lead)return;
  const [old,now]=highlightDiff(...lead.changedHeading).slice(0,2).map(s=>
    s.replace(/([A-Za-z0-9]*)<mark>([A-Za-z0-9]+)<\/mark>([A-Za-z0-9]*)/g,
      "<mark>$1$2$3</mark>"));
  const line=(tag,page,text)=>'<div><small>'+tag+'第 '+(page+1)+' 页</small><bdi>'+text+'</bdi></div>';
  const header='<div class="pairPage">'+line("旧版",lead.from.page,old)+line("新版",chosen(lead).page,now)+'</div>';
  const entry=(r,i)=>{
    const x=r.from,line=clipText(dated.a,x);
    const printed='<u>'+esc(line)+'</u>';
    // Very short fragments need their sentence. Don't glue arbitrary
    // slices of preceding and following words to a complete quotation.
    const excerpt=line.length<26?spotExcerpt(dated.a,x,esc(line)):printed;
    const quote='<bdi>'+(excerpt.includes("<u>")?excerpt:printed)+'</bdi>';
    const note=r.body?.trim()?'<span class="notePair">批注　<bdi>'+esc(r.body)+'</bdi></span>':"";
    return '<li><label><input type="checkbox" class="pickReview" value="'+i+'">'+
      '<span><small>第 '+(r.index+1)+' 条</small>'+quote+note+'</span></label>'+
      '<button type="button" class="textLink" data-open="'+i+'">单独看</button></li>';
  };
  const intro='<p>划线和前后文都相同。请对照上面的变化，勾选仍然适用的批注。</p>';
  const tools='<label class="pageAll"><input type="checkbox" id="choosePage">选中下方 '+rows.length+' 条</label>';
  const body=header+intro+tools+'<ol class="pageRows">'+rows.map(entry).join("")+'</ol>'+
    '<p class="pageTail">未勾选的条目会留在待办里。本次确认可以一起撤销。</p>';
  const apply=()=>{
    const picked=rows.filter((_,i)=>boxes[i].checked);
    if(!picked.length)return;
    const now=project===dated&&rowAt()===lead?pageCompanions(lead):[];
    if(now.length!==rows.length||rows.some((r,i)=>now[i]!==r)){
      closeModal();toast("列表有变化，请重新核对。");return;
    }
    closeModal();closeSide();
    applyRows(picked,r=>r.action="keep",picked.includes(lead));
    toast("已确认 "+picked.length+" 条，可一次撤销。");
  };
  modal("同页核对 · "+rows.length+" 条",body,
    [["取消",closeModal],["确认所选",apply,"primary","confirmPage"]],"pageReview");
  const toggle=$("choosePage"),submit=$("confirmPage");
  const boxes=Array.from($("modalContent").querySelectorAll(".pickReview"));
  function update(){
    const n=boxes.filter(box=>box.checked).length;
    toggle.checked=n===rows.length;
    toggle.indeterminate=n>0&&!toggle.checked;
    submit.disabled=!n;
    submit.textContent=n?"确认所选 "+n+" 条":"确认所选";
  }
  for(const box of boxes)box.onchange=update;
  toggle.onchange=()=>{for(const box of boxes)box.checked=toggle.checked;update()};
  for(const b of $("modalContent").querySelectorAll("[data-open]")){
    const r=rows[Number(b.dataset.open)];
    b.setAttribute("aria-label","单独看第 "+(r.index+1)+" 条");
    b.onclick=()=>{
      closeModal();
      if(project===dated){navigate(r.index);$("focus").focus({preventScroll:true})}
    };
  }
  update();
}

function pageReviewLink(row){
  const size=pageCompanions(row).length;
  if(!size)return null;
  const link=document.createElement("button");
  link.className="otherCitation";link.id="pageReview";link.type="button";
  link.textContent="一起核对本页 "+size+" 条";
  link.onclick=()=>openPageReview(row);
  return link;
}
