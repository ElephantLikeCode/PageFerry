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
  modal("怎样把批注带到新版？",'<div class="guide"><h3>先选两个文件</h3><p>旧版含你已做的标记，新版是希望继续阅读的文件。只有一份文件也可以。先选旧版，再点“查看旧版批注”，可以搜索并保存 Markdown 摘录。可在浏览器断网时操作。文件只在本机内存中处理，关闭或刷新页面会清空进度。</p>'+
  (project?'':'<h3>旧句挪到另一页，会贴错吗？</h3><p>试试风铃街的第 8 条规则。切换“改写”和“同文”两个候选，看看哪一个属于常设服务点。<br><button class="textLink" id="deskDemo">打开跨页对照示例</button></p>')+
  '<h3>核对重点和笔记</h3><p>支持 PDF 内嵌的高亮、下划线、删除线、波浪线，以及附在它们上的文字评论和常见回复。原文和周边文字对得上时可以批量确认。内容改过、位置不明或标记已存在时，建议打开新旧原页再决定。跨页候选可切换前后两页查看，导出时会分成两个标记，笔记只放在前页。</p>'+
  '<h3>可以自己选位置</h3><p>点“另找位置”搜索新版中的词句，或在新版原页上选中起止文字。找不到时可以跳过，另存核对清单保留笔记。文字层的顺序与页面不一致时请优先查看原页。</p>'+
  '<h3>导出一份新文件</h3><p>只写入你确认的标记，并保留新版已有的批注。原件不会被覆盖。导出前请留意笔记和作者姓名会跟随批注写入。已有数字签名或加密的新版无法直接写回。需要中途离开时，可在“导出副本”里点“保存进度”。下次选同一对 PDF 并开始核对，再在该菜单恢复。</p>'+
  '<h3>目前的边界</h3><p>扫描图、已压平的批注以及只存在于阅读器数据库里的笔记无法直接定位。独立便签可手动放在新版页面上。手写、图章和图形可在清单中查看记录，暂不照搬。复杂排版、竖排、公式和换行改写请逐项检查。匹配结果没有经过人工语义审核。</p>'+
  '<p class="samples"><button type="button" class="textLink" id="exampleOld">下载示例旧版</button><button type="button" class="textLink" id="exampleNew">下载示例新版</button></p><p class="small">页渡 PageFerry 0.1 · MoonBit / PDF.js / pdf-lib</p></div>',
  [["第三方许可",async()=>saveBlob(await resource("terms"),"text/plain;charset=utf-8","PageFerry-LICENSES.txt"),"quiet"],["明白了",closeModal,"primary"]]);
  if($("deskDemo"))listen("deskDemo",()=>openExample(true));
  for(const [id,key,name] of [["exampleOld","demoA","初版"],["exampleNew","demoB","修订版"]])listen(id,async()=>saveBlob(await resource(key),"application/pdf","潮汐岛观察手册-"+name+".pdf"));
}
listen("help",help);listen("moreInfo",help);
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
function selectFile(id,file){
  formError("");
  if(file&&(!file.name.toLowerCase().endsWith(".pdf")&&file.type!=="application/pdf")){
    formError("请选择 PDF 文件，或先将文档导出为 PDF。");return;
  }
  if(file&&!file.size){formError("这个文件是空的，请重新选择。");return}
  files[id]=file;
  $("well"+id).classList.toggle("ready",!!file);
  $("pick"+id).title=file?.name||"";
  $("file"+id).value="";
  setText("name"+id,file?.name||(id==="A"?"带有高亮、划线或笔记的原文件":"要接收这些批注的文件"));
  put("hint"+id,file?icon("check")+fsize(file.size)+" · 重新选择":icon("tray")+'<span>选择文件<span class="dragtip">或拖到这里</span></span>');
  hide("remove"+id,!file);$("start").disabled=!files.A||!files.B;
  hide("swap",!files.A||!files.B);
  hide("demo",!!files.A);hide("scan",!files.A);

}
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
    else if(arr.length===2){
      if(!arr.every(f=>f.size>0&&(f.type==="application/pdf"||/\.pdf$/i.test(f.name)))){formError("请同时拖入两份有效的 PDF 文件。");return}
      selectFile("A",arr[0]);selectFile("B",arr[1]);toast("已按拖入顺序放置，请确认新旧文件。")
    }
    else formError("请选择一份旧版和一份新版 PDF。");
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
      throw Error("选择的两份 PDF 内容完全相同。请在右侧换成修订后的新版，以免重复添加批注。");
    project={...loaded,isDemo};
    active=0;mode="all";dirty=false;log=[];
    step("work");paint();
  }catch(e){
    if(loaded){await loaded.a.destroy();await loaded.b.destroy()}
    project=null;
    step("home");
    if(!ctl.signal.aborted)formError(reportError(e));
  }finally{abort=null;$("cancel").disabled=false}
}
listen("swap",()=>{const {A,B}=files;selectFile("A",B);selectFile("B",A);toast("已交换新旧文件。")});
listen("start",()=>begin(files.A,files.B));
listen("scan",inspectSource);
listen("demo",()=>openExample(false));
async function openExample(advanced=false){
  if(project||abort||$("demo").disabled)return;
  $("demo").disabled=true;
  try{
    const keys=advanced?["deskA","deskB"]:["demoA","demoB"];
    const title=advanced?"风铃街服务指南":"潮汐岛观察手册";
    const [a,b]=await Promise.all(keys.map(async (k,i)=>new File([await resource(k)],title+(i?" · 修订版.pdf":" · 初版.pdf"),{type:"application/pdf"})));
    await begin(a,b,true);
    if(advanced&&project&&project.rows.length===12)navigate(7);
  }catch(e){formError(reportError(e))}
  finally{$("demo").disabled=false}
}
listen("cancel",()=>{if(abort){$("cancel").disabled=true;abort.abort()}});
async function backHome(){
  closeModal();closeSide();
  const prev=project;project=null;log=[];dirty=false;paintToken++;
  put("list","");put("focus","");put("decision","");setText("topName","");formError("");step("home");
  await prev?.a.destroy();await prev?.b.destroy();
}
listen("restart",()=>{
  if(!dirty){void backHome();return}
  modal("更换文件？","<p>当前尚有未保存的核对记录。返回选择文件会清空本次进度。</p>",[["继续核对",closeModal],["保存进度",saveSession],["清空并返回",backHome,"danger"]]);
});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=true}});

setupReview();
