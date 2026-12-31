// Role comparison is opt-in. Preserve candidate order and by-rule state.
// Only show pairs the reader can check against the existing PDF choices.
const chapterRisks=new Set(["collision","claimed","scope","tie","surrounding",
  "reused","slot","parallel_quote","nearby_prose","review_context"]);
function chapterAddress(book,x){
  if(!x||x.pin||x.patch||x.parts||x.tail||!checkSpan(book,x))return;
  const page=book.pages[x.page];
  if(!page?.lines?.length||!page.offsets||!page.raw||page.rotation||page.dynamic)return;
  const start=page.lines.findLastIndex(k=>k<=x.start);
  const end=page.lines.findLastIndex(k=>k<x.end);
  if(start<0||end<start||end>start+9)return;
  return [x.page,start,end];
}
function chapterEntry(r){
  if(!r||r.type!=="Highlight"||r.action||r.manual||r.byRule||r.invalidTargets||
     r.status!=="review"||!r.from||r.readerHold||r.readerLocked||
     r.strokes||r.components||r.patch||!Array.isArray(r.choices)||
     r.choices.length<1||r.choices.length>12||
     r.choices.some(c=>!c?.to||!c.exact||!["quote","block"].includes(c.evidence)))return;
  const docs=[project.a,...r.choices.map(()=>project.b)];
  const pos=[r.from,...r.choices.map(c=>c.to)];
  const addresses=pos.map((t,i)=>chapterAddress(docs[i],t));
  if(!addresses.every(Boolean))return;
  const left=chapterBook(project.a),right=chapterBook(project.b);
  if(!left||!right)return;
  const place=chapterAt(project.a,r.from,addresses[0][1]);
  if(!place?.number||place.part==="interrupted"||partAt(project.a,r.from)!==place.part)return;
  const words=pos.map((x,i)=>originExcerpt(docs[i],x));
  if(!words.every(Boolean))return;
  const result=Array.from(chapterReader.pairByChapter(left,right,addresses,words));
  if(result.length!==4||!Number.isInteger(result[0]))return;
  const [index,before,after,group]=result;
  const to=r.choices[index]?.to;
  if(!to||reviewMove(project.a,r.from,project.b,to)||partAt(project.b,to)!==place.part)return;
  const next=chapterAt(project.b,to,addresses[index+1][1]);
  if(!next?.titles.length||next.part!==place.part||next.number!==place.number)return;
  const numbers=followingMeasure(words[0][2],words[index+1][2]);
  const safe=!!group&&numbers.length!==4&&!r.risks?.some(v=>!chapterRisks.has(v));
  return {r,place,next,before,after,words:[words[0],words[index+1]],to,index,safe,
          others:pos.slice(1).filter((t,i)=>i!==index).map(t=>t.page+1)};
}
function chapterPlan(){
  if(!project||project.b?.signed||project.b?.outputUnavailable||project.rows.length>4000)return [];
  const candidates=project.rows.map(chapterEntry).filter(Boolean);
  if(!candidates.length)return [];
  const rows=new Set(candidates.map(t=>t.r));
  const sources=[],destinations=[];
  const region=t=>[t.page,t.start,t.end];
  for(const item of candidates){
    sources.push(region(item.r.from));
    destinations.push(region(item.to));
  }
  for(const r of project.rows){
    if(rows.has(r)||r.action==="skip"||r.type!=="Highlight")continue;
    const src=r.from;
    if(checkSpan(project.a,src))sources.push(region(src));
    if(r.action==="keep"){
      const mark=chosen(r);
      if(!checkSpan(project.b,mark)||mark.patch||mark.pin||mark.parts||mark.tail)return [];
      destinations.push(region(mark));
    }
  }
  const old=chapterReader.overlappingClaims(sources);
  const now=chapterReader.overlappingClaims(destinations);
  if(old.length!==sources.length||now.length!==destinations.length)return [];
  return candidates.filter((v,i)=>old[i]===0&&now[i]===0);
}
function inviteChapters(filter){
  const slot=$("chapterInvite");slot.replaceChildren();slot.hidden=true;
  if(filter!=="all"&&filter!=="origins")return;
  const entries=chapterPlan();
  if(!entries.length)return;
  const head=document.createElement("button");
  head.id="chapterOpen";head.type="button";head.className="textLink";
  head.textContent="按原章节核对 "+entries.length+" 条";
  head.onclick=()=>openChapters(filter);
  const caption=document.createElement("span");
  caption.textContent="审稿意见与作者回复分开看";
  slot.append(head,caption);slot.hidden=false;
}
function returnToIndex(filter){
  openOverview();
  if(filter==="origins")$("indexFilters").querySelector('[data-slice="origins"]')?.click();
  $("chapterOpen")?.focus();
}

function chapterParagraph(parts){
  let before=Array.from(parts[0].trimStart()).slice(-74).join("");
  let after=Array.from(parts[2].trimEnd()).slice(0,92).join("");
  if(before.length<parts[0].trimStart().length)before=before.replace(/^[a-z]{1,15}\s+/i,"");
  if(after.length<parts[2].trimEnd().length)after=after.replace(/\s+[a-z]{1,15}$/i,"");
  return '<p dir="auto">'+(before.length<parts[0].trimStart().length?"…":"")+esc(before)+
    '<mark>'+esc(parts[1])+'</mark>'+esc(after)+(after.length<parts[2].trimEnd().length?"…":"")+'</p>';
}
function chapterDetails(e){
  return e.words.map((v,k)=>{
    const slot=k?e.next:e.place;
    const titles=slot.titles.map(t=>'<bdi dir="auto">'+esc(t[2])+'</bdi>').join(" / ");
    return '<section><h4>'+(k?"新版 · 第 "+(e.to.page+1):"旧版 · 第 "+(e.r.from.page+1))+' 页</h4>'+
      '<small>'+titles+'</small>'+chapterParagraph(v)+'</section>';
  }).join("");
}
function chapterArticle(e){
  const {r,to,place}=e;
  const tally=e.others.length? "相同选区也在第 "+[...new Set(e.others)].join("、")+" 页":"";
  const label=place.part==="report"?"审稿意见":"作者回复";
  const opt=e.safe?'<input type="checkbox" data-select="'+r.index+'" aria-label="选择第 '+(r.index+1)+' 条">':"";
  const body=r.body?'<p class="chapterMemo"><bdi dir="auto">'+esc(short(r.body,160))+'</bdi></p>':"";
  return '<article class="chapterItem"><div class="chapterLead">'+opt+
    '<b>'+label+' · 审稿人 '+esc(place.number)+'</b><span>第 '+(r.from.page+1)+' 页 → 第 '+(to.page+1)+' 页</span></div>'+
    '<p class="chapterText" dir="auto">'+esc(short(e.words[0][1],130))+'</p>'+body+
    '<div class="chapterTools"><span>'+(e.safe?esc(tally):"请单独核对这一条")+'</span>'+
    '<button type="button" class="textLink" data-show="'+r.index+'" aria-controls="chapterDetail'+r.index+'" aria-expanded="false">对读前后文</button>'+
    '<button type="button" class="textLink" data-open="'+r.index+'">回到批注 '+(r.index+1)+'</button></div>'+
    '<div class="chapterDetail" id="chapterDetail'+r.index+'" hidden></div></article>';
}
function openChapters(filter="all"){
  const list=chapterPlan();
  if(!list.length){returnToIndex(filter);return}
  const session=project,per=12,selectedIds=new Set();
  const pending=project.rows.filter(r=>!r.action&&r.status!=="unsupported").length;
  const intro=pending>list.length?"还有 "+(pending-list.length)+" 条待办留在原列表。":"";
  const selectable=list.some(e=>e.safe);
  let offset=0;
  const update=()=>{
    const selected=$("chapterRows").querySelectorAll("input:checked");
    const all=$("chapterRows").querySelectorAll("input");
    $("chapterToggle").hidden=!all.length;
    $("chapterToggle").textContent=all.length===selected.length?"取消本页勾选":"选中本页 "+all.length+" 条";
    $("chapterSave").textContent="确认所选 "+selectedIds.size+" 条";
    $("chapterSave").disabled=!selectedIds.size;
    $("chapterSave").hidden=!selectable;
  };
  const commit=()=>{
    if(session!==project||exporting)return;
    const checked=Array.from(selectedIds);
    if(!checked.length)return;
    const current=chapterPlan();
    const batch=new Map();
    for(const id of checked){
      const seen=list.find(e=>e.r.index===id&&e.safe);
      const valid=current.find(e=>e.r===seen?.r&&e.safe&&e.index===seen.index&&e.to===seen.to);
      if(!valid){openChapters(filter);toast("位置有变，请重新核对。");return}
      batch.set(valid.r,valid.index);
    }
    if(batch.size!==checked.length)return;
    closeModal();resetSearch();mode="open";
    applyRows([...batch.keys()],r=>{r.chosen=batch.get(r);r.action="keep"});
    toast("已确认 "+batch.size+" 条。可以整批撤销。");
  };
  modal("按原章节核对",
    '<p class="chapterIntro">'+(selectable?"对读笔记，把意见和回信分别留在原来的栏目。":"请逐条查看新版位置，前后文还需要核对。")+intro+'</p>'+
    '<div class="chapterLine"><span id="chapterRange"></span><button type="button" id="chapterToggle" class="textLink"></button></div>'+
    '<div id="chapterRows"></div><div id="chapterPages"></div>'+
    '<p class="chapterFoot">同一栏目里只有一处匹配。审稿人编号相同也可能换人，重要的数字和结论请再看原页。</p>',
    [["返回总览",()=>returnToIndex(filter),"soft","chapterBack"],["确认所选 0 条",commit,"primary","chapterSave"]],"chapterDesk");
  const draw=()=>{
    const part=list.slice(offset,offset+per);
    put("chapterRows",part.map(chapterArticle).join(""));
    for(const box of $("chapterRows").querySelectorAll("input"))box.checked=selectedIds.has(Number(box.dataset.select));
    setText("chapterRange",list.length<=per?"共 "+list.length+" 条":(offset+1)+" – "+(offset+part.length)+" / "+list.length);
    put("chapterPages",list.length<=per?"":'<button class="soft" id="chapterPrev">上一页</button><button class="soft" id="chapterNext">下一页</button>');
    if($("chapterPrev")){
      for(const [id,step]of [["chapterPrev",-per],["chapterNext",per]]){
        const b=$(id);
        b.disabled=offset+step<0||offset+step>=list.length;
        b.onclick=()=>{offset+=step;draw();$("modalX").focus({preventScroll:true})};
      }
    }
    $("modalContent").scrollTop=0;update();
  };
  $("chapterToggle").onclick=()=>{
    const enable=!!$("chapterRows").querySelector("input:not(:checked)");
    for(const box of $("chapterRows").querySelectorAll("input")){
      const id=Number(box.dataset.select);
      if(enable)selectedIds.add(id);else selectedIds.delete(id);
      box.checked=enable;
    }
    update();
  };
  $("chapterRows").onchange=ev=>{
    const id=Number(ev.target.dataset.select);
    if(ev.target.checked)selectedIds.add(id);else selectedIds.delete(id);
    update();
  };
  $("chapterRows").onclick=ev=>{
    const b=ev.target.closest("button");
    if(!b||session!==project)return;
    const id=Number(b.dataset.show??b.dataset.open);
    const e=list.find(v=>v.r.index===id);
    if(!e)return;
    if(b.hasAttribute("data-open")){
      if(originHint(e.r))originVisits.add(e.r);
      closeModal();resetSearch();mode="all";setView("text");navigate(id);
      $("focus").focus({preventScroll:true});return;
    }
    const target=$("chapterDetail"+id);
    if(!target)return;
    target.hidden=!target.hidden;
    if(!target.hidden){
      put(target.id,chapterDetails(e));
      target.scrollIntoView({block:"nearest"});
    }
    b.setAttribute("aria-expanded",String(!target.hidden));
    b.textContent=target.hidden?"对读前后文":"返回列表";
  };
  draw();
}

// This three-note demonstration is available entirely offline.
async function chapterExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#chapters")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const files=CHAPTER_FILES.map((s,i)=>new File([from64(s)],
      i?"港湾来信 · 修订版.pdf":"港湾来信 · 初稿.pdf",{type:"application/pdf"}));
    await begin(files[0],files[1],true);
    if(project?.isDemo&&project.rows.length===3&&!dirty){
      carryReady();openChapters();
    }
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#chapters")window.addEventListener("load",chapterExample,{once:true});
window.addEventListener("hashchange",chapterExample);
