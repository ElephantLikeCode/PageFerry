// One-file mode is strictly read-only. It needs no placeholder target and
// performs no cross-edition inference. Keep only text for the preview.
async function inspectSource(file=files.A){
  if(!file||abort||project)return;
  const ctl=abort=new AbortController();
  let old=null;
  formError("");step("processing");
  setText("stage","提取旧版批注");setText("stageDetail","仅检查这一份文件");
  $("stageBar").style.width="1%";
  try{
    old=await createBook(file,"old",(i,n)=>{
      setText("stageDetail",i+" / "+n+" 页");
      $("stageBar").style.width=(100*i/n)+"%";
    },ctl.signal);
    ctl.signal.throwIfAborted();
    const note=r=>({author:r.author,body:r.body});
    const source={title:file.name,page_count:old.count,empty:old.empty.length,failed:old.failed.length,
      entries:old.rows.map(r=>({page:r.page,kind:r.type,issue:r.issue||"",quote:clipText(old,r.from),
        note:note(r),replies:r.replies.map(note)}))};
    const get=old.core.inspectNotes;
    const data=JSON.stringify(source);
    const info=JSON.parse(get(data,false));
    if(info.total!==source.entries.length)throw Error("部分批注的页码不完整，无法生成摘录。");
    await old.destroy();old=null;ctl.signal.throwIfAborted();
    step("home");
    showInventory(source,info,()=>get(data,true));
  }catch(err){
    step("home");if(!ctl.signal.aborted)formError(reportError(err));
  }finally{
    if(old)await old.destroy();
    abort=null;$("cancel").disabled=false;
  }
}
function showInventory(source,info,asMarkdown){
  const exact=info.anchored,all=source.entries;
  const title=info.total?"旧版批注与摘录":"没有读到独立批注";
  const status='<p class="fileStatus"><bdi>'+esc(source.title)+'</bdi> · '+source.page_count+' 页</p>';
  const warnings=[];
  if(info.partial)warnings.push("有 "+source.failed+" 页提取文字时遇到问题，建议对照原文件。");
  if(info.no_text)warnings.push("这份文件没有可识别的文字层。已有批注仍可查看。扫描页保持原样时，可以尝试迁移独立高亮。要提取图片中的文字，需要另做文字识别。");
  else if(source.empty>source.failed)warnings.push("有 "+(source.empty-source.failed)+" 页没读到文字，可能是图片或空白页。");
  if(!info.total){
    warnings.push("请先在阅读器里试着点一条高亮。能选中时，尝试导出包含批注的 PDF。印在纸面上的颜色、已压平的标记和只存在阅读器里的笔记无法从这里提取。");
  }
  const counts=info.total?'<div class="scanSummary"><b>'+info.total+' 条批注</b>分布在 '+info.annotated_pages+' 页，另有 '+info.replies+' 条回复。</div>'+
    '<p class="scanDetail">'+exact+' 条已提取选中文字　·　'+info.manual+' 条需手动核对　·　'+info.other+' 条仅记录</p>':"";
  const hints=warnings.map(w=>'<p class="scanWarn">'+esc(w)+'</p>').join("");
  const controls=info.total?'<div class="scanBar"><input type="search" autocomplete="off" id="scanQuery" placeholder="搜索原句、笔记或署名" aria-label="搜索旧版批注"><span aria-live="polite" id="scanCount"></span></div>'+
    '<div id="scanList"></div><button class="soft" id="scanMore" hidden>加载更多</button>':"";
  const save=()=>{
    const md=asMarkdown();
    if(!md){toast("无法生成摘录，请重新选择旧版。");return}
    saveBlob(md,"text/markdown;charset=utf-8",source.title.replace(/\.pdf$/i,"").slice(0,110)+"-阅读摘录.md");
  };
  const actions=[["返回选文件",closeModal,"soft"]];
  if(info.total)actions.push(["保存全部摘录 .md",save,"primary","scanSave"]);
  modal(title,status+counts+hints+controls+(info.total?'<p class="small scanWarn">保存的摘录含原文、评论、署名和回复。请在分享前检查。</p>':""),actions,"inventory");
  if(info.total){
    const messages=(n,reply)=>n.body||n.author?'<div class="scanMessage"><b>'+(reply?"回复 · ":"")+esc(n.author||"未署名")+'</b>　'+esc(n.body||"（无文字笔记）")+'</div>':"";
    const view=r=>{
      const subtitle=r.issue==="standalone"?"独立便签":r.issue==="shape"?"图形请查看原页":r.issue?"需查原页":"";
      return '<article class="scanItem"><h3>第 '+(r.page+1)+' 页　'+esc(localizedKind[r.kind]||r.kind)+(subtitle?'　<em>'+subtitle+'</em>':"")+'</h3>'+
        (r.quote?'<p>'+esc(r.quote)+'</p>':"")+messages(r.note,false)+r.replies.map(rep=>messages(rep,true)).join("")+'</article>';
    };
    let matches=all,pos=0;
    function render(){
      const up=Math.min(matches.length,pos+25);
      $("scanList").insertAdjacentHTML("beforeend",matches.slice(pos,up).map(view).join(""));
      pos=up;hide("scanMore",pos>=matches.length);setText("scanCount",matches.length+" 条");
      if(matches.length===0)put("scanList",'<p class="scanWarn">没有匹配的批注。</p>');
    }
    $("scanQuery").oninput=ev=>{
      const q=norm(ev.target.value);
      matches=q?all.filter(r=>[r.quote,r.note.author,r.note.body,...r.replies.flatMap(m=>[m.author,m.body])].some(t=>norm(t).includes(q))):all;
      pos=0;put("scanList","");render();
    };
    listen("scanMore",render);render();
  }
  $("modal").addEventListener("close",()=>{
    if($("modal").open||!$("modal").classList.contains("inventory"))return;
    $("modalContent").replaceChildren();$("modalActions").replaceChildren();
  },{once:true});
}
