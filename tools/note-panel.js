// The queue is a convenience for the reviewer. It never adds something
// to the output without an explicit action on the usual proof sheet.
function citationEntries(book){
  const items=[];
  for(const r of book.rows){
    const linked=liveCitation(r,book),entry=noteCitations.get(r);
    const initial=entry?.book===book?entry.link:null;
    const fact=linked||initial;
    if(!fact)continue;
    const moved=!linked&&(!chosen(r)||spanKey(chosen(r))!==spanKey(fact.span));
    items.push({r,fact,linked:!!linked,moved});
  }
  return items;
}
function linkStatus({r,linked,moved}){
  if(r.action==="skip")return "仅留旧稿";
  const picked=r.action==="keep";
  if(moved)return picked?"已另选位置":"位置待核对";
  if(!linked&&r.body!==r.originalBody)return picked?"笔记已改 · 已选入":"笔记已改 · 待选择";
  return picked?"保留当前笔记 · 已选入":"待核对";
}
function citationTextFile(book,items){
  const out=["页渡    引用核对单","旧稿　"+book.a.file.name,"新稿　"+book.b.file.name,
    "以下是本次发现的差异与当前选择。改过的笔记仍请核对，实际内容以下载的副本为准。",
    "清单含原文、署名和笔记，请谨慎分享。没有列出的批注也可能有变化。",""];
  for(const item of items){
    const {r,fact:f,moved}=item;
    const uncertain=f.advice==="threshold"?"　注意比较符号":f.advice?"　另有改动":"";
    out.push("第 "+(r.index+1)+" 条　"+linkStatus(item)+uncertain,
      "批注人　"+(r.author||"未署名"),
      "旧稿第 "+(r.from.page+1)+" 页　"+citationExcerpt(f.x.line,f.old,82),
      (moved?"原候选 · ":"")+"新稿第 "+(f.span.page+1)+" 页　"+citationExcerpt(f.y.line,f.fresh,82),
      "标记　"+f.x.word,"原笔记　"+(r.originalBody??f.note),
      "原句　"+f.old.print+"　　新句　"+f.fresh.print);
    if(moved)out.push("已更换或取消候选位置，原对比只供追溯。");
    if(r.body!==r.originalBody)out.push("编辑后　"+(r.body||"（已清空）"));
    if(r.action!=="keep")out.push("当前不写入副本。");
    out.push("");
  }
  return "\ufeff"+out.join("\r\n");
}
function openCitations(book,jump){
  const items=citationEntries(book);
  if(!items.length||book!==project)return;
  const download=()=>{
    if(project!==book)return;
    saveBlob(citationTextFile(book,items),"text/plain;charset=utf-8","页渡-引用核对单.txt");
  };
  modal("核对笔记中的数值",
    '<p class="citeGuide">点一行查看原句。笔记如果在记录旧值，可以照原样保留。已处理的条目排在后面，随时可以改选。</p>'+
    '<div id="citeLedger"></div><p class="citeLimit">只检查能明确对应的数值和单位、百分数及部分 n 和 p 值。没列出的笔记仍可能需要核对。清单含原文、署名和笔记，请谨慎分享。</p>',
    [["返回",closeModal],["另存核对单",download,"primary","citeSave"]],"citeSheet");
  const ledger=$("citeLedger");
  // Resolved items remain accessible after an edit, skip or undo.
  for(const item of [...items].sort((a,b)=>Number(!!a.r.action)-Number(!!b.r.action))){
    const {r,fact:f,moved}=item;
    const b=editionText("button","citeItem","");b.type="button";
    const p="第 "+(r.index+1)+" 条 · "+(moved?"原候选 ":"新稿 ")+(f.span.page+1)+" 页";
    b.append(editionText("span","citeItemPage",p+"　"+linkStatus(item)));
    const change=editionText("span","citeItemChange","");
    const q=editionText("bdi","",short(f.x.word,74));
    const value=editionText("span","",moved?"已改选":f.advice==="threshold"?f.old.print+" → "+f.fresh.print+" · 核对符号":f.tag.print+" → "+f.fresh.print);
    change.append(q,value);b.append(change);
    b.onclick=()=>{if(project===book){closeModal();jump(r)}};
    ledger.append(b);
  }
}
function citationComp(r,f){
  const box=editionText("div","citeCheck","");
  const change=editionText("p","citeShift","");
  change.append("笔记 ",editionText("bdi","citeOld",f.tag.print),
    r.choices.length>1?"　候选处 ":"　新稿 ",editionText("bdi","citeNew",f.fresh.print));
  box.append(change);
  const fragment=editionText("p","citeLine","");
  const excerpt=citationExcerpt(f.y.line,f.fresh,36);
  const whole=citationText(f.fresh.print);
  const at=excerpt.indexOf(whole);
  const prefix=editionText("span","",(r.choices.length>1?"候选 · ":"")+"新稿 "+(f.span.page+1)+" 页");
  fragment.append(prefix);
  const line=editionText("bdi","","");
  if(at>=0&&excerpt.lastIndexOf(whole)===at){
    line.append(excerpt.slice(0,at),editionText("strong","",whole),excerpt.slice(at+whole.length));
  }else line.textContent=excerpt;
  fragment.append(line);
  box.append(fragment);
  if(!r.action){
    const info=f.advice==="threshold"?"原句写的是 "+f.old.print+"，笔记省略了比较符号。请核对含义。":f.advice==="adjacent"?"同一句还有其他改动，请核对数字所指。":f.zone==="Q"?"数字在标记内。":"数字在标记外。";
    box.append(editionText("p","citeTip",info+(f.advice?"":r.choices.length>1?"请先核对候选位置。":"选“带到新稿”会保留笔记原文。")));
  }
  return box;
}
function canReviseCitation(book,r,f){
  if(!f||f.advice||book!==project||r.type!=="Highlight"||!r.body||f.note!==r.body||r.readerLocked||r.readerHold||r.brokenEdit||r.strokes||
    book.readOnly||book.b.signed||book.b.outputUnavailable||r.choices.length!==1||r.chosen!==0||r.manual||
    r.replies?.length||r.replyTo||r.reason==="duplicate"||r.reason==="review_context"||r.reason==="heading_change"||
    r.reason==="reused"||r.marginSource||r.rebuiltText||r.penPictures||r.pictureText||contactDisputes.has(r)||
    publicationAlerts.has(r)||r.paper?.blocked||r.paper?.role||r.status==="unsupported"||
    chosen(r)!==f.span||reviewMove(book.a,r.from,book.b,f.span)||f.tag.print!==r.body.slice(f.tag.i,f.tag.end))return false;
  return !!f.fresh.print&&!/[\r\n]/u.test(f.fresh.print)&&validTarget(book.b,r,f.span);
}
function editCitation(book,r,f){
  if(!canReviseCitation(book,r,f)||exporting)return;
  const before=r.body;
  const draft=before.slice(0,f.tag.i)+f.fresh.print+before.slice(f.tag.end);
  const ok=()=>{
    if(!canReviseCitation(book,r,f)||!validTarget(book.b,r,f.span)||exporting)return;
    const value=$("noteBody").value;
    if(value.length>30000)return;
    active=r.index;mode="all";resetSearch();
    approve(r,r.chosen,false,value);
  };
  modal("核对副本里的笔记",
    '<p id="citeOriginal"></p><p id="citeProposal"></p>'+
    '<label for="noteBody">副本笔记，可继续修改</label><textarea id="noteBody" maxlength="30000"></textarea>'+
    '<p class="citeLimit">试填只替换这处引用。请核对单位和原意，保存后仍可撤销。</p>',
    [["取消",closeModal],["保存并带到新稿",ok,"primary","citeApply"]]);
  $("citeOriginal").textContent="修改前　"+before;
  $("citeProposal").textContent="已在下方试填　"+f.tag.print+" → "+f.fresh.print;
  const field=$("noteBody");field.value=draft;field.focus();
  field.setSelectionRange(f.tag.i,f.tag.i+f.fresh.print.length);
}
