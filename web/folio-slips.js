// A reading desk for pending highlights. It only sees the two books that
// are already open. Searching, matching and automatic decisions are frozen.
const cutScreens=new WeakMap();
function proofWindow(book,span){
  const p=book.pages[span.page],i=p?.offsets?.[span.start],t=p?.offsets?.[span.end];
  if(!Number.isInteger(i)||!Number.isInteger(t)||i<0||i>=t||t>p.raw.length||
    span.start<0||span.end>p.text.length||span.start>=span.end||t-i>680||
    p.dynamic||p.rotation||uncertainAt(p,span))return;
  let j=t;
  while(j>i&&/[ \t\n]/.test(p.raw[j-1]))j--;
  if(j<=i)return;
  return [p.raw.slice(Math.max(0,i-156),i),p.raw.slice(i,j),p.raw.slice(j,j+156)];
}
function cutPending(r){
  return !r.action&&originalCandidate(r)&&r.type==="Highlight"&&r.anchored&&
    ["review","changed"].includes(r.status)&&!r.patch&&!r.issue&&!r.strokes&&!r.replyTo&&
    !r.replies?.length&&!r.components&&!r.brokenEdit&&!r.invalidTargets&&
    matchesMode(r)&&[r.from,chosen(r)].every(x=>x&&!x.parts&&!x.tail&&!x.pin&&x.end>x.start);
}
function mismatchHint(label){
  return label==="short"?"页边可核对的文字较短":"拼写或断行还需核对";
}
function cutDeskRows(book){
  if(!book||book!==project||book.a.count+book.b.count>1200||book.readOnly||
    book.b.failed.length||book.b.signed||book.b.outputUnavailable)return [];
  const reserved=new Set(),duplicates=new Set();
  for(const r of book.rows){
    if(r.type!=="Highlight"||!chosen(r)||r.action==="drop")continue;
    const pos=spanKey(chosen(r));
    if(reserved.has(pos))duplicates.add(pos);
    reserved.add(pos);
  }
  const items=[];
  for(const r of book.rows){
    if(!cutPending(r))continue;
    const x=r.from,y=chosen(r),key=spanKey(x)+"|"+spanKey(y);
    let memo=cutScreens.get(r);
    if(!memo||memo.key!==key||memo.first!==r.choices[0]){
      const words=shownBreak(r);
      memo={key,first:r.choices[0],words};cutScreens.set(r,memo);
      if(words.length!==2)continue;
      const u=proofWindow(book.a,x),v=proofWindow(book.b,y);
      if(!u||!v||u[1]!==clipText(book.a,x)||v[1]!==clipText(book.b,y))continue;
      const [label,al,bl,ar,br]=slipEngine(...u,...v);
      Object.assign(memo,{u,v,label,al,bl,ar,br});
    }
    if(!memo.u)continue;
    const heading=r.changedHeading||wrapAlert(book.a,r,book.b,y);
    // A reading hint is not evidence that the old note still applies.
    // Leave edits, competing locations, heading changes and collisions
    // for the full two-page view, with no selectable control here.
    const why=heading?"附近标题不同":
      r.choices.length!==1?"有多个候选位置":
      duplicates.has(spanKey(y))?"另有批注指向这里":
      memo.label==="both"?"前后文都有改动":
      memo.label==="before"?"前文有改动":
      memo.label==="after"?"后文有改动":
      memo.label==="selection"?"选区文字有改动":
      memo.label!=="same"?mismatchHint(memo.label):
      !["scope","surrounding","slot"].includes(r.reason)||
        !["quote","anchors","split_witness"].includes(r.choices[0].evidence)||
        Math.abs(x.page-y.page)>1||!similarPaper(book.a.pages[x.page],book.b.pages[y.page])||
        r.risks.some(x=>!["scope","surrounding","revision"].includes(x))||
        !wrapSource(book.a,r,book.b)||!validTarget(book.b,r,y)||
        book.b.inkStamps.has(y.page)||book.b.existing.some(m=>m.page===y.page)||
        excerptChange(r)?"请核对原页":
      !sharedOwner(book.a,x,book.b,y)?"文字相近，需核对所在章节":"";
    items.push({r,key,first:r.choices[0],memo,why,heading:Array.isArray(heading)?heading:null});
  }
  return items;
}

function cutLine(item,i){
  const {r,memo:m,why}=item;
  const position=(x,y)=>'<div class="slipCopy">'+highlightDiff(x,y).slice(0,2).map((v,j)=>
    '<div><span>'+(j?"新":"旧")+'</span><bdi>'+v+'</bdi></div>').join("")+'</div>';
  const selected=m.label==="same"||m.u[1]===m.v[1]?'<p class="slipQuote"><bdi>'+esc(m.v[1].replace(/-\n/g,"-↵"))+'</bdi></p>':
    position(m.u[1].replace(/-\n/g,"-↵"),m.v[1].replace(/-\n/g,"-↵"));
  const extra=(item.heading?position(...item.heading):"")+
    (m.al&&m.bl?position(m.al,m.bl):"")+(m.ar&&m.br?position(m.ar,m.br):"");
  const index=String(r.index+1).padStart(2,"0");
  const mark=why?'<span class="slipId">'+index+'</span>':
    '<label class="slipId"><input class="slipPick" data-slip="'+i+'" type="checkbox" aria-label="保留第 '+(r.index+1)+' 条">'+index+'</label>';
  return '<li class="slipItem">'+mark+'<div class="slipBody">'+
    '<div class="slipHead"><span dir="ltr" lang="en">'+esc(m.words[0])+' → '+esc(m.words[1])+'</span>'+
    '<small>第 '+(r.from.page+1)+' → '+(chosen(r).page+1)+' 页</small></div>'+
    selected+(r.body?'<p class="slipNote">笔记　<bdi>'+esc(r.body)+'</bdi></p>':"")+
    (why?'<p class="slipCue">'+esc(why)+'</p>':"")+extra+
    '<button type="button" data-slip-open="'+i+'" aria-label="单独核对第 '+(r.index+1)+' 条">单独核对 →</button>'+
    '</div></li>';
}

function openCutDesk(start=0){
  const book=project,rows=cutDeskRows(book);
  if(!rows.length)return;
  const per=6,here=rows.slice(start,start+per);
  if(!here.length)return;
  const count=here.filter(t=>!t.why).length;
  const pager=rows.length<=per?"":'<div class="slipPager">'+
    '<button type="button" id="slipPrev" '+(start?"":"disabled")+'>上一页</button><span>'+
    (start+1)+'–'+(start+here.length)+' / '+rows.length+
    '</span><button type="button" id="slipNext" '+(start+per<rows.length?"":"disabled")+'>下一页</button></div>';
  const pick=!count?"":'<label class="slipSelect"><input type="checkbox" id="slipAll">'+
    '选中这页可勾选的 '+count+' 条</label>';
  const note=count?"可勾选条目在拼合断词后，选区及前后各 72 个字符一致。请读过笔记再选。":
    "本页需逐条核对。请留意高亮附近的变化。";
  const body='<p class="slipLead">↵ 表示原文换行。'+note+'</p>'+
    '<ol class="slipList">'+here.map(cutLine).join("")+'</ol>'+pick+pager;
  function inspect(n){
    const row=here[n].r;
    if(project!==book||book.rows[row.index]!==row)return;
    closeModal();setView("text");navigate(row.index);
    $("focus").focus({preventScroll:true});
  }
  function apply(){
    if(!project||project!==book||exporting||abort)return;
    const selected=boxes.filter(el=>el.checked).map(el=>here[Number(el.dataset.slip)]);
    const now=cutDeskRows(book);
    if(!selected.length||selected.some(item=>!item||item.why||!now.some(t=>
       t.r===item.r&&!t.why&&t.first===item.first&&t.key===item.key)))return;
    closeModal();closeSide();
    const picked=selected.map(t=>t.r);
    applyRows(picked,r=>r.action="keep",picked.includes(rowAt()));
    toast("已确认 "+picked.length+" 条。可一次撤销。");
  }
  const actions=[["取消",closeModal,"soft","slipExit"]];
  if(count)actions.push(["确认所选",apply,"primary","slipSave"]);
  modal("断词校对 · "+rows.length+" 条",body,actions,"slipDesk");
  const boxes=[...$("modalContent").querySelectorAll(".slipPick")];
  const jumps=[...$("modalContent").querySelectorAll("[data-slip-open]")];
  const all=$("slipAll"),save=$("slipSave");
  function refresh(){
    const n=boxes.filter(el=>el.checked).length;
    if(save){
      save.disabled=!n;save.textContent=n?"确认所选 "+n+" 条":"确认所选";
      all.indeterminate=n>0&&n<count;all.checked=n===count;
    }
    for(const el of jumps)el.disabled=!!n;
    if($("slipNext")){
      $("slipPrev").disabled=!!n||!start;
      $("slipNext").disabled=!!n||start+per>=rows.length;
    }
  }
  if(all)all.onchange=()=>{for(const el of boxes)el.checked=all.checked;refresh()};
  boxes.forEach(el=>el.onchange=refresh);
  jumps.forEach(el=>el.onclick=()=>inspect(Number(el.dataset.slipOpen)));
  if($("slipNext")){
    $("slipPrev").onclick=()=>openCutDesk(start-per);
    $("slipNext").onclick=()=>openCutDesk(start+per);
  }
  refresh();
  $("modalHeading").tabIndex=-1;
  $("modalHeading").focus({preventScroll:true});
}
function showCutDesk(catalog,current){
  const box=$("slipLaunch");
  box.replaceChildren();box.hidden=true;
  if(current!=="wrap"||!catalog.some(v=>v.words.length===2&&cutPending(v.r)))return;
  const available=cutDeskRows(project);
  if(!available.length)return;
  const control=document.createElement("button");
  control.type="button";control.id="openCutDesk";
  control.textContent="并排核对 "+available.length+" 条待办 →";
  control.onclick=()=>openCutDesk();
  box.append(control);box.hidden=false;
}
