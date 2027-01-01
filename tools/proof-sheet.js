// Keep groups short, and never compare a row against another row's sheet.
// Both sides of a split entry belong to just one review item.
function sheetGroups(rows){
  const groups=[];
  for(const r of rows){
    const prev=groups.at(-1),first=prev?.[0],t=chosen(r);
    if(prev?.length===1&&first.page===r.page&&t&&!t.tail&&!chosen(first)?.tail&&
       chosen(first)?.page===t.page&&!r.strokes&&!first.strokes)prev.push(r);
    else groups.push([r]);
  }
  return groups;
}
const proofSheetShell=__PERSONAL_SHEET__;
function makePersonalSheet(session){
  const root=document.createElement("dialog");
  root.id="leafWindow";root.dataset.personal="";root.setAttribute("aria-labelledby","leafTitle");
  root.innerHTML=proofSheetShell;
  document.body.append(root);
  const q=id=>root.querySelector("#"+id),rows=session.rows;
  const exportable=!session.readOnly&&!session.b.signed&&!session.b.outputUnavailable;
  const output=q("leafDownload"),list=q("proofRows"),counter=q("leafCount"),notice=q("proofNotice");
  const initial={mode,query:listQuery,text:$("listSearch").value};
  let gone=false,showNew=false,group=[],picked=0,lastRow=null;
  const valid=()=>!gone&&project===session&&root.open;
  const renderer=makeProofRenderer(session,root,buttons);
  function buttons(){
    output.disabled=!picked||renderer.locked();
    output.textContent=(!exportable?(session.b.signed?"导出独立批注":"导出核对清单"):
      picked&&renderer.locked()?"正在核对副本…":
      picked&&!renderer.ready()?"导出副本":"另存新稿 PDF")+
      (picked&&!renderer.locked()?" · "+picked+(rows.some(r=>r.strokes)?" 项":" 条"):"");
    if(!exportable)output.disabled=false;
  }
  const control=(name,fn,cls="")=>{
    const b=editionText("button",cls,name);b.type="button";b.onclick=fn;return b;
  };
  function close(){
    if(gone)return;
    gone=true;renderer.destroy();
    if(openProofDesk?.root===root)openProofDesk=null;
    if(root.open)root.close();
    root.remove();
  }
  function leave(layout="pair",index=active){
    if(!valid()||exporting)return;
    close();
    mode=initial.mode;listQuery=initial.query;$("listSearch").value=initial.text;
    readWithLayout(layout,index);
  }
  function jump(to){
    if(!valid()||!to)return;
    mode="all";resetSearch();active=to.index;
    showNew=true;paint();root.scrollTop=0;
  }
  function decide(r,choice){
    if(!valid()||exporting||$("modal").open)return;
    // A modal asking about an existing mark must not look accepted yet.
    for(const radio of list.querySelectorAll('input[name="leaf'+r.index+'"]')){
      radio.checked=r.action==="skip"?radio.value==="-1":r.action==="keep"&&Number(radio.value)===r.chosen;
    }
    active=r.index;mode="all";resetSearch();
    showNew=true;
    if(choice===-1)applyRows([r],row=>row.action="skip",false);
    else if(allow(r,choice))approve(r,choice,false);
  }
  function allow(r,k){
    if(r.status==="unsupported"||r.readerHold||r.brokenEdit||!r.choices[k]||(!exportable&&!session.b.signed))return false;
    if(k!==r.chosen&&!proofExtent(session,r))return false;
    try{
      const to=r.choices[k].to;
      guardedOutput(r,!!session.b.signed);
      return validTarget(session.b,r,to);
    }catch{return false}
  }
  function radio(set,r,value,label){
    const el=editionText("label","",""),input=document.createElement("input");
    input.type="radio";input.name="leaf"+r.index;input.value=String(value);
    input.checked=value===-1?r.action==="skip":r.action==="keep"&&r.chosen===value;
    input.onchange=()=>{if(input.checked)decide(r,value)};
    el.append(input,editionText("span","",label));set.append(el);
  }
  function revise(r){
    active=r.index;mode="all";resetSearch();editNote();
  }
  function article(r){
    const span=chosen(r),extent=proofExtent(session,r);
    const num=r.index+1;
    const section=editionText("section","leafCase","");
    section.dataset.proofRow=String(r.index);
    const head=editionText("div","leafLine","");
    const reason=r.strokes?r.reason:span?.tail?"split":r.manual?(r.type==="Text"?"pinned":"manual"):r.reason;
    const words=proofWords(session,r,span,extent);
    let title=words.title||(r.readerHold?"保留在旧稿":readingTitle(r,reason));
    const hasTarget=allow(r,r.chosen);
    const sameLine=!!words.old&&!!words.after&&words.old.word===words.after.word;
    if(r.byRule)title="已自动迁移";
    else if(!words.title&&r.status==="same"&&sameLine&&!r.manual&&
        !publicationAlerts.has(r)&&!contactDisputes.has(r)&&["选区换了页","已定位到新版"].includes(title))title=kindTitle(r)+(span.page===r.page?"原文相同":"移到第 "+(span.page+1)+" 页");
    const heading=editionText("h3","","");
    heading.id="leafHead"+r.index;heading.append(editionText("i","",String(num)),document.createTextNode(" "+title));
    section.setAttribute("aria-labelledby",heading.id);
    head.append(heading);
    if(r.author){
      const by=editionText("span","proofAuthor","批注人　"),author=editionText("bdi","",r.author);
      by.append(author);by.title=r.author;head.append(by);
    }
    section.append(head);
    const quotes=words.old&&!r.strokes&&!r.onPaper&&!visualMark(r);
    if(quotes){
      const quote=proofQuote(words.old,r.type,words.num);
      quote.prepend(editionText("small","proofSource","旧稿 "+(r.page+1)+" 页"));
      section.append(quote);
    }else{
      const label=kindTitle(r)+(r.pens?" · "+r.pens.length+" 个标记":"");
      section.append(editionText("p","proofPageRef","旧稿第 "+(r.page+1)+" 页　"+label));
    }
    const memo=editionText("p","leafMemo","");
    const edited=r.originalBody!==undefined&&r.originalBody!==r.body;
    if(r.body){
      memo.append(editionText("span","",edited?"已改笔记":"旧稿笔记"));
      const full=editionText("q","",r.body);full.dir="auto";
      if(r.body.length>190||r.body.split("\n").length>4){
        const brief=short(simplify(r.body),126);full.textContent=brief;
        const more=control("展开全文",()=>{
          const expanded=more.getAttribute("aria-expanded")==="true";
          full.textContent=expanded?brief:r.body;
          more.setAttribute("aria-expanded",String(!expanded));more.textContent=expanded?"展开全文":"收起";
        },"proofExpand");
        more.setAttribute("aria-expanded","false");memo.append(full,more);
      }else memo.append(full);
      section.append(memo);
    }
    let line=words.change;
    if(!span){
      line=r.status==="unsupported"||r.readerHold?"这条不能写入副本。原件和核对清单会保留记录。":
        r.choices.length?"新稿里有 "+r.choices.length+" 个候选位置。先比较原文，再选落点。":
        "还没找到对应位置。可以打开并排对读，在新稿里手动定位。";
    }else if(!line&&quotes&&words.after&&!sameLine&&!span.patch&&!span.pin){
      const fresh=proofQuote(words.after,r.type);
      fresh.classList.add("proofTarget");
      fresh.prepend(editionText("small","proofSource","新稿 "+rangePages(span)+" 页"));
      section.append(fresh);
    }else if(!line&&r.status!=="same"&&!r.byRule&&quotes&&words.old&&words.after&&
      words.old.left+words.old.word+words.old.right!==words.after.left+words.after.word+words.after.right){
      const fresh=proofQuote(words.after,r.type);
      fresh.classList.add("proofTarget");
      fresh.prepend(editionText("small","proofSource","新稿 "+rangePages(span)+" 页"));
      section.append(fresh);
    }
    if(!r.manual&&r.reason==="duplicate")line="新稿这里已有相同批注。再添加会保留两份。";
    if(r.readerHold||r.status==="unsupported"||r.brokenEdit)line="这条不能写入副本，请保留旧稿。";
    else if(r.readerLocked)line="这条批注受保护，不能修改笔记或位置。";
    else if(span?.tail)line="跨两页的标记会分开写，笔记只附在第一处。";
    else if(!r.manual&&publicationAlerts.has(r))line="页脚信息需要核对。请确认文稿和页码后再决定。";
    else if(!r.manual&&contactDisputes.has(r))line="新稿里有多处相同文字，请先对读上下文。";
    else if(!extent&&r.choices.length>1&&span&&!r.manual&&!r.byRule&&!line)line="不止一个候选位置，请先核对原句和页码。";
    else if(span&&!hasTarget&&exportable&&r.status!=="unsupported"&&!line)line="请到并排视图核对目标位置。";
    if(r.marginSource||r.rebuiltText||r.penPictures||r.pictureText)line="原标记含特殊外观或图章。请在并排视图查看能保留的部分。";
    if(r.replies?.length)line=(line?line+" ":"")+"附有 "+r.replies.length+" 条回复，可在并排视图阅读。";
    if(line){
      const explain=editionText("p","leafChange",line);
      if(words.value&&line===words.change){
        const pos=line.indexOf(words.value);
        explain.replaceChildren(document.createTextNode(line.slice(0,pos)),editionText("b","proofAmount",words.value),document.createTextNode(line.slice(pos+words.value.length)));
      }
      section.append(explain);
    }
    const cut=editionText("div","leafCut","");cut.id="proofCut"+r.index;cut.hidden=true;cut.setAttribute("aria-hidden","true");
    section.append(cut);
    const choices=editionText("fieldset","","");
    choices.append(editionText("legend","leafHidden","第 "+num+" 条"+kindTitle(r)+"的去向"));
    const special=r.marginSource||r.rebuiltText||r.penPictures||r.pictureText;
    const ambiguity=!r.manual&&!extent&&!r.byRule&&r.reason!=="duplicate"&&r.choices.length>1;
    const carry=hasTarget&&!special&&(!ambiguity||r.action==="keep");
    if(carry&&extent&&[extent.wide,extent.shorter].every(k=>allow(r,k))){
      radio(choices,r,extent.wide,"连同 "+extent.cue+" 标黄");
      radio(choices,r,extent.shorter,"只标原短语");
    }else if(carry){
      radio(choices,r,r.chosen,r.reason==="duplicate"&&!r.manual?"仍要添加":session.b.signed?"选入批注":r.strokes?"带走这组":"带到新稿");
    }else if(r.action==="keep"){
      choices.append(editionText("b","proofKept","已选入"));
    }
    if(!carry&&r.status!=="unsupported"&&!r.readerHold)
      choices.append(control(r.choices.length>1?"比较位置":!span?"选位置":"查看详情",()=>{
        leave("pair",r.index);
        if(!span&&!r.choices.length&&!r.strokes&&!r.readerLocked)$("findEmpty")?.click();
      },"proofPick"));
    radio(choices,r,-1,"仅留旧稿");
    const links=editionText("div","proofLinks","");
    if(!r.readerHold&&!r.readerLocked&&!r.strokes&&r.status!=="unsupported")
      links.append(control(r.body?"编辑笔记":"加笔记",()=>revise(r),"proofEdit"));
    if(carry||r.readerHold||r.status==="unsupported")
      links.append(control(r.replies?.length?"看回复":"对读",()=>leave("pair",r.index),"proofPair"));
    choices.append(links);section.append(choices);
    return section;
  }
  function sync(){
    if(!valid())return;
    const focused=root.contains(document.activeElement)?document.activeElement:null;
    const prior=focused?.type==="radio"?[focused.name,focused.value]:null;
    const groups=sheetGroups(rows),n=groups.findIndex(g=>g.includes(rowAt()));
    if(n<0)return;
    const first=groups[n][0],last=groups[n].at(-1);
    group=groups[n];
    const moved=lastRow&&!group.includes(lastRow);lastRow=rowAt();
    q("proofRange").textContent=groups.length===1?"共 "+rows.length+(rows.some(r=>r.strokes)?" 项":" 条批注"):"批注 "+(first.index+1)+(first!==last?"–"+(last.index+1):"")+" / "+rows.length;
    q("proofPrev").hidden=q("proofNext").hidden=groups.length===1;
    const button=(id,group)=>{q(id).disabled=!group;q(id).onclick=()=>jump(group?.[0])};
    button("proofPrev",groups[n-1]);button("proofNext",groups[n+1]);
    const pending=rows.filter(r=>!r.action);
    const next=pending.find(r=>r.index>last.index)||pending.find(r=>r.index<first.index);
    q("proofPending").hidden=groups.length===1;
    q("proofPending").disabled=!next;
    q("proofPending").onclick=()=>jump(next);
    q("proofUndo").disabled=!log.length;
    list.replaceChildren(...group.map(article));
    if(prior)list.querySelector('input[name="'+prior[0]+'"][value="'+prior[1]+'"]')?.focus({preventScroll:true});
    if(moved)root.scrollTop=0;
    const auto=rows.filter(r=>r.byRule).length;
    picked=rows.filter(r=>r.action==="keep").length;
    const unit=rows.some(r=>r.strokes)?" 项":" 条";
    counter.textContent=(picked?"已选 "+picked+unit+"。":"")+(pending.length?(picked?"另有 "+pending.length+unit+"待定。":"只写入选中的批注。"):picked?"正文不变。":"全部留在旧稿。");
    const msg=[$("alerts").hidden?"":$("alerts").textContent,auto?"已自动迁移 "+auto+unit+"，请抽查关键位置。":
      $("autoSafe").checked&&!session.isDemo&&!picked&&!log.length?"没有可自动迁移的批注，请逐条核对。":""].filter(Boolean).join(" ");
    notice.hidden=!msg;notice.textContent=msg;
    if(!exportable){
      q("leafDeck").textContent=session.b.signed?"哪些批注要单独导出？":"核对旧稿批注";
      q("proofIntro").textContent=session.b.signed?"新稿含签名标记，仅可另存独立批注。":"当前文件不能直接写入，可导出核对记录。";
    }
    const batch=visibleBatch();
    q("proofBatch").hidden=!batch.length||!exportable;
    q("proofBatch").textContent="批量确认 "+batch.length+unit;
    q("proofAuto").hidden=!auto;q("proofAuto").textContent="抽查自动迁移 "+auto+unit;
    q("leafOwn").textContent=session.isDemo?"用自己的 PDF":"换文件";
    renderer.show(group,showNew);showNew=false;
  }
  for(const button of root.querySelectorAll("[data-proof-view]")){
    const layout=button.dataset.proofView;
    if(layout!=="leaf")button.onclick=()=>leave(layout);
  }
  q("proofBack").onclick=()=>{root.scrollTop=0;q("leafDeck").focus({preventScroll:true})};
  q("leafDeck").tabIndex=-1;
  q("proofName").onclick=()=>{
    const entry=(tag,book)=>'<h3>'+tag+' · '+book.count+' 页</h3><p style="overflow-wrap:anywhere"><bdi>'+esc(book.file.name)+'</bdi></p>';
    modal("正在核对的文件",entry("旧稿",session.a)+entry("新稿",session.b)+"<p>文件只在当前浏览器处理。下载会另存一份副本。</p>",[["继续核对",closeModal,"primary"]]);
  };
  q("leafOwn").onclick=()=>{$("restart").click()};
  q("proofUndo").onclick=()=>{$("undo").click()};
  q("proofBatch").onclick=()=>{$("batch").click()};
  q("proofExport").onclick=exportOptions;
  q("proofAuto").onclick=()=>{leave("pair");if(mode!=="automatic")$("reviewAuto").click()};
  q("proofAll").onclick=()=>{
    leave("pair");resetSearch();mode="all";paint();
    if(compactSidebar())openSide();else $("listSearch").focus();
  };
  output.onclick=()=>{
    if(!valid()||exporting||output.disabled)return;
    const bytes=renderer.ready();
    if(bytes&&exportable)finishPDF(bytes);
    else exportOptions();
  };
  root.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches("input,textarea,select"))return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();q(e.key==="ArrowLeft"?"proofPrev":"proofNext").click()}
    if(e.key==="/"){e.preventDefault();q("proofAll").click()}
  });
  root.addEventListener("cancel",e=>{e.preventDefault();leave(studyLayout)});
  root.addEventListener("close",close);
  mode="all";resetSearch();paint();
  root.showModal();
  try{sync()}catch(error){close();throw error}
  q("leafDeck").focus({preventScroll:true});
  return {root,sync,close};
}
