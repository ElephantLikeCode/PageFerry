// A human review action. Reading adjacent changes must never promote a
// suggestion to "same" or change which results are eligible for automatic transfer.
const reviewReasons=new Set(["form_edit","sentence","slot","surrounding","addition","typography","heading_change","scope"]);
function cardRows(grouped){
  if(!project||mode==="done"||mode==="automatic"||project.a.failed.length||project.b.failed.length)return [];
  grouped??=new Set(availableNames().flatMap(g=>g.matches.map(t=>t.row)));
  const sourcePage=new Map(),targetPage=new Map();
  const locate=(index,from,to)=>{
    if(index.has(from)&&index.get(from)!==to)index.set(from,-1);
    else index.set(from,to);
  };
  const seen=new Set(),conflict=new Set();
  for(const r of project.rows){
    // Only a veto. An already verified passage on a different page
    // can be legitimate (reflow), but that deserves a full-page check.
    // Include the original evidence even if its note has been skipped.
    const y=r.choices[0]?.to,x=r.from;
    if(x&&y&&r.status==="same"&&r.batch&&!r.manual&&!r.patch&&r.choices[0].exact&&
       !x.tail&&!y.tail&&!x.parts&&!y.parts){
      locate(sourcePage,x.page,y.page);locate(targetPage,y.page,x.page);
    }
    if(!chosen(r))continue;
    const key=spanKey(chosen(r));
    if(seen.has(key))conflict.add(key);
    seen.add(key);
  }
  const canCompare=(book,s)=>{
    if(!checkSpan(book,s)||s.tail||s.parts||s.pin||s.end-s.start>310)return false;
    const p=book.pages[s.page];
    const raw=p.raw.slice(p.offsets[s.start],p.offsets[s.end]);
    return !p.dynamic&&!uncertainAt(p,s)&&raw.length<=490&&raw.trim()!=="";
  };
  return project.rows.filter(r=>{
    if(grouped.has(r)||r.action||r.manual||r.strokes||r.components||r.patch||r.byRule||
       r.issue||r.brokenEdit||r.replies?.length||r.replyTo||
       !SUPPORTED.includes(r.type)||r.batch||r.body?.length>160||r.author?.length>72||
       (r.status!=="review"&&r.status!=="changed")||!reviewReasons.has(r.reason)||
       (r.choices.length!==1&&!(r.reason==="form_edit"&&r.choices[0]?.evidence==="edited_box"))||
       !r.preselect||r.chosen!==0||!matchesMode(r))return false;
    if(r.risks.some(k=>!reviewReasons.has(k)&&!(k==="revision"&&r.status==="changed")))return false;
    const s=chosen(r);
    if(!canCompare(project.a,r.from)||!canCompare(project.b,s)||conflict.has(spanKey(s)))return false;
    if((sourcePage.has(r.from.page)&&sourcePage.get(r.from.page)!==s.page)||
       (targetPage.has(s.page)&&targetPage.get(s.page)!==r.from.page))return false;
    if(r.reason==="scope"&&(!headingText(project.a,r.from,r.label)||
       !headingText(project.b,s,r.choices[0].label)))return false;
    return true;
  });
}
function updateCardEntry(auto){
  const grouped=updateNameEntry();
  const count=cardRows(grouped).length;
  const show=count>1;
  const c=$("cardPrompt"),btn=$("cardReview");
  const target=auto?$("autoButtons"):c;
  if(btn.parentElement!==target)target.prepend(btn);
  c.hidden=!show||!!auto;
  btn.hidden=!show;
  if(!show)return;
  btn.textContent="多条对照 · "+count;
  btn.setAttribute("aria-label","并排核对"+count+"条待办");
  btn.onclick=()=>openCards(cardRows());
}
function cardBody(row){
  const [was,now,signals]=annotatedDiff(row);
  const s=chosen(row);
  const titles=row.changedHeading||(row.reason==="form_edit"?[
    describe(project.a.pages[row.from.page],0,project.a.pages[row.from.page].lines[1]),
    describe(project.b.pages[s.page],0,project.b.pages[s.page].lines[1])]:[
    headingText(project.a,row.from,row.label),headingText(project.b,s,row.choices[0].label)]);
  const cue=[];
  if(row.reason==="form_edit")cue.push("同页改写");
  if(row.reason==="scope"||row.reason==="heading_change")cue.push("核对所属小节");
  if(signals.includes("condition"))cue.push("限制条件");
  if(signals.some(x=>["time","amount","unit"].includes(x)))cue.push("数字或单位");
  const why=cue.join("、")||({slot:"原句有改动",sentence:"句子有改动",addition:"新增说明",
    typography:"字形或大小写有变",surrounding:"前后文有变"})[row.reason]||"请核对";
  const phrase=(book,span,html)=>{
    if(row.changedHeading||row.frame&&row.choices[0]?.frame)return html;
    const p=book.pages[span.page],i=p.offsets[span.start],j=p.offsets[span.end];
    const width=/\p{Script=Han}/u.test(p.raw.slice(i,j+12))?15:33;
    const before=p.raw.slice(Math.max(0,i-100),i),after=p.raw.slice(j,j+100);
    const clause=before.split(/[。？！\n]/u).at(-1),tail=after.match(/^[^。？！\n]*[。？！]?/u)[0];
    const shortLine=clause.trim().length>=6&&clause.length<=width;
    const prev=shortLine?clause:Array.from(before).slice(-width).join("");
    const next=tail.trim()?Array.from(tail).slice(0,width).join(""):Array.from(after).slice(0,width).join("");
    const start=!shortLine&&i>prev.length,end=tail.trim()?tail.length>next.length:p.raw.length-j>next.length;
    const left=start?prev.replace(/^[A-Za-z0-9]{1,15}\s+/u,""):prev;
    const right=end?next.replace(/\s+[A-Za-z0-9]{1,14}$/u,""):next;
    const separate=/[a-zA-Z0-9.?!]$/u.test(p.raw.slice(i,j).trimEnd())&&/^[A-Za-z0-9]/u.test(next);
    return '<span class="cardHalo">'+(start?"…":"")+esc(left)+'</span><u>'+html+
      '</u><span class="cardHalo">'+(separate?" ":"")+esc(right)+(end?"…":"")+"</span>";
  };
  const column=(isNew,t)=>'<div class="cardCopy '+(isNew?"afterText":"beforeText")+'">'+
    '<span class="cardFolio">'+(isNew?"新版 第 "+(s.page+1):"旧版 第 "+(row.page+1))+" 页</span>"+
    (((row.reason==="scope"&&!row.changedHeading&&titles[t]&&titles[0]!==titles[1])||row.reason==="form_edit")?'<bdi class="cardTitle">'+esc(titles[t])+'</bdi>':"")+
    '<bdi class="cardQuote">'+phrase(isNew?project.b:project.a,isNew?s:row.from,isNew?now:was)+'</bdi></div>';
  const note=[row.author,row.body].filter(Boolean).join("　");
  return '<section class="cardPair" role="group" aria-label="第 '+(row.index+1)+' 条">'+
    '<div class="cardLine"><label><input type="checkbox" data-card-id="'+row.index+'" aria-label="选中第 '+(row.index+1)+' 条">第 '+(row.index+1)+' 条</label>'+
    '<span>'+esc(why)+'</span><button type="button" class="textLink" data-card-jump="'+row.index+'">'+(row.choices.length>1?"其他位置":"看原页")+'</button></div>'+
    '<div class="cardText">'+column(false,0)+column(true,1)+'</div>'+
    (note?'<div class="cardNote"><span>'+esc(localizedKind[row.type]||row.type)+'</span> <bdi>'+esc(note)+'</bdi></div>':"")+
    '</section>';
}
function openCards(rows){
  if(!rows.length)return;
  const origin=project;
  const size=matchMedia("(max-width:680px)").matches?3:5;
  let start=0;
  closeSide();
  modal("多条对照",'<p id="cardIntro">勾选要保留的批注，未选的仍在待办。滚动到本组末尾可全选。</p><div id="cardPairs"></div>',
    [["上一组",()=>turn(-1),"quiet","cardsBack"],["下一组",()=>turn(1),"quiet","cardsForward"],
     ["选中本组",toggle,"soft","cardsAll"],["保留选中",keep,"primary","cardsKeep"]],"proofTable");
  const host=$("cardPairs");
  const panel=$("modalContent");
  const list=()=>Array.from(host.querySelectorAll("[data-card-id]"));
  const selected=()=>list().filter(box=>box.checked);
  const pages=()=>rows.slice(start,start+size).filter(r=>!r.action);
  const enabled=i=>i>=0&&i<rows.length&&rows.slice(i,i+size).some(r=>!r.action);
  function find(step){
    for(let i=start+step*size;i>=0&&i<rows.length;i+=step*size)if(enabled(i))return i;
    return -1;
  }
  function changed(){
    const n=selected().length;
    for(const el of list())el.closest("section").classList.toggle("taking",el.checked);
    $("cardsBack").disabled=n>0||find(-1)<0;
    $("cardsForward").disabled=n>0||find(1)<0;
    $("cardsKeep").disabled=!n;
    setText("cardsKeep",n?"保留 "+n+" 条":"保留选中");
    setText("cardsAll",n?"取消勾选":"选中本组");
    $("cardsAll").disabled=!n&&host.dataset.read!=="yes";
    for(const btn of host.querySelectorAll("[data-card-jump]"))btn.disabled=!!n;
  }
  function seen(){
    if(!host.isConnected||!$("modal").open||host.dataset.read==="yes")return;
    if(panel.scrollHeight-panel.clientHeight-panel.scrollTop<4){
      host.dataset.read="yes";
      changed();
      $("cardsAll").title="";
    }
  }
  function render(){
    const label="多条对照　"+(Math.floor(start/size)+1)+" / "+Math.ceil(rows.length/size);
    setText("modalHeading",label);
    host.innerHTML=pages().map(cardBody).join("");
    panel.scrollTop=0;
    host.dataset.read="no";
    $("cardsAll").title="滚动查看本组末尾后可用";
    changed();seen();
  }
  function toggle(){
    const mark=!selected().length;
    if(mark&&host.dataset.read!=="yes")return;
    for(const el of list())el.checked=mark;
    changed();
  }
  function turn(dir){
    if(selected().length)return;
    const page=find(dir);
    if(page>=0){start=page;render()}
  }
  function keep(){
    if(project!==origin||!host.isConnected||!$("modal").open)return;
    const chosenNow=new Set(selected().map(b=>Number(b.dataset.cardId)));
    const ok=new Set(cardRows()),batch=pages().filter(r=>ok.has(r)&&chosenNow.has(r.index));
    if(!batch.length||batch.length!==chosenNow.size)return;
    const more=find(1);
    applyRows(batch,r=>r.action="keep");
    if(more<0){closeModal();return}
    start=more;
    render();
  }
  host.onchange=changed;
  panel.addEventListener("scroll",seen,{passive:true});
  const cleanup=()=>{panel.removeEventListener("scroll",seen);window.removeEventListener("resize",seen)};
  $("modal").addEventListener("close",cleanup,{once:true});
  window.addEventListener("resize",seen);
  host.onclick=e=>{
    const link=e.target.closest("[data-card-jump]");
    if(!link||selected().length)return;
    closeModal();resetSearch();mode="open";setView("passage");navigate(Number(link.dataset.cardJump));
    $("focus").focus({preventScroll:true});
  };
  render();
}
