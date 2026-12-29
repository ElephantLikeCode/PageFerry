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
  hide("toast");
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
  '<h3>位置不确定怎么办？</h3><p>原文疑似删除或多处并列时，先不选位置。可选候选项，或搜索新版并依次点选首字、末字。也可以跳过，在核对清单里保留笔记。</p>'+
  '<h3>一句话中间插了表格怎么办？</h3><p>点“另找位置”，选“分段框选”，依次点矩形的两个对角，可选多处。点“接下一页”续选后半句。两页各有一处标记，笔记和回复只附在前一页。</p>'+
  '<h3>手写、图形和文本框怎么处理？</h3><p>笔迹、常见几何图形和普通文本框按页比对，同类标记合成一项核对。重复的底纸要自己核对页码。若保留原页顺序只有一种排法，可以一次核对多页。整本都是同样的纸时，先点一页的新版页码，看看能否连续对应。相同底纸互换位置无法识别，不确定时请逐页选择。纯粹缩放整张讲义或增加页边时，可以尝试迁移手写。图文改变或已有同类标记时不自动搬移。新版预览会叠加本组标记，可点“只看底图”来回对照。导出副本才写入标记。</p><h3>新版有签名怎么办？</h3><p>检测到数字签名标记时，页渡只提供独立的 XFDF 文字批注。它不包含 PDF，也不会修改原文件。阅读器或权限可能限制导入，回复关系可能因软件而异。此检查不验证签名真伪。</p><h3>如何保存？</h3><p>“导出副本”只加入已确认的批注，保留新版原有标记。可先预览实际生成的 PDF，在有变化的页面切换写入前和写入后。进度在关闭或刷新后清空，中途离开前请点“保存进度”，以后用相同的两份文件恢复。分享前请检查笔记、署名和附件。</p>'+
  '<h3>页面上的颜色能取出来吗？</h3><p>若旧版没有独立批注，点“尝试分离”。适合部分在可选文字上另画的线条，需一份排版一致的干净新版。试验功能限两份文件合计 108 MB、300 页。逐页看“只看笔迹”和“合上笔迹”，确认没有原图、漏笔或错行，再点“保留这页”。每页是一枚图章，不能拆回原来的笔画。选择只在本次窗口有效。</p>'+
  '<h3>可迁移的标记</h3><p>支持内嵌的高亮、下划线、删除线、波浪线、附带的评论与常见回复。有足够文字、原页在两版中都只出现一次且版式不变时，便签、插入符和关联的删除线也能自动带走。图章和复杂外观只保留可读记录。</p>'+
  '<p>扫描页上的独立高亮，能核实唯一原页、内容和底图时可以原位保留。局部对照中的蓝色仅用于预览，选择“预览写入后的 PDF”查看写入后的颜色。已经融进背景图片的标记和只存在于阅读器中的笔记无法直接读取。加密或有数字签名的新版不能写回。复杂排版请核对原页。</p>'+
  '<p class="samples"><button type="button" class="textLink" id="exampleOld">下载示例旧版</button><button type="button" class="textLink" id="exampleNew">下载示例新版</button></p><p class="small">页渡 PageFerry @RELEASE@ · MoonBit / PDF.js / pdf-lib</p></div>',
  [["第三方许可",async()=>saveBlob(await resource("terms"),"text/plain;charset=utf-8","PageFerry-LICENSES.txt"),"quiet"],["明白了",closeModal,"primary"]]);
  if($("helpExample"))listen("helpExample",()=>{chooseTask(false);openExample(true)});
  for(const [id,key,name] of [["exampleOld","demoA","初版"],["exampleNew","demoB","修订版"]])listen(id,async()=>saveBlob(await resource(key),"application/pdf","潮汐岛观察手册-"+name+".pdf"));
}
listen("deskDemo",()=>openExample(true));
listen("inkDemo",()=>openExample("ink"));
listen("passageDemo",()=>openExample("passage"));
listen("help",help);
listen("changes",()=>modal("页渡的版本变化",'<div class="guide">'+
  '<h3>0.9.9　页边的小图章</h3><p>如果两版底图一致，且差别只在空白页边的一枚静态小图章，可保留远离图章的独立标记。图章本身不会带入新版。涉及批复、来源和签章时，请以原件为准。</p>'+
  '<h3>0.9.8　断开的单词</h3><p>检查断词两边的印刷行、完整拼写和段落。预印本换了页眉日期时，额外核对论文编号和正文。仍需留意文字相同、上下文含义已变的段落。</p>'+
  '<h3>0.9.7　文本框里的字与图</h3><p>部分批注用图片显示文字，另存一份可编辑的文本。页渡会分别保留显示效果和文字，若透明区域藏有颜色则留在原件。请核对两者是否一致，编辑后可能重新排版。另支持两种常用编码里的弯引号等标点。</p>'+
  '<h3>0.9.6　图中有字的页面</h3><p>分离笔迹时，有些插图的字宽在保存后多了几位小数。页渡会对照字体文件、图形和两种尺寸的底稿。通过核验的页面仍需你确认，导出后是可独立删除的图章。</p>'+
  '<h3>0.9.5　继续编辑副本</h3><p>补齐副本中空缺的 PDF 索引项，方便在别的阅读器中再次保存。导出后请保留原稿。</p>'+
  '<h3>0.9.4　同一篇预印本</h3><p>当页眉中的版本日期改了，额外核实论文标识、原句、段落和选区，减少由页眉变化引起的暂缓。</p>'+
  '<h3>0.9.3　批注的署名和外观</h3><p>复查手写、线条和文本框的显示方式。核对清单中一项可以代表同页的多个标记。</p>'+
  '<h3>0.9.2　工程图和换页</h3><p>对照整页内容与绘图指令，识别部分等比缩放或旋转后的图纸。碰到相同图纸的多个副本时，保留给你判断。</p>'+
  '<h3>0.9.0　可删除的纸面笔迹</h3><p>部分阅读器把手写线条画在正文的单独图层里。可以用干净原稿对照，逐页核对后恢复外观。已经和照片合为一体的笔迹无法这样分离。</p>'+
  '<h3>0.8.8　落笔位置直接看</h3><p>核对手写和文本框时，可以在新版上叠加本组标记，放大查看，也可以随时切回底图。导出前还能检查整份副本。</p>'+
  '<h3>0.8.7　讲义换了纸张大小</h3><p>给讲义加上笔记区，或把原页等比缩放时，页渡会检查整页图文。能核实原页、比例和位置的手写笔迹会随页调整，导出后仍可编辑。原页被裁剪、重新排版或转成图片时，这条规则不适用。</p>'+
  '<h3>0.8.6　试着分离纸面笔迹</h3><p>扫描件里已经和纸张合为一张图片的线条无法取出。有些阅读器把彩笔单独画在正文上。没有读到独立批注时，点“尝试分离”，逐页核对旧稿、笔迹和新版，自己决定哪些页需要保留。</p>'+
  '<h3>0.8.5　混排笔记</h3><p>部分中英混排的文本框现在也能一起迁移。只处理能核实字体和外观的标记，原来就没有显示的字形无法补齐。正文和字的位置相同的重复页，即使缩略图略有差别，也会留给你核对。</p>'+
  '<h3>0.8.4　页边的文本框</h3><p>同一页的普通文本框可以一起带过去。原文、署名和已核实的外观按原坐标写入，重新编辑时排版可能变化。有一条无法核实，同页其他符合条件的文本框仍可迁移。</p>'+
  '<h3>0.8.3　中文书中的短划线</h3><p>在换了页码的书中，多核对同一段的上下文和分行。多处都像原文时，留给你选。</p>'+
  '<h3>0.8.2　整页重新渲染</h3><p>部分扫描件重印成较小的无损图片，图上的笔记也能原位保留。只处理页面尺寸、绘制指令和位置一致，且整张图可逐像素重建的情况。重新拍照、裁切或校正歪斜后，仍需人工核对。</p>'+
  '<h3>0.8.1　核对项和实际标记</h3><p>一页上的手写可以一起核对。现在确认前就能看到这些核对项对应多少个标记。引入封面后，未匹配的扫描页也会说明为什么暂缓。</p>'+
  '<h3>0.8.0　高亮与笔迹</h3><p>在保留原位置的高亮上，识别一类圆头轮廓并重画。其他高亮的边缘仍可能因阅读器不同而变化。</p>'+
  '<h3>0.7.9　压缩过的手写页</h3><p>扫描图通过核实后，笔迹也能跟过去。有两张相似的底图时会先停下，即使其中一张没压缩过。</p>'+
  '<h3>0.7.8　渐进式 JPEG</h3><p>在本机重做一次特定的 JPEG 压缩，完整比对重建文件里的图像字节。只有画法和位置也相同才允许原位迁移。</p>'+
  '<h3>0.7.7　扫描页复查</h3><p>小图不足以区分时，另看细节并检查相似副本。页内多一层印章或图像移动了位置，仍不会自动带走批注。</p>'+
  '<h3>0.7.6　保留整页上的原标记</h3><p>删页后，别处相同的一句话也可能指向这里。会额外检查整页的字形、画面和独立文字。能确定原页时带走它的批注，其他找不到唯一落点的标记继续留在待办。</p>'+
  '<h3>0.7.5　按名称核对</h3><p>同一页多次改名，其他文字和独立编号吻合时，可以按原名与新名核对。每组单独勾选，查看笔记后再决定是否带走这一组。支持撤销。</p>'+
  '<h3>0.7.4　插页与批注编号</h3><p>部分手册只因增加页面而改了页眉里的页码。现在会比对整本旧页的顺序、标记所在页的字形和画面。PDF 副本会尽量沿用无冲突、格式简单的原批注编号。</p>'+
  '<h3>0.7.3　大幅扫描件</h3><p>分段核对扫描图，减轻整页解压的内存负担。无法完成核对的页面继续留在待办。</p>'+
  '<h3>0.7.2　同一栏的新说法</h3><p>同页多个位置能相互印证时，标出同一栏里的改写，保留其他候选供检查。</p>'+
  '<h3>0.7.1　多条对照</h3><p>遇到好几处改写时，可以把只有一个候选的文字批注并排看。勾选要保留的，其他继续留在待办。看完这一组后可以一次勾选整组。这些都记作你的确认，可以一次撤销。</p><h3>0.7.0　扫描件降低了分辨率</h3><p>整页尺寸没变，扫描图略微缩小时，尝试从旧图重做新版的图像。只有页面指令和位置相同、重做出的整幅图与新版逐像素相同，才会自动带走批注。不会仅凭页面相似就认定位置。</p><h3>0.6.9　扫描图换了格式</h3><p>扫描件从 JPEG 解码成无损彩色图片后，只要能核对到每个像素，仍可按原位带走标记。相似副本、改动的页面和无法核对的图片会留给你。</p><h3>0.6.8　扫描图重新压缩后</h3><p>对部分单图扫描件，按新版的 JPEG 设置重新压缩旧图。只有整张图逐像素相同，且页面指令、尺寸与位置都能核对时，才带走独立划线。图片太大、出现相似副本或无法复现压缩时，这条规则不生效。</p><h3>核对引文和期刊页眉</h3><p>论文换了引文编号时，会查两份参考文献，核对编号指向。期刊页眉改了年份，也会查看其他页上的作者、卷号和页码。正文或出处存疑的部分仍留给你。</p><h3>0.6.7　打开就能看原图</h3><p>扫描件直接并排显示旧标记和新版位置。点“整页”查看上下文。未核实的页面保留在待办中。</p><h3>0.6.6　扫描页上的高亮</h3><p>新增封面或调换页序后，仍能认出原样保留的扫描页。页面、图片和坐标都通过核对时，按原位保留独立批注。已印进图片的颜色仍无法分离。</p><p>审稿件的行号和手册的章节标签也会单独核对。</p><h3>0.6.5　原句也要有前后文</h3><p>长句完整保留时，分别核对两端的原文。同一句被挪到另一处，周围没有足够相同的字句，就交给你确认。</p><h3>0.6.4　连续的笔记页</h3><p>小笔记本全是同样的纸时，先指定其中一页。若原页都能连续对应，可以查看页码表，确认后一并保留。不会代选页码。</p><h3>0.6.3　整本核对页序</h3><p>相同底纸常常有好几页。只有整本的原页都在、按顺序只排得出一种对应关系时，才会请你核对页码表。保留或撤销都只用一次。原页的分段插入符也可以随稿迁移。</p><h3>0.6.2　小节与原文</h3><p>短标记同时核对两侧的原文和所属标题。编号变动时可用目录核对小节。在原页迁移便签时，遇到渲染不一致会再次验证底图。</p><h3>0.6.1　原页坐标</h3><p>处理页面边界重新保存时的微小舍入差异。校验原字形和底图后保留原始落点。写副本时保留原页面内容流。</p><h3>0.6.0　便签和成组修改</h3><p>新旧文件里都只有一张对应页，并且文字、字形位置和底图完全一致时，带走原位便签、插入符和关联的删除线。正文变化、同页有冲突或缺少关联时，请对照旧版。</p><h3>0.5.9　换行后的短标记</h3><p>两侧长段原文各自只出现一次，且能核对原来的段落归属时，可以自动带走其中的短词和数字。</p><h3>0.5.8　核对页首标题</h3><p>表格和手册沿用同一段话时，核对页首的部门或适用范围。标题有变时暂缓自动迁移。恢复旧进度时也会重新检查自动项。</p>'+
  '<h3>0.5.4　原句跨页也能接上</h3><p>中间插了图表时，试着找回前后两段。点页码检查选区，也可以用“分段框选”和“接下一页”手选。短标记会分别核对两侧的文字。</p>'+
  '<h3>0.5　手写按页走</h3><p>同一张底图的笔迹和常见图形按页处理。遇到重复底图，先选新版页码。分开的高亮保留间隔，跨行改写会尝试找回整句。下载前可以抽查写入后的 PDF，遇到数字签名可单独保存文字批注。</p>'+
  '<h3>0.4　只核对有疑问的批注</h3><p>选好两份文件，勾选“自动迁移核对一致的批注”。打开后直接看剩余项。换行或页码改变，仍能结合整页和上下文确认更多短标记。可抽查或整批撤销。</p>'+
  '<h3>0.3　看清改了什么</h3><p>一处只显示一组新旧文字。可以从改动总览跳到任一批注。新版多写了一段时，优先保留原来标出的短语，较长的范围仍可手选。</p>'+
  '<h3>0.2　避免贴错地方</h3><p>原句挪到别的章节时，结合前后文找回改写的位置。出现多处相似内容，留给你选。</p>'+
  '<h3>0.1　把批注带过去</h3><p>在本地读取两份 PDF，核对高亮、划线和笔记，保存一份新副本。</p></div>',
  [["关闭",closeModal],["试试跨页示例",()=>{chooseTask(false);openExample("passage")},"primary","versionDemo"]]));
listen("moreInfo",()=>modal("支持哪些批注？",
  '<div class="guide"><h3>跟随文字迁移</h3><p>高亮、下划线、删除线和波浪线。常见的评论和回复可以一起带走，导出前可修改笔记。</p>'+
  '<h3>页边便签与成组修改</h3><p>原页唯一且文字位置、底图都没变时，便签和常见插入标记可以自动带走。成组替换会连同删除线写入 PDF。位置无法核实时，便签可手动放置，成组修改请保留原件。</p>'+
  '<h3>手写与常见图形</h3><p>底图、尺寸和方向都吻合时，可带走手写、直线、矩形、椭圆、折线和多边形。重复或空白底图须核对页码。整页缩放或加宽时，只移动能核对的手写笔迹。图章、复杂外观和带回复的图形只保留可读记录。</p>'+
   '<h3>文本框</h3><p>底图一致时，普通文本框按页保留文字和已核实的外观。再次编辑时，阅读器可能重排富文本。锁定、引线不完整、缺少所用字体或无法核实外观的文本框只保留记录。</p>'+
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
  hide("passageDemo",read);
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
  const order={old:[.01,.37,"读取旧版批注"],new:[.38,.39,"整理新版文字"],match:[.77,.06,"核对原文和上下文"],sheets:[.83,.06,"逐页比对底图"],pens:[.89,.07,"核对手写、图形和文本框"],geometry:[.96,.04,"检查高亮范围"]}[which];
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
    if(!ctl.signal.aborted){
      formError(reportError(e));
      if(e?.tryLayer&&!isDemo&&!readingOnly)offerLayerReview(oldFile,newFile);
    }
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
    const keys=advanced==="passage"?["passageA","passageB"]:advanced==="ink"?["inkA","inkB"]:advanced?["deskA","deskB"]:["demoA","demoB"];
    const title=advanced==="passage"?"岩岸小志":advanced==="ink"?"野外观察簿":advanced?"风铃街服务指南":"潮汐岛观察手册";
    const [a,b]=await Promise.all(keys.map(async (k,i)=>new File([await resource(k)],title+(i?" · 修订版.pdf":" · 初版.pdf"),{type:"application/pdf"})));
    if(readingOnly){closeModal();await inspectSource(a);return}
    await begin(a,b,true);
    if(advanced===true&&project&&project.rows.length===12)navigate(7);
    if(advanced==="ink"&&project){const first=project.rows.find(r=>r.pens);if(first)navigate(first.index)}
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
