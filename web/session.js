// Save decisions explicitly. A session is bound to the exact two files and
// does not contain page images or PDFs. Edited notes may be private.
async function fingerprints(){
  if(!project.fingerprints)project.fingerprints=Promise.all([project.a,project.b].map(async book=>{
    const digest=await crypto.subtle.digest("SHA-256",book.bytes);
    return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  }));
  return project.fingerprints;
}
async function saveSession(){
  const docs=await fingerprints();
  // Legacy readers interpret start..end as a filled interval. Do not let
  // them silently fill the gaps in a segmented selection.
  const format=project.rows.some(r=>chosen(r)?.tail&&(r.manual||chosen(r).parts||chosen(r).tail.parts))?
    "pageferry/3":project.rows.some(r=>chosen(r)?.parts)?"pageferry/2":"pageferry/1";
  const data={format,docs,rows:project.rows.map(r=>({
    id:r.id,action:r.action,byRule:!!r.byRule,to:chosen(r)||null,manual:!!r.manual,body:r.body===r.originalBody?null:r.body
  }))};
  saveBlob(JSON.stringify(data),"application/json",fileBase()+".pageferry.json");
  dirty=false;closeModal();toast("核对进度已导出。下次选择同一对 PDF 后可以恢复。");
}
async function restoreSession(file){
  if(!file)return;
  try {
    if(file.size>12*1024*1024)throw Error("进度文件太大。");
    const record=JSON.parse(await file.text());
    const docs=await fingerprints();
    if(!["pageferry/1","pageferry/2","pageferry/3"].includes(record.format)||!Array.isArray(record.rows)||!Array.isArray(record.docs)||
      docs.some((d,i)=>record.docs[i]!==d)||record.rows.length!==project.rows.length)
      throw Error("这份进度和当前两个 PDF 不匹配。请按原顺序选择完全相同的文件。");
    let recheck=0;
    const changes=record.rows.map((data,k)=>{
      const r=project.rows[k];
      if(data.id!==r.id||!["","keep","skip"].includes(data.action)||
         (data.body!==null&&(typeof data.body!=="string"||data.body.length>30000))||
         (r.strokes&&data.body!==null)||
         ((data.to?.parts||data.to?.tail?.parts)&&(record.format==="pageferry/1"||data.manual!==true||data.byRule))||
         (data.to?.tail&&(data.to.parts||data.to.tail.parts)&&record.format!=="pageferry/3")||
         (data.to?.tail&&data.byRule)||
         (data.to!==null&&!validTarget(project.b,r,data.to))||
         (data.action==="keep"&&((!writableType(r.type)&&!r.pens&&!r.onPaper)||!data.to)))throw Error("核对记录不完整，没有更改当前进度。");
      const choices=r.choices.filter(c=>c.evidence!=="manual");
      let chosen=choices.findIndex(c=>spanKey(c.to)===spanKey(data.to));
      let manual=!!data.manual;
      if(data.to?.tail&&chosen<0&&(record.format!=="pageferry/3"||data.manual!==true))throw Error("跨页位置与当前索引不一致，请重新确认。");
      if(data.to&&chosen<0){
        choices.unshift({to:data.to.parts||data.to.tail?data.to:data.to.pin?{page:data.to.page,pin:true,x:data.to.x,y:data.to.y}:{page:data.to.page,start:data.to.start,end:data.to.end},exact:false,evidence:"manual"});chosen=0;manual=true;
      }
      if(!data.to||(!r.preselect&&!manual&&data.action!=="keep"))chosen=-1;
      // Never promote an untrusted session's manual choice to automatic.
      const byRule=data.byRule===true&&data.action==="keep"&&data.body===null&&
        !manual&&r.batch&&r.status==="same"&&chosen===0&&!!choices[0]?.exact;
      // The earlier build may have accepted a template that now has an
      // explicit veto. Never relabel that automatic action as a human one.
      if(data.byRule===true&&data.action==="keep"&&!byRule){
        recheck++;
        return {choices:r.choices.filter(c=>c.evidence!=="manual"),byRule:false,secondPage:false,
          chosen:r.preselect?0:-1,body:data.body??r.originalBody,action:"",manual:false};
      }
      return {choices,byRule,secondPage:false,chosen,body:data.body??r.originalBody,action:data.action,manual};
    });
    const marked=project.rows.filter(r=>r.pens&&changes[r.index].action==="keep");
    const place=r=>changes[r.index].choices[changes[r.index].chosen].to.page;
    for(const [idx,r] of marked.entries()){
      if(marked.slice(0,idx).some(z=>conflicts(r,place(r),z,place(z))))throw Error("页内标记的目标页冲突。");
    }
    const warning=recheck?"<p>有 "+recheck+" 条旧版自动迁移的批注需要重新核对，已放回待办。</p>":"";
    modal("恢复已保存的进度？","<p>两个文件和批注编号都已核对。可恢复 "+changes.filter(x=>x.action==="keep").length+" 条已确认批注，会替换当前的选择和笔记。请只使用自己保存的进度文件。</p>"+warning,
      [["取消",closeModal],["恢复进度",()=>{
        closeModal();mode="all";resetSearch();active=0;
        applyRows(project.rows,r=>Object.assign(r,changes[r.index]),false);
        const first=project.rows.findIndex(r=>!r.action);
        if(first>=0){if(project.rows.some(r=>r.byRule))mode="open";navigate(first)}
        dirty=false;toast(recheck?"已恢复进度。请重新核对 "+recheck+" 条批注。":"已经恢复核对进度。")
      },"primary","restoreOK"]]);
  }catch(e){setText("saveHint","无法恢复。"+reportError(e))}
}
function exportReport(){
  const {a,b,rows}=project;
  const dated=new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"long",day:"numeric"}).format(new Date());
  const keep=rows.filter(r=>r.action==="keep").length;
  const skip=rows.filter(r=>r.action==="skip").length;
  const needed=rows.length-keep-skip;
  const articles=rows.map((r,k)=>{
    const s=chosen(r);
    const reason=s?.tail?"split":r.manual?(r.type==="Text"?"pinned":"manual"):r.reason;
    const [old,next]=annotatedDiff(r);
    const left=headingText(a,r.from,r.label),right=headingText(b,s,r.choices[r.chosen]?.label);
    const notes=[r,...r.replies].map((n,i)=>'<p class="message"><b>'+(i?"回复 · ":"")+esc(n.author||"未署名")+'</b>　'+esc(n.body||"（无文字笔记）")+'</p>').join("");
    const indicator=r.action==="keep"?"已确认":r.action==="skip"?"已跳过":"待处理";
    const flags=r.status==="same"&&!r.manual?"":'<p class="reason">'+esc(issues[reason]||"请查看原页。")+'</p>';
    const head=(which,page,heading)=>'<small>'+which+' · '+page+' 页'+(heading?"　"+esc(short(heading,50)):"")+'</small>';
    return '<article class="'+(r.action||"open")+'"><h2><em>'+String(k+1).padStart(2,"0")+'</em>　'+esc(kindTitle(r))+' · '+esc(r.manual?"手动定位":stateNames[r.status])+'<span>'+indicator+'</span></h2>'+flags+
     '<div class="compare"><div>'+head("旧版",r.page+1,left)+'<p>'+(old||(r.type==="Text"?"独立便签":"请查看原文件中的标记"))+'</p></div>'+
     '<div>'+(s?head(r.action==="keep"?"新版":"候选",rangePages(s),right)+'<p>'+(s.pin?"手动放置便签":next)+'</p>':'<small>新版</small><p>未定位</p>')+
     '</div></div>'+supportText(r)+notes+(r.body!==r.originalBody?'<p class="message old">原笔记　'+esc(r.originalBody)+'</p>':"")+'</article>';
  });
  const style=`*{box-sizing:border-box}body{margin:42px auto;padding:0 24px;max-width:980px;background:#fffefa;color:#17203b;font:15px/1.7 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}
header{padding-bottom:20px;border-bottom:2px solid #1a3fb0}u{text-underline-offset:.22em}h1,h2,h3,p{margin:0}h1{font:700 32px "Noto Serif SC",serif;margin:8px 0}small{font-size:13px;color:#596176}
header span{display:inline-block;margin:14px 22px 0 0;color:#1a3fb0}
article{padding:22px 0;border-bottom:1px solid #b4bac6;break-inside:avoid}
h2{font-size:17px}em{font:italic normal 22px Georgia,serif;color:#1a3fb0}h2 span{float:right;font-weight:600;color:#a83c21}.keep h2 span{color:#1a3fb0}.skip h2 span{color:#596176}
.reason{color:#703816;margin:6px 0;font-size:14px}
.compare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:12px 0;padding:10px 0;border-block:1px solid #c9cad0}
.compare p,.message{white-space:pre-wrap}.compare p{font:600 17px/1.7 "Noto Serif SC",serif}
mark{background:#ffe0c2;color:#842717;text-decoration:line-through}.compare div+div mark{background:#d4e3ff;color:#123994;text-decoration:underline;text-underline-offset:.19em}
.support{margin:8px 0 14px;font-size:13px}.support h3{display:inline;font-size:14px;margin-right:12px}.witness{display:grid;grid-template-columns:3em 1fr;color:#464c64;gap:4px;padding-top:6px}.witness span{font-weight:bold}.message{margin:5px 0}.old{font-size:13px;color:#596176}footer{font-size:13px;color:#596176;margin:20px 0}
@media(max-width:570px){.compare{grid-template-columns:1fr;gap:8px}body{margin:18px auto;padding:0 16px}h1{font-size:25px}h2{font-size:15px}}
@media print{body{margin:0;color:#17203b;background:white;font-size:11pt}*{print-color-adjust:exact}h2{break-after:avoid}}`;
  const report='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><title>页渡 · 核对清单</title><style>'+style+'</style><body>'+
    '<header><small>页渡 PageFerry　/　'+esc(dated)+'</small><h1>批注核对清单</h1><p>'+esc(a.file.name)+'　→　'+esc(b.file.name)+'</p>'+
    '<p><span>共 '+rows.length+' 条</span><span>已确认 '+keep+'</span><span>待处理 '+needed+'</span><span>已跳过 '+skip+'</span></p></header>'+
    articles.join("")+'<footer>只有“已确认”项目会写入 PDF 副本。未确认的候选仅供复核，图形请查看原页。此清单包含笔记和署名，请谨慎分享。</footer></body></html>';
  saveBlob(report,"text/html;charset=utf-8",fileBase()+"-核对清单.html");
}
// The queue groups repeated marks on a page. Count the PDF objects
// the same way before export and after the independent read-back.
function writtenMarkers(kept){
  return kept.reduce((n,r)=>n+(r.pens?.length||1+r.replies.length+(r.components?.length||0)+(chosen(r)?.tail?1:0)),0);
}
function exportOptions(){
  const {rows,b}=project;
  const kept=rows.filter(r=>r.action==="keep");
  const skipped=rows.filter(r=>r.action==="skip").length;
  const open=rows.length-kept.length-skipped;
  const n=kept.length;
  const auto=kept.filter(r=>r.byRule).length;
  const notes=kept.reduce((a,r)=>a+r.replies.length,0);
  const extra=kept.filter(r=>chosen(r)?.tail).length;
  const pens=kept.filter(r=>r.pens),penCount=pens.reduce((sum,r)=>sum+r.pens.length,0);
  const recordOnly=rows.filter(r=>r.status==="unsupported"&&!r.action).length;
  const edits=kept.filter(r=>r.type==="Caret"),children=edits.reduce((n,r)=>n+(r.components?.length||0),0);
  const xf=!b.outputUnavailable&&n>0&&!pens.length&&!edits.length;
  const pdf=n>0&&!b.signed&&!b.outputUnavailable;
  const amount=writtenMarkers(kept);
  const entry=pdf&&amount!==n?n+' 项，共 '+amount+' 个标记':n+(pens.length?' 项':' 条批注');
  const unit=rows.some(r=>r.strokes)?" 项":" 条";
  const summary='<div class="summary"><b>'+entry+'</b> '+(b.signed?'单独保存':b.outputUnavailable?'已确认':'写入副本')+(notes?(pdf&&amount!==n?"，含 ":"，附带 ")+notes+" 条回复":"")+
      (pens.length?'<p>其中按页处理了 '+new Set(pens.map(r=>r.page)).size+' 页，共 '+penCount+' 个手写、图形或文本框标记。</p>':'')+
      (edits.length?'<p>保留 '+edits.length+' 个插入标记'+(children?'和 '+children+' 条关联删除线':'')+'。修改关系仅写入 PDF，图标外观可能因阅读器而异。</p>':'')+
      (recordOnly?'<p>有 '+recordOnly+' 项仅保留记录，未列入自动迁移。</p>':'')+
      (auto?'<p>自动迁移 '+auto+(pens.length?' 项':' 条')+'，手动确认 '+(n-auto)+(pens.length?' 项':' 条')+'。</p>':'')+
      '<p>'+skipped+unit+'已跳过，'+open+unit+'尚未确认。它们不会导出。</p></div>'+
      (extra?'<p>有 '+extra+' 条跨页，共生成 '+(n+extra+penCount-pens.length+children)+' 个标记。跨页笔记只附在第一处。</p>':'')+
      (b.signed?'<p>新版含数字签名标记。页渡不会改写 PDF，可下载单独的 XFDF 文字批注，再用支持导入且允许批注的阅读器打开。回复关系视阅读器而定。</p>':
        b.outputUnavailable?'<p>新版暂时无法安全写入，请先导出核对清单或保存进度。</p>':
        '<p>副本保留新版原有批注。笔记和署名也会跟随写入，分享前请核对内容。</p>')+
      (pdf?'<button id="proof" class="textLink proofOpen">'+icon("area")+'预览写入后的 PDF</button>':'')+
      (b.outputUnavailable?'':'<p class="saveName">'+icon("down")+'<span>'+esc(fileBase())+(b.signed?'-批注.xfdf':'-含批注.pdf')+'</span></p>')+
      (xf&&!b.signed?'<button class="textLink" id="saveXFDF" title="不含 PDF，阅读器需要支持导入">只下载批注（XFDF）</button>':'')+
      '<div class="utilities"><button id="report" class="textLink">另存核对清单</button><button id="save" class="textLink">保存进度</button><button id="resume" class="textLink">恢复进度</button><input type="file" accept=".json" hidden id="sessionFile"></div>'+
      '<p id="saveHint" role="status" class="small">清单含所有文字笔记。进度文件含你编辑的笔记，不含 PDF，请妥善保管。</p>';
  modal(b.signed?"导出独立批注":"导出副本",summary,[["继续核对",closeModal],b.signed?["保存 XFDF",exportXFDF,"primary","saveXFDF"]:["保存 PDF 副本",()=>exportPDF(false),"primary","savePDF"]]);
  listen("report",exportReport);listen("save",saveSession);listen("resume",()=>$("sessionFile").click());
  $("sessionFile").onchange=e=>{restoreSession(e.target.files[0]);e.target.value=""};
  if(pdf)listen("proof",()=>exportPDF(true));
  if($("savePDF"))$("savePDF").disabled=!pdf;
  if($("saveXFDF")){$("saveXFDF").disabled=!xf;listen("saveXFDF",exportXFDF)}
  if(!n)setText("saveHint","还没有确认任何批注。回到清单确认后即可保存。");
}
// Inspect the *actual bytes* to be saved, including existing comments on
// the new edition. No mock highlights, no extra upload or download.
async function viewGenerated(bytes){
  const pages=new Map();
  for(const row of project.rows){
    if(row.action!=="keep")continue;
    const s=chosen(row);
    const add=(i,n)=>pages.set(i,(pages.get(i)||0)+n);
    add(s.page,row.pens?.length||1+row.replies.length+(row.components?.length||0));
    if(s.tail)add(s.tail.page,1);
  }
  const order=[...pages.keys()].sort((a,b)=>a-b);
  const {load}=await engine();
  const task=load(bytes);
  let doc;
  try{doc=await task.promise}
  catch(e){await task.destroy().catch(()=>{});throw e}
  let shown=0,closed=false,index=0,showOriginal=false,zoom=false;
  const cleanup=()=>{
    if(closed)return;
    closed=true;shown++;
    $("modal").removeEventListener("close",cleanup);
    void task.destroy().catch(()=>{});
  };
  const back=()=>{cleanup();exportOptions()};
  const save=()=>{cleanup();finishPDF(bytes)};
  const options=order.map((p,i)=>'<option value="'+i+'">第 '+(p+1)+' 页 · 新增 '+pages.get(p)+' 个</option>').join("");
  modal("抽查待保存的 PDF",'<div class="viewTools proofTools">'+
    '<div class="proofPager"><button class="quiet" id="proofPrev" aria-label="上一处改动">‹</button>'+
    '<select id="proofPage" aria-label="选择有新增批注的页面">'+options+'</select>'+
    '<button class="quiet" id="proofNext" aria-label="下一处改动">›</button></div>'+
    '<div><button class="textLink" id="proofFlip">看写入前</button><button class="textLink" id="proofZoom">放大</button></div></div>'+
    '<div class="viewSheet"><p id="proofLabel" role="status"></p><div id="proofArea"></div></div>',
    [["返回选项",back,"soft","proofBack"],["保存这份 PDF",save,"primary","proofSave"]],"wide");
  $("modal").addEventListener("close",cleanup,{once:true});
  const draw=async()=>{
    const token=++shown,k=order[index];
    $("proofPage").value=String(index);
    $("proofPrev").disabled=index===0;$("proofNext").disabled=index+1===order.length;
    setText("proofFlip",showOriginal?"看写入后":"看写入前");
    setText("proofZoom",zoom?"还原":"放大");
    $("proofArea").style.width=zoom?"175%":"100%";
    $("modalContent").scrollTop=0;
    put("proofArea",'<canvas id="fullCanvas"></canvas>');
    setText("proofLabel","正在读取第 "+(k+1)+" 页…");
    try{
      const src=showOriginal?project.b:{doc};
      await renderPage(src,k,[],$("fullCanvas"),true,false);
      if(closed||token!==shown)return;
      setText("proofLabel",(showOriginal?"写入前 · 新版原件":"写入后 · 待保存的副本")+"　"+(index+1)+" / "+order.length+" 个有改动的页面");
    }catch(e){
      if(!closed&&token===shown)setText("proofLabel","本页预览失败。"+reportError(e));
    }
  };
  listen("proofNext",()=>{if(index+1<order.length){index++;draw()}});
  listen("proofPrev",()=>{if(index>0){index--;draw()}});
  $("proofPage").onchange=e=>{index=+e.target.value;draw()};
  listen("proofFlip",()=>{showOriginal=!showOriginal;draw()});
  listen("proofZoom",()=>{zoom=!zoom;draw()});
  void draw();
}
function finishPDF(bytes){
    const filename=fileBase()+"-含批注.pdf";
    const download=()=>saveBlob(bytes,"application/pdf",filename);
    const kept=project.rows.filter(r=>r.action==="keep");
    const count=kept.length;
    const objects=writtenMarkers(kept);
    const unit=objects===count?" 条批注":" 个标记（"+count+" 项）";
    const unsettled=project.rows.length-count;
    download();
    dirty=unsettled>0;
    modal("副本已生成",'<p>已写入并回读核对 '+objects+unit+'。请在浏览器下载列表中打开 <b>'+esc(filename)+'</b>。</p>'+
      (unsettled?'<p class="inlineWarn">另有 '+unsettled+' 项未写入，建议保存进度或导出核对清单。</p>':"")+
      '<div class="utilities"><button class="textLink" id="again">重新下载</button><button class="textLink" id="afterReport">另存核对清单</button></div>',
      [["保存进度",saveSession],["返回清单",closeModal,"primary"]]);
    listen("again",download);listen("afterReport",exportReport);
}
async function exportPDF(preview=false){
  if(exporting)return;
  exporting=true;
  modal("正在生成副本",'<p id="saveProcess" role="status">准备写入已确认的批注…</p>');
  $("modalX").disabled=true;
  try{
    const bytes=await writeCopy(project,(i,n)=>setText("saveProcess",i===n?"重新打开副本，检查文字和标记位置…":"已写入 "+Math.floor(i)+" / "+n+" 项"));
    if(preview)await viewGenerated(bytes);else finishPDF(bytes);
  }catch(e){
    modal("没能生成副本",'<p class="trouble">'+esc(reportError(e))+'</p><p>原文件和核对进度都保留着，你可以先保存核对清单。</p>',
    [["另存核对清单",exportReport],["返回清单",closeModal,"primary"]]);
  }finally{exporting=false;$("modalX").disabled=false}
}
