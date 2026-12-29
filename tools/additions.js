// Exploratory panels kept separate from the locked paper experiments.
const row05=(panel,test,tool)=>panelRows(panel)?.[test]?.[tool];
const warn05=z=>Object.values(z?.unsafe||{}).reduce((a,b)=>a+b,0);
const ident05=y=>y==="pf083"||y==="pf078"||y==="pf082"||y==="pf079"?"ferry":"";
const label05=k=>tools[k]||k;
const one05=(x,n)=>num(x)+" / "+num(n);
function absent05(id,label){
  if(!data.preview)throw Error("Missing result "+id);
  return waitPage(id,label);
}
function chooseTool(){
  return sheet("which","先选对工具","WHAT CHANGED",`
  <h2>先看新版动了哪里</h2>
  <p class="lede">如果只看一个数字，整页搬动、句子改写和手写笔记很容易混在一起。先选最接近你文件的那一行。</p>
  <div class="guide05">
    <div><h3><a href="#assist">论文有删改</a></h3><p>想少看待办，先试 Gamma 的提示。有些没提示的标记仍然放偏。要控制这类风险，可以用页渡自动迁移后只看待办。<a href="#budget">按核对条数比较</a></p></div>
    <div><h3><a href="#other">只插入几页</a></h3><p>已知页序，原图和正文位置没动，可以直接用 Cloner 的页码映射。只靠同页复制能很好处理原件，但会在插页后整批错位。</p></div>
    <div><h3><a href="#desk">手册里反复改名</a></h3><p>名称换了，笔记是否仍适用需要自己判断。页渡能把同一名称下的文字列在一起。只有局部内容改写时，先看<a href="#queue">对照卡</a>。</p></div>
    <div><h3><a href="#cjk">中文书换版</a></h3><p>标题里的一个字常会重复。这里按目录目标和正文位置核对。也看<a href="#shelf">另取的中英文手册</a>。<a href="#adapter">看旧批注转入中的损失</a></p></div>
    <div><h3><a href="#editor">扫描件变小了</a></h3><p>页渡可以复原部分压缩、缩图和<a href="#reprints">整页重印</a>操作。重新拍照、旋转或裁切后可能整页暂缓。有文字层时另看<a href="#recognition">文字识别对照</a>。</p></div>
    <div><h3><a href="#freehand">手写和画圈</a></h3><p>先检查笔迹还是可单独选取的 PDF 批注。页渡按页保留可核实的原坐标。底纸重复要核对页序。另看<a href="#freeText">原生文本框</a>和<a href="#field">300 条批量测试</a>。</p></div>
  </div>
  <p class="note">实际使用请保留原件，先导出一份副本，再打开抽查重要的数字、公式和改写。测试中的程序都不知道正确位置，给定答案的实验会单独说明。</p>`,
  "按改动类型阅读 · 部分章节为同一份材料的回测");
}
// Hypothetical: all unreviewed flags are withheld, reviewed placements
// are perfect. Equal expected weight within each of two queues. No
// time model or assumed relationship between rank and difficulty.
function budgetEstimates(k){
 const q=more.assist;
 return ["pf066","gamma"].map(tool=>{
   const v=q[tool],n=v.total,w=v.flagged,b=n-w;
   const miss=tool==="pf066"?lastSet.results.pf066.miss:lastSet.results.gamma_plain.miss;
   if(v.flagged_fix+miss!==v.fix||n!==lastSet.results[tool].n||w!==(tool==="pf066"?n-lastSet.results.pf066.exact-miss:n-lastSet.results.gamma_plain.exact-miss))throw Error("Review population mismatch");
   const reviewed=Math.min(k,w),again=Math.max(0,Math.min(k,n)-w)/b;
   const correction=v.flagged_fix*(reviewed/w)+miss*again;
   const left=miss*(1-again),open=w-reviewed;
   return {tool,ok:n-left-open,off:left,open,correction};
 });
}
const expectation=x=>Math.abs(x-Math.round(x))<1e-6?fmt(Math.round(x)):x.toFixed(1);
function readBudget(k){
 const a=budgetEstimates(k);
 return line(["工具","写对","偏差","仍暂缓","需重选"],a.map((v,i)=>[i?"":"ferry",i?"Gamma":"页渡",...[v.ok,v.off,v.open,v.correction].map(expectation)]),"compareStack");
}
function wireBudget(){
 const x=$("howMany");if(!x)return;
 const update=()=>{
   const k=+x.value;$("numNow").textContent=fmt(k);
   $("decisions").innerHTML=readBudget(k);
   x.setAttribute("aria-valuetext",k+" 条");
   for(const btn of document.querySelectorAll("[data-proof]"))btn.setAttribute("aria-pressed",String(Number(btn.dataset.proof)===k));
 };
 x.addEventListener("input",update);
 for(const btn of document.querySelectorAll("[data-proof]"))btn.addEventListener("click",()=>{x.value=btn.dataset.proof;update()});
 update();
}
function budgetPage(){
 if(!more.assist||!lastSet)return absent05("budget","只复核一部分");
 const a=more.assist.pf066,b=more.assist.gamma;
 const points=[0,100,b.flagged,a.flagged,a.total];
 const labels=["起点","先看 100 条","查完 Gamma 提示","查完页渡待办","全部核对"];
 const chart=points.map(k=>["",fmt(k),...budgetEstimates(k).flatMap(v=>[v.ok,v.off,v.open].map(expectation))]);
 return sheet("budget","只复核一部分","REVIEW BUDGET",`
 <h2>抽出时间，只能看 100 条</h2>
 <p class="lede">两边都先核对收到提醒的批注，再抽查自动放置的批注。还没看过的提醒暂时不写。你能检查的条数，直接影响最后能带走多少。</p>
 <div class="screen sliderArea">
 <label for="howMany">可以检查 <strong id="numNow">100</strong> 条，合计 ${num(a.total)} 条</label>
 <input id="howMany" type="range" min="0" max="${a.total}" value="100">
 <div>${points.map((k,i)=>`<button type="button" data-proof="${k}">${labels[i]}</button>`).join("")}</div>
 <div id="decisions" aria-live="polite"></div></div>
 <h3>在几个关键位置试算</h3>
 <p class="caption">每一行使用相同核对条数。前三项看页渡 0.6.6，后三项看 Gamma 0.5.7。小数表示平均预期。</p>
 ${line(["已看条数","页渡对","页渡偏差","页渡暂缓","Gamma 对","Gamma 偏差","Gamma 暂缓"],chart,"dense compareStack estimates")}
 <div class="chapters"><div><h3>赶时间</h3><p>先看 100 条，Gamma 预计能写对 712 条，页渡 614 条。Gamma 留下 5 条未提示的偏差。页渡还要看 174 条才处理完自己的待办。</p></div>
 <div><h3>要逐条确认</h3><p>检查完 ${a.total} 条，假定人能找出每一个正确位置，两款工具都能全部放对。页渡需要重选 ${a.fix} 处，Gamma 需要 ${b.fix} 处。改位置和读一遍所花的时间可能差很多。</p></div></div>
 <p class="note">这项试算沿用<a href="#assist">逐条复核</a>的结果。假设每个队列内随机选取、每次检查都能纠正偏差。实际使用没有标准答案。表内条数不代表点击次数或用时。</p>`,
 "同一组 788 条 · 根据实测推算平均结果");
}


function deskStudy(){
 const all=panelRows("branches"),desk=panelRows("desk78-branches"),rename=panels05.names78;
 if(!all||!desk||!rename)return absent05("desk","几百条批注");
 const modes=[["stationary","mbstill","原稿不变"],["order","mbsort","只换顺序"],["rename","mblabel","改名换页"],["revision","mbchanges","改写和删句"],["gaps","mbmissing","删页和重页"]];
 const cells=z=>num(z.exact)+" / "+bad(z.miss);
 const lines=modes.map(([t,x,y])=>{
   const f=desk[x].pf078,r=all[t];
   return ["",y,fmt(f.n),cells(f),cells(r.gamma),cells(r.gamma_plain),cells(r.fixed)];
 });
 const renamed=rename.groups.rename.pf078_names;
 const operation=rename.action.rename;
 const load=desk.mbchanges.load;
 const a=desk.mbmissing.pf078,b=all.gaps.gamma_plain;
 return sheet("desk","一份手册，五种改法","252 NOTES  /  36 LOCATIONS",`
 <h2>252 条笔记要点多少次？</h2>
 <p class="lede">自制的阅览室登记册有 36 个地点，每处 7 条批注。分别换页、改名、改写条款和删掉地点。先看不碰任何待办的结果。单元格为「对上 / 偏差」。</p>
 ${line(["新版","可定位","页渡","Gamma","无提示","按页复制"],lines,"dense compareStack")}
 <p class="caption">页渡 0.7.8 通过网页加载后勾选自动迁移。无提示为 Gamma 事后过滤，按页复制为 Cloner。删页、重页和删除的语句不在可定位分母里，误放情况见下方。</p>
 <div class="leader"><div><strong>${num(operation.actions)}</strong><span class="of"> 组</span><span class="key">由你判断改名后是否仍是同一处</span></div>
 <div class="legend"><h3>改名时 Gamma 更省事</h3><p>Gamma 自动放对了 252 条。页渡没有自动认定名称对应关系。在身份已知的练习里，逐组确认后能保留 ${num(renamed.exact)} 条。每组可以先看原评论。</p></div></div>
 <div class="chapters"><div><h3>改写时要读内容</h3><p>页渡自动处理 72 条。余下可以放置的 ${load.checked} 条分布在 ${load.screens} 屏对照中，模拟全勾选后全对。Gamma 无提示的标记有 ${bad(all.revision.gamma_plain.miss)} 条偏差。这样的整齐表格对结构比对很有利。</p></div>
 <div><h3>删除和重复</h3><p>63 条被删，63 条有两份原页，这 126 条都应暂缓。页渡写入 ${warn05(a)} 条，Gamma 即使剔除提醒仍放了 ${bad(warn05(b))} 条。每个地点的笔记相互关联。</p></div></div>
 <p class="note">36 是分组判断数。打开对话框、勾选、确认或展开原笔记都可能产生额外操作。网页不会代替读者确认改写内容。</p>`,"模拟演示 · 人工确认不计自动命中");
}
function queueStudy(){
 const all=[["main","confirm","原对照"],["fresh","hold","另取 16 对"],["final50","hold","末组 42 对"]];
 const v=all.every(([k])=>panelRows("desk78-"+k))?"78":"73";
 const tag="pf0"+v,rows=all.map(([k,g,t])=>{
  const info=row05("desk"+v+"-"+k,g,tag),d=row05("desk"+v+"-"+k,g,"load");
  return info&&[t,info,d];
 });
 if(rows.some(v=>!v))return absent05("queue","批量复核");
 const detail=rows.map(([name,r,d])=>["",name,fmt(r.n),fmt(r.exact),bad(r.miss),d.checked,d.screens,d.remaining]);
 const risk=rows.map(([name,r,d])=>["",name,d.exact,bad(d.wrong),d.near,pct(d.exact,d.checked),d.failures]);
 const [,item,ctrl]=rows.at(-1);
 return sheet("queue","批量核对","FROM FILE PICKER TO DOWNLOAD",`
 <h2>排成一屏，能直接全选吗？</h2>
 <p class="lede">在整齐的样表上行得通。换成真实论文，全选就会引入偏差。页渡把需要读原文的候选集中显示，每屏最多五条，默认不勾选。</p>
 ${line(["测试","总数","自动对","自动偏","对照卡","屏数","余下"],detail,"dense compareStack")}
 <p class="caption">${tools[tag]} 离线版。程序用文件选择器导入两份 PDF，启用自动迁移，下载后读取实际写入位置。屏数是每份论文依次查看所用屏数之和。「余下」是看完所有卡片后仍无明确决定的批注。</p>
 <h3>再做一次最不谨慎的操作</h3>
 <p>把每屏所有建议都勾选，保存进度并重新下载。下表只看被勾选的卡片，不把自动完成的批注算进来。</p>
 ${line(["测试","新增对上","新增偏差","宽松对上","严格比例","失败文件"],risk,"dense compareStack")}
 <div class="leader"><div><strong>${ctrl.wrong}</strong><span class="of"> / ${ctrl.checked}</span><span class="key">末组全部勾选后新增的偏差</span></div>
 <div class="legend"><h3>保留人的最后决定</h3><p>这组已有 ${item.exact} 条自动放对。卡片里有 ${ctrl.exact} 条无需重新定位，但读者要先确认内容。遇到否定词、单位、日期和数字变化，建议看整页。</p></div></div>
 <p class="note">本次为回测。首选位置、可批量核对的建议以及自动写入是三个不同集合。只按最终写回的位置计分，屏数没有换算为节省时间。</p>`,"批量操作的风险 · 不把全选算作自动");
}
function bookStudy(){
 const s=panels05.hanbook;if(!s)return absent05("cjk","中文教材");
 const t=s.groups.reviews.results,u=s.flow,base=t.pf078;
 const lines=Object.entries(u).map(([k,case_])=>{
   const o=s.books[k],v=case_.versions;
   const score=name=>num(o[name][0])+" / "+bad(o[name][1]);
   return ["",esc(v[0])+" → "+esc(v[1]),o.pf078[2],score("pf078"),score("gamma"),score("gamma_plain"),score("exactmap")];
 });
 const flow=Object.values(u).reduce((acc,k)=>acc+k.links,0);
 const section=["pf058","pf078","gamma","gamma_plain","hypothesis","exactmap","maforn","pdfanno"].map(k=>{
   const a=t[k];return [ident05(k),label05(k),num(a.exact),bad(a.miss),num(due(a)),num(a.near),num(a.unverified)];
 });
 return sheet("cjk","同一本中文教材","FIVE EDITION PAIRS",`
 <h2>从小标题到整段中文</h2>
 <p class="lede">从 ${sourceLink("https://github.com/CTeX-org/lshort-zh-cn/releases","CTeX 社区的 LaTeX 入门教材")}中取十个公开版本。按目录位置选择标题、短词和正文。第一张表的页渡为 0.7.8。各列为「对上 / 偏差」。</p>
 ${line(["版本","可验证","页渡","Gamma","无提示","原坐标"],lines,"dense compareStack")}
 <p class="caption">每个版本只出现一次，五对仍属于同一本书。无提示为 Gamma 剔除警告后的结果，原坐标是 Cloner 对应配置。旧编号不代表同一个位置。</p>
 <h3>${fmt(flow)} 处计划位置，制成 ${fmt(base.total)} 条高亮</h3>
 <p>目录、页内文字和坐标都能独立核对的有 ${fmt(base.n)} 条。另有 ${base.unknown} 条只能统计是否放置。下表前四列只看能核对的，最后一列单列未核实的放置。</p>
 ${line(["工具","对上","偏差","未定位","F1 ≥ 90%","未核实放置"],section,"dense compareStack")}
 <p class="note">页渡 0.7.8 自动对上 ${pct(base.exact,base.n)}。Hypothesis 仅定位。<a href="#titles">后续标题实验</a>另列。<a href="#compare" data-group="hanbook">查看所有工具</a>，或看<a href="#adapter">导入会带来多少偏差</a>。原教材按项目说明适用 GFDL 1.3。</p>`,"测试位置由程序放置 · 同书各版相关");
}
function boxStudy(){
 const obj=panels05.hanbook,raw=obj?.boxes,aux=obj?.window;
 if(!raw||!aux)return absent05("adapter","核对转入");
 const tags=["zotero","zotero_boxes","zotero_top","zotero_top_boxes","margin11","margin11_boxes","margin11_top","margin11_top_boxes"];
 const rows=tags.map(k=>{const z=raw[k];return ["",tools[k],num(z.inputKnown),num(z.exact),bad(z.miss),num(due(z)),num(z.near)]});
 const m=aux.detail,case_=m.pf078,c=aux.counts;
 const extra=["pf078","gamma","gamma_plain"].map(k=>["",label05(k),m[k].placed,m[k].exact,m[k].other,m[k].open,m[k].held]);
 return sheet("adapter","检查转入和参考位置","SOURCE SELECTIONS",`
 <h2>旧版还原错了，后面也会偏</h2>
 <p class="lede">两个 Zotero 插件平常处理阅读器里的批注。为了比较 PDF 中的高亮，先用同一个阅读组件恢复旧选区，再补测直接保留原 PDF 框和文字。两路都不接触真实资料库。</p>
 ${line(["输入与策略","旧框对上","新版对上","偏差","暂缓等","宽松对上"],rows,"dense compareStack")}
 <p class="caption">均以 1,121 条已知正例为准。「原框」是在看到转入偏差后追加的适配。首选包含弱候选。插件给的是位置建议，这些数字包含转入时的损失，不能直接推断真实阅读器的表现。</p>
 <h3>那 222 条没有答案的高亮呢？</h3>
 <p>不读预测结果，单独查找两版中唯一且连续的完整选区和前后文。${case_.supported} 条得到额外线索。下表「吻合」「不同」仅比较这些线索，未写表示有线索但没有放置。</p>
 ${line(["工具","总放置","吻合","不同","仍无证据","未写"],extra,"dense compareStack")}
 <p class="note">用已知答案反查，线索与主参考有 ${c.conflict||0} 处冲突。小节标题和新加的小标题可能包含同样的字。该方法本身也偏好未改写的原句，因此不改主分数。</p>`,"事后交叉检查 · 未重新计分");
}
function referenceStudy(){
 const panel=panels05.references;
 if(!panel)return absent05("quotes","审稿引文");
 const d=panel.flow,t=groups.references.results,f=groups.references.info;
 const marks=t.pf078,nominees=["pf058","pf068","pf078","gamma","gamma_plain","zotero","margin11","margin","hypothesis","pdfanno","cloner","align","maforn","pf078_all","gamma_all"];
 const entries=nominees.filter(k=>t[k]).map(k=>{
    const a=t[k];
    return [ident05(k),label05(k),a.exact,bad(a.miss),a.defer+a.noGeom,a.fail+a.block,a.near,num(a.unverified)];
 });
 return sheet("quotes","公开评审引用的句子","F1000RD  /  REVISION",`
 <h2>评审指出的那句话还在吗？</h2>
 <p class="lede">从 ${sourceLink("https://github.com/UKPLab/f1000rd/tree/77555d5c138bd770ccd9048b94cc3b2b0637b0be","UKP Lab 的 F1000RD")} 找出评审引用的稿件原句。134 份 PDF 分为 67 对，制成高亮的有 ${f.active} 对。原句取自评审记录，高亮由程序补画。</p>
 <p>${d.links} 条引用中有 ${marks.total} 条能在旧版画出。${marks.n} 条在第二版找到了可靠参照，其余 ${marks.unknown} 条可能被改写、重复或难以定位。最后一列统计这些未知条目上的放置。</p>
 ${line(["模式","对上","偏差","未定位","失败","宽松对上","未知放置"],entries,"dense compareStack")}
 <p class="caption">未定位包括没有可用坐标的建议。宽松对上要求页码相同且字形 F1 至少为 90%。候选位置与实际写入分开列于<a href="#compare" data-group="references">完整表格</a>。只凭旧句在新版消失，不能推断批注应丢弃。</p>
 <p class="note">Kuznetsov 等，2022，F1000RD，${sourceLink("https://creativecommons.org/licenses/by-sa/4.0/","CC BY-SA 4.0")}。将引用链接转换为匿名案例和测量数据，保留论文编号与取件清单。原论文以各自许可为准。</p>`,"与期刊 PDF 上的原生审稿选区分开统计");
}


// Scan benchmarks use physical corners, not the paper task's glyph labels.
const scanCell=x=>x?num(x.exact)+" / "+bad(x.wrong)+(x.failedFiles?"*":""):"—";
const risks05=x=>num(x.exact)+" / "+bad(x.unsafe)+(x.failedFiles?"*":"");
const scanTools05=["fixed","align","exactmap","cloner","maforn","gamma"];
function editorStudy(){
 const info=panelRows("bindery");
 if(!info||!panelRows("desk82-bindery"))return absent05("editor","重新存图");
 const get=v=>g=>row05("desk"+v+"-bindery",g,"pf0"+v);
 const rows=[73,77,78,82].map(v=>[v===82?"ferry":"","页渡 0."+Math.floor(v/10)+"."+v%10,get(v)]);
 for(const t of scanTools05)rows.push(["",label05(t),g=>info[g][t]]);
 const edits=["unpacked","reduced","editor","reprint"];
 const lines=rows.map(([css,tag,f])=>[css,tag,...edits.map(g=>scanCell(f(g))),risks05(f("mixed"))]);
 const m=get(82)("mixed"),s=get(82)("reprint");
 const newer=panelRows("desk78-press")?"78":"73";
 const ex=row05("desk"+newer+"-press","resample","pf0"+newer);
 return sheet("editor","扫描书经过 PDF 编辑器","IMAGE REWRITES",`
 <h2>打开，压小，再保存</h2>
 <p class="lede">另取 12 本书，其中 1 本没有合格行框。11 本共 349 条。换页另存无损图、换页缩小图片、编辑器按质量 72 重编码、将整页打印成图。这四列为「对上 / 偏差」。</p>
 ${line(["工具","无损","缩小","编辑器","整页重印","混合†"],lines,"dense compareStack")}
 <p class="caption">† 混合列为「对上 / 不应放却放了」。${m.positive} 条在唯一保留页，另 ${m.total-m.positive} 条应暂缓。* 含文件失败。编辑器用 PyMuPDF 的 rewrite_images。重印改变了图像的采样与边缘。</p>
 <div class="chapters"><div><h3>知道顺序没变</h3><p>同页复制在编辑器组对上 ${info.editor.fixed.exact} 条，在重印组对上 ${info.reprint.fixed.exact} 条。页面不动时，这种简单做法很有价值。换页后要先判断正确页码。</p></div>
 <div><h3>页渡的改动</h3><p>用旧图重现压缩或重印，再逐像素核实。0.8.2 在重印组对上 ${s.exact} 条，其中 ${s.full} 条同时保有内容、作者和颜色。混合组的 ${m.unsafe} 条危险落点单独计数。</p></div></div>
 <p class="note">0.7.3 后的版本看过这组失败案例，属于回测。更早一批的 16 本书中，0.7.${newer.at(-1)} 网页回测普通缩放对上 ${ex.exact} / ${ex.positive}。另见<a href="#reprints">新取 12 本的独立复查</a>。全部用公开行框合成高亮。</p>`,"四次操作和混合组复用相同旧标记");
}
function reprintStudy(){
 const p=panelRows("repress");
 if(!p)return absent05("reprints","不同重印方式");
 const tools05=["pf078","pf082",...scanTools05];
 const lines=tools05.map(t=>[t==="pf082"?"ferry":"",label05(t),...["raster","pdfium","swap","overlay"].map(g=>scanCell(p[g][t])),risks05(p.mixed[t])]);
 const m=p.mixed.pf082,f=p.mixed.fixed;
 const a=p.raster.pf082,b=p.pdfium.pf082,c=p.overlay.pf082;
 const fail=tools05.map(t=>[label05(t),Object.values(p).reduce((n,x)=>n+x[t].failedFiles,0)]).filter(x=>x[1]).map(([t,n])=>t+" "+n+" 份");
 return sheet("reprints","新书目检验","UNSEEN BOOKS  /  TWO RENDERERS",`
 <h2>换一个打印程序，再试一次</h2>
 <p class="lede">保留页渡两版，锁定另外 12 本书、全部样本及判分方法。前四列各 ${fmt(a.total)} 条，格内为「对上 / 偏差」。不同处理复用了同样的标记。</p>
 ${line(["工具","MuPDF","PDFium","重印换页","页边蓝点","混合†"],lines,"dense compareStack")}
 <p class="caption">前两列按相同的 96 至 171 dpi 循环生成。第三列换页并按原图分辨率的三分之二重印。第四列在第一种输出的空白处加一个蓝色小方块，批注仍然都有效。</p>
 <div class="chapters"><div><h3>两种渲染器</h3><p>页渡 0.8.2 命中 ${a.exact} 和 ${b.exact} 条。只改页边，命中 ${c.exact} 条，同页复制则为 ${p.overlay.fixed.exact} 条。整页一致性检查会牺牲覆盖率，图像看起来很像也可能搁置。</p></div>
 <div><h3>† 混合列改看风险</h3><p>「正确保留 / 危险放置」。${m.positive} 条有安全位置，${m.total-m.positive} 条被删、遮住或同时出现原件与复印件。页渡危险放置 ${bad(m.unsafe)} 条，同页复制 ${bad(f.unsafe)} 条。</p></div></div>
 <p class="note">${fail.length?"* 失败文件与没有输出的情况留在分母。五组合计失败数为 "+fail.join("、")+"。":"所有文件均完成运行。"}页面来自同一馆藏。每页的高亮相互关联。结果不能代表所有扫描仪和打印软件。</p>`,"盲留书目 · 未按结果挑选页或分辨率");
}
function recognitionStudy(){
 const set=panels05.searchable;
 if(!set?.area)return absent05("recognition","加文字层");
 const src=more.scans.groups,after=set.groups;
 const v=panelRows("desk78-searchable")&&panelRows("desk78-scans")?"78":"70";
 const modes=v==="78"?["pf078","pf070"]:["pf070"];
 const tags=[...modes,"gamma","fixed","align","cloner","maforn"];
 const get=(t,k,ocr)=>{
    if(t==="pf078")return row05("desk78-"+(ocr?"searchable":"scans"),k,t);
    if(ocr)return after[k][t];
    return t==="pf070"?row05("image70-scans",k,t):src[k][t];
 };
 const table=tags.map(t=>[ident05(t),label05(t),...["same","cover","reorder","recode"].map(g=>num(get(t,g,false).exact)+" → "+num(get(t,g,true).exact))]);
 const second=tags.map(t=>{
   const x=get(t,"mixed",true),a=set.area.mixed[t];
   return [ident05(t),label05(t),x.exact,bad(x.wrong),num(a?.area),num(a?.page),bad(x.unsafe),x.failedFiles];
 });
 const tg=after.cover.gamma,bas=src.cover.gamma;
 return sheet("recognition","给各工具同一层识别文字","SHARED OCR",`
 <h2>有了文字层，差多少？</h2>
 <p class="lede">原来 14 本书的旧版和新版都先做同样的文字识别，不手动修正。箭头为「无文字层 → 有文字层」的严格命中。每列用同一批 440 条标记。</p>
 ${line(["方式","原顺序","加封面","换页序","重压图片"],table,"dense compareStack")}
 <p class="caption">使用 MuPDF 和 Tesseract，在 300 dpi 下识别，语言包为英文、法文和德文。只加隐形文字。旧式印刷字体可能识别不清。这里测试外部预处理，未运行 Gamma 的账号内 OCR 功能。</p>
 <h3>混入删页、重复和遮挡，再放宽标准</h3>
 ${line(["有文字层","严格对","偏差","重叠≥半","同页","危险放置","失败文件"],second,"dense compareStack")}
 <p>前四列只看 104 条正例。放宽到同页时完全忽略高亮框位置。重叠按外框交并比计算。危险放置看另 336 条。破折号表示该次网页回放没有另算外框指标。</p>
 <p class="note">Gamma 加封面组运行失败从 ${bas.failedFiles} 份变为 ${tg.failedFiles} 份，严格对上 ${tg.exact} 条。没有结果不计正确，也不当作主动避险。</p>`,"每个工具看到同样的两份 PDF · 无答案提示");
}

function handScanStudy(){
 const raw=data.trials?.hands;
 if(!raw?.mixed||!raw?.reprint)return absent05("freehand","扫描上的笔迹");
 const q=(g,t)=>raw[g].summary[t];
 const s=q("mixed","pf079"),ed=q("editor","pf079");
 const keys=["pf078","pf079","fixed","align","exactmap","cloner","maforn","gamma","zotero","zotero_top","margin11","margin11_top"];
 const show=x=>num(x.position)+(x.failures?"*":"");
 const panels=keys.map(t=>{
   const z=q("mixed",t);
   return [ident05(t),label05(t),...["stationary","unpacked","reduced","editor","reprint","mixed"].map(g=>show(q(g,t))),bad(warn05({unsafe:z.placed}))];
 });
 return sheet("freehand","真实轨迹放在扫描书上","HANDWRITING ON SCANNED SHEETS",`
 <h2>笔迹和底纸一起换版</h2>
 <p class="lede">12 本书，48 页。取 14 位书写者各 48 个数字，共 ${fmt(s.n)} 条。分别保留原页、换页无损存图、换页缩小、编辑器重压和整页重印。轨迹和底图来自两套独立数据，位置为模拟。</p>
 ${line(["工具","原稿","无损","缩小","编辑器","重印","混合","风险"],panels,"dense compareStack")}
 <p class="caption">前五列各 ${s.n} 条。混合组能迁的有 ${s.known} 条。前六列只看页码和每段笔迹坐标。风险列为另 ${s.n-s.known} 条不应自动放置的实际落点。插件只看建议位置。* 含失败文件，失败没有算成避险。</p>
 <div class="chapters"><div><h3>笔迹在，注释还在吗？</h3><p>0.7.9 在编辑器组位置对上 ${ed.position} 条。再核对文字和作者，剩 ${ed.exact} 条。其中 ${ed.visible} 条在笔迹范围有可见变化。输出底图有 ${raw.editor.checks.pf079.background} 页的抽样渲染改变。</p></div>
 <div><h3>分清扫描和手写层</h3><p>这些数字以 PDF 墨迹对象存在。已被拍成照片的笔记没有独立笔迹数据。这次固定使用 0.7.8 和 0.7.9，不能从<a href="#reprints">较新版的高亮成绩</a>推断手写结果。</p></div></div>
 <p class="note">底图来自柏林国家图书馆，笔迹来自 ${sourceLink("https://doi.org/10.24432/C5MG6K","UCI Pen Digits")}，见<a href="#pendigits">原始笔迹实验</a>。书目和轨迹与前面部分重复。</p>`,"6 组相同轨迹 · 可见性仅作辅助检查");
}
function controlStudy(){
 const r=data.trials?.ranges,z={...panelRows("retest"),...panelRows("trace")};
 if(!r||!z)return absent05("other","已有页码表");
 const a=["pf073","pf074","pf099","align","exactmap","cloner","gamma","zotero","margin11","maforn"].map(k=>{
   const t=z[k],title=k==="pf073"?"页渡 0.7.3":k==="pf074"?"页渡 0.7.4":k==="pf099"?"页渡 0.9.9":k==="align"?"Cloner 默认":label05(k);
   return [k==="pf099"?"ferry":"",title,num(t.exact||0),num(t.page||0),num(t.quad),num(t.body),num(t.identifier)];
 });
 const b=[["cover","插入封面"],["reorder","原图调序"],["mixed","删页与遮挡"],["retouch","重压并换页"],["paper","改写论文"]].map(([k,n])=>{
   const t=r[k+"-ranges"];
   return ["",n,num(t.files),num(t.rangeRows),num(t.screenedOut||0),num(t.eligible),num(t.exact)];
 });
 return sheet("other","简单方法何时够用","PUBLIC ISSUE  /  ORACLE PAGE MAPPING",`
 <h2>只插两页，谁能原样保留？</h2>
 <p class="lede">${sourceLink("https://github.com/storytold/pdfcraft/issues/1599","PDFCraft 公开问题 1599")} 提供十页改成十二页的对照。五条高亮，Cloner 默认和页渡 0.9.9 均全部对上。</p>
 ${line(["模式","选区吻合","页码","四角","原注","标识"],a,"dense compareStack")}
 <p class="caption">各列独立核对，破折号指没有该项输出。选区吻合不保证保留原有外观或标识。插件只评建议。页渡 0.7.4 之后为事后回测，段落实验版也对上 5 条。</p>
 <h3>如果已经掌握正确的页码表</h3>
 ${line(["转换","文件","区间数","事先去掉","可迁","对上"],b,"dense compareStack")}
 <p>单独运行 ${sourceLink("https://github.com/Heptazero/annotations-everywhere/blob/main/src/pdf/annotation-batch.ts","Annotations Everywhere 页码映射代码")}，提前给足对应关系。删页和遮挡也先排除。这时原图调序很容易处理。若同一页段落重排，即使知道页码，${r["paper-ranges"].eligible} 条里也仅 ${r["paper-ranges"].exact} 条能严格对上。</p>`,"给定正确映射的结果只作对照 · 不计自动发现");
}
