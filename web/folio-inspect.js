// Separate, optional UI module. No sampler runs during matching or
// export, and the deck knows only population indices, never a filename.
let sampleLibrary;
const inspections=new WeakMap();
async function loadSampleLibrary(){
  if(!sampleLibrary){
    const data=new Blob([from64("__INSPECTION_GZIP__")]).stream();
    const stream=data.pipeThrough(new DecompressionStream("gzip"));
    const url=jsURL(new Uint8Array(await new Response(stream).arrayBuffer()));
    try{sampleLibrary=await import(url)}finally{URL.revokeObjectURL(url)}
  }
  return sampleLibrary;
}
function sampleEligible(row){
  if(!row.byRule||row.action!=="keep"||row.strokes||row.patch||row.components||row.manual||
     !SUPPORTED.includes(row.type))return false;
  const check=(book,span)=>!!(span&&!span.tail&&!span.pin&&!span.parts&&checkSpan(book,span)&&
    book.pages[span.page]?.offsets&&span.end>span.start);
  return check(project.a,row.from)&&check(project.b,chosen(row));
}
function sampleButton(preview,rows){
  const run=inspections.get(project);
  const display=preview&&rows.some(sampleEligible);
  hide("sampleCheck",!display);
  if(display)setText("sampleCheck",run?"继续抽样":"随机抽样");
}
function shuffleSample(api,deck){
  const values=new Int32Array(40);
  crypto.getRandomValues(values);
  for(let i=0;i<values.length;i++)values[i]&=0x3fffffff;
  return api.draw(deck,values);
}
function sameRoster(api,run){
  if(!run||run.book!==project)return false;
  let k=0;
  for(let i=0;i<run.items.length;i++){
    const r=run.items[i];
    const included=sampleEligible(r);
    if(!api.matches(run.deck,i,included)||project.rows[r.index]!==r)return false;
    if(included){
      if(spanKey(chosen(r))!==run.keys[i])return false;
      k++;
    }
  }
  return k===project.rows.filter(sampleEligible).length;
}
function samplePair(row){
  function passage(book,span,label){
    const raw=clipText(book,span);
    const excerpt=spotExcerpt(book,span,esc(raw));
    const printed=excerpt.includes("<u>")?excerpt:"<u>"+excerpt+"</u>";
    return '<article><h3>'+label+'<span>第 '+(span.page+1)+' 页</span></h3>'+
      '<p dir="auto">'+printed+'</p></article>';
  }
  return '<div class="samplePair">'+passage(project.a,row.from,"旧版")+
         passage(project.b,chosen(row),"新版")+'</div>';
}
async function openSample(){
  const book=project;
  if(!book||exporting||!book.rows.some(sampleEligible))return;
  const entry=$("sampleCheck");
  if(entry.disabled)return;
  entry.disabled=true;
  try{
    const api=await loadSampleLibrary();
    if(book!==project||exporting||$("modal").open||mode!=="automatic")return;
    let run=inspections.get(project);
    const restarted=!!run&&!sameRoster(api,run);
    if(!run||restarted){
      const items=book.rows.filter(sampleEligible);
      const deck=api.newInspection(items.length);
      if(!shuffleSample(api,deck))throw Error("无法生成抽样，请在已处理列表逐条查看。");
      run={book,deck,items,keys:items.map(r=>spanKey(chosen(r)))};
      inspections.set(book,run);
    }
    setText("sampleCheck","继续抽样");
    renderSample(api,run,restarted);
  }catch(e){toast(reportError(e))}finally{entry.disabled=false}
}
function renderSample(api,run,restarted=false){
  const {deck,items,book}=run;
  const index=api.active(deck),p=JSON.parse(api.summary(deck));
  const fresh=()=>book===project&&run===inspections.get(project)&&sameRoster(api,run);
  const closeStale=()=>{
    inspections.delete(book);
    closeModal();
    toast("自动迁移列表已变化。请重新抽样。");
  };
  const boundary='<p class="sampleCaption">抽样范围为开始时的 '+p.population+
    ' 条单段文字标记。手写、跨页和分段标记请看原页。</p>';
  if(index===-1){
    const body='<div class="sampleSummary"><p>本组保留 '+(p.batch_size-p.batch_returned)+' 条，退回 '+p.batch_returned+' 条</p>'+
      '<p>累计已查 '+p.reviewed+' / '+p.population+' 条。未抽到的条目仍可能有误。</p>'+boundary+
      '<p class="sampleCaption">下载的统计只有条数和格式版本，不含原文、笔记或文件名。</p></div>';
    const next=()=>{
      if(!fresh()){closeStale();return}
      if(!shuffleSample(api,deck)){closeModal();toast("未能生成下一组，请重试。");return}
      renderSample(api,run);
    };
    const save=()=>{
      if(!fresh()){closeStale();return}
      saveBlob(api.report(deck),"application/json","PageFerry-抽样统计.json");
    };
    const buttons=[["下载统计",save,"textLink","sampleSave"],["关闭",closeModal,"soft","sampleEnd"]];
    if(p.drawn<p.population)buttons.push(["再抽一组",next,"primary","sampleNext"]);
    modal("抽样记录",body,buttons,"sampleDialog");
    $("sampleEnd").focus({preventScroll:true});
    return;
  }
  const row=items[index];
  const jump=()=>{
    if(!fresh()){closeStale();return}
    closeModal();closeSide();resetSearch();mode="automatic";setView("spread");navigate(row.index);
    $("focus").focus({preventScroll:true});
  };
  const vote=(keep,e)=>{
    if(e?.detail>1||index!==api.active(deck))return;
    if(!fresh()){closeStale();return}
    if(!keep)applyRows([row],r=>r.action="",false);
    if(!api.record(deck,index,keep)){closeStale();return}
    renderSample(api,run);
  };
  const message=restarted?'<p class="sampleCaption">自动迁移列表有变化，已重新抽样。</p>':"";
  const body=message+'<p class="sampleNumber">第 '+(p.batch_done+1)+' / '+p.batch_size+
    ' 条　·　批注 '+(row.index+1)+'</p>'+samplePair(row)+
    '<p class="sampleCaption">请核对下划线标记。退回待办会立即取消这一条的自动迁移，可撤销。</p>'+
    (p.batch_done===0?boundary:"");
  modal("随机抽样",body,[["看原页",jump,"textLink","samplePage"],
    ["退回待办",e=>vote(false,e),"soft","sampleReturn"],
    ["位置合适",e=>vote(true,e),"primary","sampleKeep"]],"sampleDialog");
  $("samplePage").focus({preventScroll:true});
}
