// The review state lives only for this tab. Loading and exporting are explicit.
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icon=k=>'<svg class="ic" aria-hidden="true"><use href="#i-'+k+'"/></svg>';
const listen=(id,cb)=>{$(id).onclick=cb};
const hide=(id,state=true)=>{$(id).hidden=!!state};
const setText=(id,t)=>{$(id).textContent=t};
const put=(id,html)=>{$(id).innerHTML=html};
const files={A:null,B:null};
let project=null,abort=null,active=0,mode="all",log=[],paintToken=0,modalToken=0,dirty=false,exporting=false;
const rowAt=()=>project?.rows[active];
const fsize=n=>n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
function toast(t){
  setText("toast",t);hide("toast",false);
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>hide("toast"),3100);
}
function reportError(e){
  const s=typeof e==="string"?e:e?.message||"无法完成操作。请重试。";
  return s.includes("Failed to fetch dynamically imported module")?
    "浏览器未能载入本地模块，请用最新版 Chrome 或 Edge 打开这个文件。":s.slice(0,400);
}
function modal(title,body,buttons=[],size=""){
  modalToken++;
  $("modal").className=size;
  setText("modalHeading",title);
  put("modalContent",body);
  $("modalContent").scrollTop=0;
  $("modalActions").replaceChildren();
  for(const [text,fn,style="soft",id] of buttons){
    const button=document.createElement("button");button.textContent=text;button.className=style;
    if(id)button.id=id;button.onclick=fn;
    $("modalActions").append(button);
  }
  hide("modalActions",!buttons.length);
  $("modalX").disabled=false;
  if(!$("modal").open)$("modal").showModal();
}
function closeModal(){if(!exporting)$("modal").close()}
listen("modalX",closeModal);
$("modal").addEventListener("close",()=>{modalToken++});
$("modal").addEventListener("cancel",ev=>{if(exporting)ev.preventDefault()});
$("modal").addEventListener("click",e=>{
  if(e.target!==$("modal"))return;
  const b=$("modal").getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeModal();
});
function saveBlob(data,type,name) {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement("a");link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
}
const fileBase=()=>project.b.file.name.replace(/\.pdf$/i,"").replace(/[\\/:*?"<>|]/g,"_").slice(0,120);
function help(){
  modal("怎样把批注带到新版？",'<div class="guide"><h3>选一份还是两份？</h3><p>迁移时先选带批注的旧版，再选新版。一次选两份时，请核对顺序。只想整理笔记就用“单份摘录”，可以搜索并导出 Markdown 文件。</p>'+
  '<h3>有几百条批注怎么办？</h3><p>选好两份文件后勾选“自动迁移核对一致的批注”。页渡会先处理原文、位置和上下文通过检查的标记，只列出需要你核对的部分。点“抽查”可以复核、撤回整批。保存进度后，也可以恢复自动迁移记录。改写、疑似重复和无法定位的批注不会自动写入。确认后再导出，原件不变。</p>'+
  (project?'':'<h3>旧句挪到另一页，会贴错吗？</h3><p>试试风铃街的第 8 条规则。切换第 6 页和第 5 页，看看哪个位置属于常设服务点。<br><button class="textLink" id="helpExample">打开跨页对照示例</button></p>')+
  '<h3>怎么看两版差异？</h3><p>“对照”里划掉的是旧字，蓝底是新字。细下划线标出原批注范围，其余是上下文。点“改动总览”可按改写、待定位或原文相同筛选。只对照有批注的片段。</p>'+
  '<p>点“段落”看两处原稿截图，黄色是旧标记，蓝色是新版候选。点“整页”看版面，点“前后文”核对位置。左右键切换批注，按 / 搜索原句、笔记、回复或署名。搜索后的批量确认只处理筛选结果里符合条件的标记。</p>'+
  '<h3>位置不确定怎么办？</h3><p>原文疑似删除或多处并列时，先不选位置。可选候选项，或搜索新版并依次点选首字、末字。也可以跳过，在核对清单里保留笔记。跨页建议会分成两个标记，笔记和回复只在第一页。</p>'+
  '<h3>如何保存？</h3><p>“导出副本”只加入已确认的批注，会保留新版原有的标记。进度在关闭或刷新后清空，中途离开前请点“保存进度”，以后用相同的两份文件恢复。分享前请检查笔记、署名和附件。</p>'+
  '<h3>可迁移的标记</h3><p>支持内嵌的高亮、下划线、删除线、波浪线、附带的评论与常见回复。独立便签需手选位置。图章、手绘和图形只保留可读记录。</p>'+
  '<p>压平的标记、扫描图片和只存在于阅读器中的笔记无法直接定位。加密或有数字签名的新版不能写回。复杂排版请核对原页。</p>'+
  '<p class="samples"><button type="button" class="textLink" id="exampleOld">下载示例旧版</button><button type="button" class="textLink" id="exampleNew">下载示例新版</button></p><p class="small">页渡 PageFerry 0.4 · MoonBit / PDF.js / pdf-lib</p></div>',
  [["第三方许可",async()=>saveBlob(await resource("terms"),"text/plain;charset=utf-8","PageFerry-LICENSES.txt"),"quiet"],["明白了",closeModal,"primary"]]);
  if($("helpExample"))listen("helpExample",()=>{chooseTask(false);openExample(true)});
  for(const [id,key,name] of [["exampleOld","demoA","初版"],["exampleNew","demoB","修订版"]])listen(id,async()=>saveBlob(await resource(key),"application/pdf","潮汐岛观察手册-"+name+".pdf"));
}
listen("deskDemo",()=>openExample(true));
listen("help",help);
listen("changes",()=>modal("页渡的版本变化",'<div class="guide">'+
  '<h3>0.4　只核对有疑问的批注</h3><p>选好两份文件，勾选“自动迁移核对一致的批注”。打开后直接看剩余项。换行或页码改变，仍能结合整页和上下文确认更多短标记。可抽查或整批撤销。</p>'+
  '<h3>0.3　看清改了什么</h3><p>一处只显示一组新旧文字。可以从改动总览跳到任一批注。新版多写了一段时，优先保留原来标出的短语，较长的范围仍可手选。</p>'+
  '<h3>0.2　避免贴错地方</h3><p>原句挪到别的章节时，结合前后文找回改写的位置。出现多处相似内容，留给你选。</p>'+
  '<h3>0.1　把批注带过去</h3><p>在本地读取两份 PDF，核对高亮、划线和笔记，保存一份新副本。</p></div>',
  [["关闭",closeModal],["试试改写示例",()=>{chooseTask(false);openExample(true)},"primary","versionDemo"]]));
listen("moreInfo",()=>modal("支持哪些批注？",
  '<div class="guide"><h3>跟随文字迁移</h3><p>高亮、下划线、删除线和波浪线。常见的评论和回复可以一起带走，导出前可修改笔记。</p>'+
  '<h3>需要你指定位置</h3><p>独立便签没有划线范围。打开新版原页，在空白处点一下即可放置。</p>'+
  '<h3>保留文字记录</h3><p>手写、图章、文本框等图形可以出现在清单里，暂不复制外观。</p>'+
  '<h3>读不到批注时</h3><p>先在阅读器里点一下高亮。若选不中，可能已经压成图片。阅读器内的私人笔记需要先导出为含批注的 PDF。可以用单份摘录检查读到了什么。</p></div>',
  [["使用说明",help,"quiet"],["知道了",closeModal,"primary"]]));
function step(id) {
  for(const which of ["home","processing","work"])hide(which,id!==which);
  const work=id==="work";
  document.body.classList.toggle("working",work);
  if(work){setText("topName",project.b.file.name);hide("sampleFlag",!project.isDemo)}
  for(const which of ["restart","exportBtn","topProject"])hide(which,!work);
  window.scrollTo(0,0);
}
function formError(t){
  hide("formError",!t);setText("formError",t||"");
}
let readingOnly=false;
const originalTitle=$("coverTitle").innerHTML,originalCopy=$("coverCopy").innerHTML;
function chooseTask(read) {
  readingOnly=read;
  formError("");
  $("home").classList.toggle("readingOnly",read);
  $("transferMode").setAttribute("aria-pressed",String(!read));
  $("readingMode").setAttribute("aria-pressed",String(read));
  put("coverTitle",read?'从 <i>PDF</i> 摘出<br>批注和笔记<em>。</em>':originalTitle);
  put("coverCopy",read?'按页码整理笔记和回复，保存为 Markdown。':originalCopy);
  setText("demoLabel",read?"看回复":"看笔记");
  setText("deskLabel",read?"看摘录":"看改写");
  setText("pickIntro",read?"选择或拖入一份 PDF。":"拖入文件，或在下方选择。");
  setText("roleA",read?"带批注的 PDF":"旧版 PDF");
  $("fileA").setAttribute("aria-label",$("roleA").textContent);
  $("removeA").setAttribute("aria-label","移除"+$("roleA").textContent);
  hide("wellB",read);
  homeControls();
}
function homeControls(){
  const a=files.A,b=files.B;
  hide("swap",readingOnly||!a||!b);
  hide("autoOption",readingOnly||!a||!b);
  if(readingOnly||!a||!b)$("autoSafe").checked=false;
  hide("scan",readingOnly||!a);
  hide("choiceActions",readingOnly||!a);
  const caption=readingOnly?(a?"查看批注与摘录":"选择 PDF"):
    !a&&!b?"同时选择两份 PDF":!a?"选择旧版 PDF":!b?"选择新版 PDF":$("autoSafe").checked?"迁移并核对剩余项":"开始核对";
  put("start",caption+icon("go"));
}
$("autoSafe").addEventListener("change",homeControls);
listen("transferMode",()=>chooseTask(false));
listen("readingMode",()=>chooseTask(true));
function selectFile(id,file){
  formError("");
  if(file&&(!file.name.toLowerCase().endsWith(".pdf")&&file.type!=="application/pdf")){
    formError("请选择 PDF 文件，或先将文档导出为 PDF。");return;
  }
  if(file&&!file.size){formError("这个文件是空的，请重新选择。");return}
  if(files[id]!==file)$("autoSafe").checked=false;
  files[id]=file;
  if(!readingOnly)setText("pickIntro","拖入文件，或在下方选择。");
  $("well"+id).classList.toggle("ready",!!file);
  $("pick"+id).title=file?.name||"";
  $("file"+id).value="";
  setText("name"+id,file?.name||(id==="A"?"带批注的原稿":"修订后的文件"));
  put("hint"+id,file?icon("check")+fsize(file.size):icon("plus")+"选择文件");
  hide("remove"+id,!file);homeControls();
}
function setPair(arr){
  if(arr.length===1)return selectFile("A",arr[0]);
  if(arr.length!==2||!arr.every(f=>f.size>0&&(f.type==="application/pdf"||/\.pdf$/i.test(f.name)))){
    formError("请选择一份旧版和一份新版 PDF。");return
  }
  selectFile("A",arr[0]);selectFile("B",arr[1]);
  setText("pickIntro","请核对新旧顺序。");

}
$("pairInput").onchange=e=>{
  const arr=Array.from(e.target.files);e.target.value="";
  if(arr.length)setPair(arr);
};
for(const id of ["A","B"]){
  listen("pick"+id,()=>$("file"+id).click());
  listen("remove"+id,()=>selectFile(id,null));
  $("file"+id).onchange=e=>{if(e.target.files[0])selectFile(id,e.target.files[0])};
  const well=$("well"+id);
  well.ondragover=e=>{e.preventDefault();well.classList.add("over")};
  well.ondragleave=e=>{if(!well.contains(e.relatedTarget))well.classList.remove("over")};
  well.ondrop=e=>{
    e.preventDefault();well.classList.remove("over");
    const arr=Array.from(e.dataTransfer.files);
    if(arr.length===1)selectFile(id,arr[0]);
    else if(readingOnly){formError("单份摘录一次只读一份 PDF。");return}
    else setPair(arr);
  };
}
for(const name of ["drop","dragover"])window.addEventListener(name,e=>e.preventDefault());
function advance(which,i,n){
  const order={old:[.01,.37,"读取旧版批注"],new:[.38,.39,"整理新版文字"],match:[.77,.14,"核对原文和上下文"],geometry:[.91,.09,"检查高亮范围"]}[which];
  setText("stage",order[2]);
  setText("stageDetail",i+" / "+n+(which==="match"||which==="geometry"?" 条":" 页"));
  $("stageBar").style.width=((order[0]+order[1]*i/Math.max(1,n))*100)+"%";
}
async function begin(oldFile,newFile,isDemo=false){
  if(abort||!oldFile||!newFile)return;
  formError("");
  const ctl=abort=new AbortController();
  step("processing");closeModal();
  setText("stage","准备本地阅读器");setText("stageDetail","无需上传文件");$("stageBar").style.width="1%";
  let loaded=null;
  try{
    await nextPaint();
    loaded=await compareFiles(oldFile,newFile,advance,ctl.signal);
    ctl.signal.throwIfAborted();
    if(loaded.a.bytes.length===loaded.b.bytes.length&&loaded.a.bytes.every((v,k)=>v===loaded.b.bytes[k]))
      throw Error("选择的两份 PDF 内容完全相同。请换成修订后的新版，以免重复添加批注。");
    project={...loaded,isDemo};
    active=0;mode="all";dirty=false;log=[];resetReviewView();
    step("work");
    if(!isDemo&&$("autoSafe").checked)carryReady();else paint();
  }catch(e){
    if(loaded){await loaded.a.destroy();await loaded.b.destroy()}
    project=null;
    step("home");
    if(!ctl.signal.aborted)formError(reportError(e));
  }finally{abort=null;$("cancel").disabled=false}
}
listen("swap",()=>{const {A,B}=files;selectFile("A",B);selectFile("B",A);toast("已交换新旧文件。")});
listen("start",()=>{
  if(!readingOnly&&!files.A&&!files.B)return $("pairInput").click();
  if(!files.A)return $("fileA").click();
  if(readingOnly)return inspectSource();
  if(!files.B)return $("fileB").click();
  return begin(files.A,files.B);
});
chooseTask(false);
listen("scan",()=>inspectSource());
listen("demo",()=>openExample(false));
async function openExample(advanced=false){
  if(project||abort||$("demo").disabled)return;
  $("demo").disabled=true;
  try{
    const keys=advanced?["deskA","deskB"]:["demoA","demoB"];
    const title=advanced?"风铃街服务指南":"潮汐岛观察手册";
    const [a,b]=await Promise.all(keys.map(async (k,i)=>new File([await resource(k)],title+(i?" · 修订版.pdf":" · 初版.pdf"),{type:"application/pdf"})));
    if(readingOnly){closeModal();await inspectSource(a);return}
    await begin(a,b,true);
    if(advanced&&project&&project.rows.length===12)navigate(7);
  }catch(e){formError(reportError(e))}
  finally{$("demo").disabled=false}
}
listen("cancel",()=>{if(abort){$("cancel").disabled=true;abort.abort()}});
async function backHome(){
  closeModal();closeSide();
  $("autoSafe").checked=false;homeControls();
  const prev=project;project=null;log=[];dirty=false;paintToken++;
  resetReviewView();put("list","");put("focus","");put("decision","");setText("topName","");formError("");step("home");
  await prev?.a.destroy();await prev?.b.destroy();
}
listen("restart",()=>{
  if(!dirty){void backHome();return}
  modal("更换文件？","<p>当前尚有未保存的核对记录。返回选择文件会清空本次进度。</p>",[["继续核对",closeModal],["保存进度",saveSession],["清空并返回",backHome,"danger"]]);
});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=true}});

setupReview();
