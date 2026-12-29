// Opt-in applies only to this comparison. An automatic choice is always
// backed by a verified top match and lives in memory until the user exports.
function carryReady(){
  const arr=readyRows();
  if(!arr.length){
    paint();toast("没有可自动迁移的批注，请核对原文和位置。");return;
  }
  // One reversible action. Do not record the files or auto setting.
  const selected=new Set(arr);
  const first=project.rows.find(r=>!selected.has(r));
  mode=first?"open":"all";
  if(first)active=first.index;
  applyRows(arr,r=>{r.action="keep";r.byRule=true},false);
}
function autoSummary(rows,done){
  const carried=rows.filter(r=>r.byRule);
  const auto=carried.length;
  const objects=project.b.signed||project.b.outputUnavailable?auto:writtenMarkers(carried);
  if(!auto&&mode==="automatic")mode="all";
  const preview=mode==="automatic",unit=rows.some(r=>r.strokes)||auto!==objects?" 项":" 条";
  const label=auto+unit+(auto!==objects?"（"+objects+" 个标记）":"");
  hide("autoStatus",!auto);
  hide("retractAuto",!auto||!preview);
  setText("autoCount",!auto?"":preview?"自动迁移 "+label:
    "已自动迁移 "+label+(done<rows.length?"，待核对 "+(rows.length-done)+unit:project.b.signed?"，可导出批注":"，可导出副本"));
  setText("reviewAuto",!preview?"抽查":done<rows.length?"回到待办":"查看全部");
  $("reviewAuto").setAttribute("aria-pressed",String(preview));
  return auto;
}
function setupAutoReview(){
  listen("reviewAuto",()=>{
    resetSearch();closeSide();
    const next=mode==="automatic"?(project.rows.some(r=>!r.action)?"open":"all"):"automatic";
    if(next==="automatic")project.returnTo=active;
    mode=next;
    const back=project.rows[project.returnTo];
    active=mode!=="automatic"&&back&&matchesMode(back)?back.index:(project.rows.find(matchesMode)?.index??0);
    paint();
  });
  listen("retractAuto",()=>{
    const batch=project.rows.filter(r=>r.byRule);
    if(!batch.length)return;
    modal("把 "+batch.length+(batch.some(r=>r.strokes)?" 项":" 条")+"退回待办？",
      "<p>只撤回自动迁移的批注。你自己确认、修改和跳过的记录都保留。已经下载的副本不会改变。</p>",
      [["取消",closeModal],["撤回这批",()=>{
        closeModal();closeSide();resetSearch();mode="open";active=batch[0].index;
        applyRows(batch,r=>r.action="",false);
        toast("已退回待办，可用撤销恢复。");
      },"primary","confirmRetract"]]);
  });
}

// A short selection needs its sentence for a useful spot check. Keep this
// strictly presentational: offsets, exported text and choices do not change.
function spotExcerpt(book,span,html){
  const p=book.pages[span.page],start=p.offsets[span.start],stop=p.offsets[span.end];
  const cut=p.raw.slice(start,stop),right=stop-(cut.match(/\s*$/u)?.[0].length||0);
  let l=p.raw.slice(Math.max(0,start-160),start),r=p.raw.slice(right,right+160);
  const prev=l.split("\n");
  // Do not merge the title of a numbered step with the start of a sentence.
  if(/^\s*(?:[0-9]+[.)、]|第.{1,6}[章节])\s*.{1,36}$/u.test(prev.at(-2)||""))l=prev.at(-1);
  l=l.slice(l.search(/[^。！？；.!?;]*$/u)).split("\n").slice(-2).join(" ");
  r=(r.match(/^[^。！？；.!?;]*[。！？；.!?;]?/u)?.[0]||"").split("\n").slice(0,2).join(" ");
  const chars=t=>Array.from(t.replace(/\s+/gu," "));
  const left=chars(l.trimStart()),tail=chars(r.trimEnd());
  const n=/\p{Script=Han}/u.test(l+r)?24:68;
  const before=left.slice(-n).join(""),after=tail.slice(0,n).join("");
  if(!left.length&&!tail.length)return html;
  return '<span class="spotText">'+(left.length>n?"…":"")+esc(left.length>n?before.replace(/^[a-z0-9]{1,18}\s/iu,""):before)+
    '<u>'+html+'</u>'+esc(tail.length>n?after.replace(/\s[a-z0-9]{1,18}$/iu,""):after)+(tail.length>n?"…":"")+'</span>';
}
