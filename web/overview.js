// A live index of *annotated* passages, not a claim to compare whole files.
// Group by visible text and position. Review state is independent: a moved
// quotation may still have been skipped, and a rewrite may be approved.
const groups={edit:"文字有变",check:"位置待核对",move:"原句换页",same:"同页同文"};
function versionGroup(row) {
  const dest=chosen(row);
  if(!dest||!row.from||dest.pin||row.type==="Text"||row.status==="unsupported")return "check";
  if(normalizeSpaces(clipText(project.a,row.from))!==normalizeSpaces(clipText(project.b,dest)))return "edit";
  if(!row.manual&&row.frame&&row.choices[row.chosen]?.frame&&
    (row.reason==="surrounding"||row.reason==="addition"))return "edit";
  if(!row.manual&&row.status!=="same")return "check";
  return dest.page!==row.page||dest.tail?"move":"same";
}
function pageJourney(r) {
  const s=chosen(r);
  return (r.page+1)+" → "+(s?rangePages(s):"？");
}
function compareExcerpt(r) {
  const [old,next]=annotatedDiff(r);
  const empty=r.type==="Text"?"独立便签":"查看原页";
  if(versionGroup(r)!=="edit")return '<span class="oneLine"><bdi>'+esc(simplify(markTitle(r))||empty)+'</bdi></span>';
  return '<span class="beforeText"><bdi>'+old+'</bdi></span><span class="afterText"><bdi>'+next+'</bdi></span>';
}
function openOverview() {
  const rows=project.rows,perPage=20;
  const totals={all:rows.length,edit:0,check:0,move:0,same:0};
  const catalog=rows.map(r=>{
    const group=versionGroup(r);totals[group]++;
    return {r,group};
  });
  let current="all",start=0;
  modal("改动总览",'<p class="small">仅对照有批注的片段。页码按旧版 → 新版显示。</p>'+
    '<div id="indexFilters" role="group" aria-label="按变化筛选"></div>'+
    '<div id="indexRows"></div><div id="indexTurn"></div>',
    [["保存核对清单",exportReport,"quiet","indexDownload"],["返回核对",closeModal,"soft"]],"changeIndex");
  function renderIndex(){
    const shown=catalog.filter(v=>current==="all"||current===v.group);
    const buttons=Object.entries({all:"全部",...groups}).filter(([k])=>totals[k]);
    put("indexFilters",buttons.map(([k,label])=>'<button data-slice="'+k+'" aria-pressed="'+(k===current)+'">'+label+' '+totals[k]+'</button>').join(""));
    put("indexRows",shown.slice(start,start+perPage).map(({r,group})=>
      '<button data-jump="'+r.index+'" aria-label="核对第 '+(r.index+1)+' 条，'+groups[group]+'">'+
      '<span class="indexId">'+String(r.index+1).padStart(2,"0")+'</span>'+
      '<span class="indexPassage">'+compareExcerpt(r)+'</span>'+
      '<span class="indexPage">'+pageJourney(r)+'</span><span class="indexStatus">'+(r.action?esc(statusOf(r)):groups[group])+'</span>'+icon("next")+'</button>').join(""));
    put("indexTurn",shown.length>perPage?'<button class="quiet" id="prevSet" '+(start?"":"disabled")+'>上一组</button><span>'+
      (start+1)+' – '+Math.min(shown.length,start+perPage)+' / '+shown.length+'</span><button class="quiet" id="nextSet" '+(start+perPage>=shown.length?"disabled":"")+'>下一组</button>':"");
    if($("prevSet")){
      listen("prevSet",()=>{start-=perPage;renderIndex();$("indexFilters").querySelector("[aria-pressed=true]").focus()});
      listen("nextSet",()=>{start+=perPage;renderIndex();$("indexFilters").querySelector("[aria-pressed=true]").focus()});
    }
    $("modalContent").scrollTop=0;
  }
  $("indexFilters").onclick=e=>{
    const button=e.target.closest("[data-slice]");
    if(!button)return;
    current=button.dataset.slice;start=0;renderIndex();
    $("indexFilters").querySelector("[aria-pressed=true]").focus({preventScroll:true});
  };
  $("indexRows").onclick=e=>{
    const button=e.target.closest("[data-jump]");
    if(!button)return;
    closeModal();resetSearch();mode="all";setView("text");navigate(Number(button.dataset.jump));
    $("focus").focus({preventScroll:true});
  };
  renderIndex();
}

// Explain why a match was proposed, with actual text when available.
// Never use a similarity score as a probability.
function inspectContext(r,signals){
  const source=headingText(project.a,r.from,r.label);
  const selected=r.choices[r.chosen];
  const dest=headingText(project.b,selected?.to,selected?.label);
  const cues=signals.map(k=>({condition:"限制或许可",time:"时限或日期",amount:"数字或金额",unit:"单位或时间"})[k]).filter(Boolean);
  const pair=(v,t)=>'<div class="contextLine"><b>'+v+'</b><p><bdi>'+esc(t)+'</bdi></p></div>';
  function around(book,s){
    if(!checkSpan(book,s))return "";
    const p=book.pages[s.page];
    const start=p.offsets[s.start],end=p.offsets[s.end];
    const lead=[...p.raw.slice(Math.max(0,start-210),start)].slice(-84).join("");
    const tail=[...p.raw.slice(end,end+210)].slice(0,84).join("");
    return '<p class="aroundText"><bdi>'+esc(lead)+'<u>'+esc(clipText(book,s))+'</u>'+esc(s.tail?"":tail)+'</bdi></p>';
  }
  const head=(title,s,section)=>'<h3>'+title+(s?' · 第 '+rangePages(s)+' 页':'')+(section?'　<bdi>'+esc(short(section,56))+'</bdi>':'')+'</h3>';
  const original=around(project.a,r.from);
  const target=around(project.b,chosen(r));
  const cue=cues.length?'<p class="riskLine">请留意'+esc(cues.join("、"))+'。</p>':"";
  const activeIssue=r.manual?"manual":r.reason;
  const explanation=issues[activeIssue]||"请核对原文和新版是否仍指同一件事。";
  modal("查看前后文",'<div class="guide contextInfo"><p>'+esc(explanation)+'</p>'+cue+
    (original?head("旧版",r.from,source)+original:"")+
    (target?head("新版",selected.to,dest)+target:"")+supportText(r)+
    (r.choices.length>1?'<h3>还有这些位置</h3>'+r.choices.map((c,i)=>{
      if(i===r.chosen)return "";
      const h=headingText(project.b,c.to,c.label);
      return pair("第 "+rangePages(c.to)+" 页"+(h?" · "+short(h,30):""),clipText(project.b,c.to)||"手动放置便签");
    }).join(""):"")+'</div>',
    [["返回核对",closeModal,"primary"]],"contextSheet");
}

// Keep the book's line breaks for rendering but avoid duplicating long
// quotations in the navigation. Cache small comparisons per chosen range.
const entryDelta=new WeakMap();
function shortRevision(r){
  const s=chosen(r);
  if(!s||!r.from||s.pin||s.tail||s.end-s.start>200||r.from.end-r.from.start>200)return null;
  const previous=entryDelta.get(r);
  if(previous?.s===s&&previous.manual===r.manual)return previous.lead;
  let lead=null;
  if(r.status==="changed"||r.reason==="surrounding"||r.manual){
    lead=annotatedDiff(r)[3];
    if(lead&&lead.before.length+lead.after.length>17)lead=null;
  }
  entryDelta.set(r,{s,manual:r.manual,lead});return lead;
}
function listEntry(r){
  const text=short(simplify(markTitle(r)),105);
  const extra=listQuery&&!searchWords(text).includes(listQuery)?
    [r,...r.replies].find(c=>[c.author,c.body].some(v=>searchWords(v||"").includes(listQuery))):null;
  const echo=extra?'<span class="matchEcho">'+esc(short([extra.author,extra.body].filter(Boolean).join("  "),90))+'</span>':"";
  const lead=shortRevision(r);
  const cue=lead?'<span class="revision"><del>'+esc(lead.before)+'</del>'+icon("go")+'<ins>'+esc(lead.after)+'</ins></span>':"";
  const meta=cue||'<span class="journey">'+pageJourney(r)+' 页</span>';
  return '<button data-row="'+r.index+'" class="listItem '+(r.index===active?"active":"")+'" aria-current="'+(r.index===active)+'">'+
    '<span class="itemId">'+String(r.index+1).padStart(2,"0")+'</span><span class="rowText">'+
    '<bdi class="itemContent">'+esc(text)+'</bdi><span class="itemTop">'+meta+badge(r)+'</span>'+echo+'</span></button>';
}

function readingTitle(r,reason){
  if(reason==="addition")return "新版补充了说明";
  if(reason==="surrounding")return "前后文有改动";
  if(reason==="outside"||reason==="removed")return "原句可能已删";
  if(reason==="duplicate")return "这里已有批注";
  if(reason==="split")return "原句分到两页";
  if(r.manual)return r.type==="Text"?"核对便签位置":"核对所选位置";
  if(!chosen(r))return r.status==="unsupported"?"仅保留记录":r.choices.length?"请选择位置":"未找到位置";
  if(r.status==="review")return "核对这处标记";
  if(r.status==="changed")return "核对改写";
  return r.page!==chosen(r).page?"原句换了页":"原句未改";
}
function readingHint(r,reason,signals) {
  const picked=chosen(r);
  const other=r.choices.find((c,i)=>i!==r.chosen&&c.exact);
  if(r.manual&&(r.reason==="outside"||r.reason==="removed"))return "这里可能属于另一段，请核对适用对象。";
  if(r.manual&&picked&&r.choices[r.chosen]?.evidence!=="manual"&&r.reason==="interval"&&r.choices[r.chosen]?.exact)return "你选的是原句。请确认仍适用于这一节。";
  const isolated=remainingSection(r);
  if(isolated)return "旧版在「"+isolated.source+"」下，现有原句属于另一处。";
  const similarPage=nearbySections(r);
  if(similarPage){
    const prior="旧版标在「"+similarPage.source+"」下。";
    if(r.manual&&r.chosen>=0&&similarPage.labels[r.chosen]!==similarPage.source)return prior+"你选了另一个小标题，请再核对。";
    if(signals.includes("condition"))return prior+"请核对限制条件。";
    if(signals.some(s=>["time","unit","amount"].includes(s)))return prior+"请核对数字或单位。";
    return prior+"请按小标题选位置。";
  }
  if(reason==="interval"&&other)return "这处前后文吻合。第 "+rangePages(other.to)+" 页保留了原句。";
  if(reason==="reused"&&other){
    const section=headingText(project.b,other.to,other.label);
    if(section&&section.length<=16)return "原句出现在「"+section+"」，请核对适用对象。";
    return other.to.page===picked?.page?"同页还有原句，请核对各自的小标题。":"第 "+rangePages(other.to)+" 页也有原句，请核对适用对象。";
  }
  if(reason==="addition"&&r.risks.includes("scope"))return "小标题也有变化，请核对标记是否仍属于这段。";
  if(reason==="addition")return textOnly?"下划线是原标记，蓝底是新增文字。":"对照两处范围，再决定是否标出补充内容。";
  if(reason==="surrounding")return textOnly?"下划线是标记范围，底色是改动。":"请核对标记旁边的文字。";
  if(reason==="aligned")return "标记和前后文都吻合。";
  if(reason==="similar"||reason==="slot"){
    if(signals.includes("condition"))return "限制条件可能有变，请核对。";
    if(signals.includes("amount")||signals.includes("time")||signals.includes("unit"))return "请核对数字、时间或单位。";
    return reason==="slot"?"前后文吻合，请核对中间的改写。":"未找到原句，请核对相似的文字。";
  }
  return issues[reason]||"请查看两版对应位置。";
}

// Expose two distinct section labels beside competing page numbers when
// the actual headers make it possible. Compare the preceding short lines,
// never infer a subject from a note or feed this hint back into scoring.
function remainingSection(row){
  if(!row.from||row.choices.length!==1||!["removed","outside"].includes(row.reason))return null;
  const c=row.choices[0];
  if(!c.exact||c.to.pin||c.evidence==="manual")return null;
  const source=headingText(project.a,row.from,row.label),dest=headingText(project.b,c.to,c.label);
  if(source===dest||[source,dest].some(t=>!t||[...t].length>36||!/[\p{Letter}]/u.test(t)))return null;
  return {source,dest};
}
function nearbySections(row){
  if(!row.from||row.choices.length<2||row.reason==="addition"||row.type==="Text")return null;
  const page=row.choices[0].to.page;
  if(row.choices.some(c=>c.to.page!==page||c.to.pin||c.evidence==="manual"))return null;
  const source=headingText(project.a,row.from,row.label);
  const labels=row.choices.map(c=>headingText(project.b,c.to,c.label));
  const usable=s=>s&&[...s].length<=40&&/[\p{Letter}]/u.test(s)&&!/[。！？.，；;]$/u.test(s);
  if(!usable(source)||!labels.every(usable)||!labels.includes(source)||new Set(labels).size!==labels.length)return null;
  return {source,labels};
}
function sectionPair(row) {
  const single=remainingSection(row);
  if(single)return [single.dest];
  const nearby=nearbySections(row);
  if(nearby)return nearby.labels;
  if(!row.from||row.choices.length!==2||!["interval","reused","outside","removed"].includes(row.reason))return null;
  if(row.choices.some(c=>c.to.pin||c.evidence==="manual"))return null;
  function linesBefore(book,s) {
    const p=book.pages[s.page];
    const n=p.offsets[s.start];
    const preceding=p.raw.slice(Math.max(0,n-900),n).split("\n");
    preceding.pop();
    return preceding.slice(-9).map(simplify);
  }
  const old=linesBefore(project.a,row.from);
  const list=row.choices.map(c=>linesBefore(project.b,c.to));
  const ok=t=>t&&[...t].length<=20&&[...t].length>=2&&/[\p{Letter}]/u.test(t)&&!/[。！？,.，；;|·]/u.test(t);
  const size=Math.min(old.length,...list.map(q=>q.length));
  for(let i=size;i>0;i--){
    const [x,y]=list.map(v=>v.at(-i));
    const z=old.at(-i);
    if(ok(x)&&ok(y)&&x!==y&&(x===z||y===z)&&!list[0].includes(y)&&!list[1].includes(x))return [x,y];
  }
  return null;
}
