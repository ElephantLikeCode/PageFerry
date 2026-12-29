// Supplementary head-to-head tests. No replacement of original results.
function pageStudy05(){
 const d=field05.pageStudy;
 if(!d)return absent05("reader-flux","页码变了以后");
 const w=d.results.moved,z=d.results.same;
 const order=["pf099","gamma","gamma_plain","margin","margin11","zotero","hypothesis","stored","guided","pf099_all","gamma_all"];
 const title={...bindLabels05,stored:"Flux 原页",guided:"Flux 已知页"};
 const rows=order.map(m=>[shade05(m),title[m],q05(z[m],"exact"),...["placed","page","exact"].map(k=>q05(w[m],k)),q05(d.results.all[m],"exact")]);
 const mod=sourceLink("https://github.com/fluxsci/flux/blob/"+d.version+"/src/lib/references/annotations.ts","FluxReader 定位代码");
 const a=w.pf099_all,b=w.hypothesis;
 return sheet("reader-flux","论文　·　跨页定位","PAGE OR QUOTE",`
 <h2>找到了那一页，还差几个字？</h2>
 <p class="lede">这 40 篇论文有 ${num(z.stored.n)} 条选区还在原页，另有 ${num(w.stored.n)} 条换了页。中间三列只看换页的，依次核对有位置、在正确页、字形范围完全一致。末列合计两组的精确数。</p>
 ${line(["方法","原页对","换页有位置","换页页对","换页全对","合计对"],rows,"dense compareStack")}
 <p class="caption">${mod} 在 ${sourceLink("https://github.com/fluxsci/flux/blob/"+d.version+"/src/shell/modes/reader/PdfView.svelte","阅读器")} 中按页找引文。先使用旧页码，再单独告知正确页码，未给坐标、偏移或新引文。两次都只测定位，不代表它可以直接导出 PDF。其余方法未获页码提示。带“全选”的行由脚本接受首选。</p>
 <h3>翻到哪一页，和划到哪个字</h3>
 <p>换页时 Hypothesis 有 ${num(b.page)} 条找对页，其中 ${num(b.page-b.exact)} 条选区仍有偏差。页渡首选有 ${num(a.page)} 条找对页，其中 ${num(a.page-a.exact)} 条范围有偏差。页渡自动只写了 ${num(w.pf099.placed)} 条，Gamma 无提示就有 ${num(w.gamma_plain.exact)} 条准确。</p>
 <p>两套方法有互补性。941 条里页渡与 Gamma 全选都对 ${num(d.shared.all.gamma_all["11"])} 条，只有页渡对 ${num(d.shared.all.gamma_all["10"])} 条，只有 Gamma 对 ${num(d.shared.all.gamma_all["01"])} 条。没有答案时，不能预知该用哪一个。</p>`,
 "原页和换页分开　·　公用选区和字符级评分　·　定位模块不计作可写回的产品")
}
function checkBoth05(){
 const v=field05.equalReview;
 if(!v)return absent05("check-both","双方复核新论文");
 const row=(k,mode)=>{
   const a=v[k],all=mode==="all";
   return [shade05(k),(k==="pf099"?"页渡":"Gamma")+(all?" 查全部":" 只查提示"),
     num(all?a.total:a.flagged),num(all?a.fix:a.flagged_fix),q05(a,mode+"_exact"),bad(a[mode+"_off"]||0),q05(a,mode+"_missing")];
 };
 const a=v.pf099,b=v.gamma;
 const fresh=field05.bind40.groups.total;
 return sheet("check-both","论文　·　双方都能手动修正","FAIR REVIEW   /   40 PAPERS",`
 <h2>给 Gamma 同样的重选机会</h2>
 <p class="lede">两套软件都允许读者改位置。如果 ${num(a.total)} 条全看一遍，页渡有 <strong>${num(a.fix)} 条</strong>要重新选，Gamma 有 <strong>${num(b.fix)} 条</strong>。如果只看待办，页渡反而多看 ${num(a.flagged-b.flagged)} 条。这两种时间成本不能混为一谈。</p>
 ${line(["复核条件","看几条","重选","位置和正文对","未通过","没写"],["flagged","all"].flatMap(mode=>["pf099","gamma"].map(k=>row(k,mode))),"compareStack")}
 <p class="caption">先复现各自首次默认导出与首选位置。脚本只在缺少或放错选区时给出标准位置，分别调用两款软件的修正与写回功能。重新打开两份修正版，连同批注正文核对。列“未通过”是有输出但位置或正文未同时通过。</p>
 <div class="chapters"><div><h3>只查看提示</h3><p>页渡自动写 ${num(a.total-a.flagged)} 条，余下 ${num(a.flagged)} 条是待办。Gamma 有 ${num(b.total-b.flagged)} 条无提示，另有 ${num(b.flagged)} 条需查看。无提示里仍有 ${q05(fresh.gamma_plain,"miss")} 条位置偏差，脚本不会动它们。</p></div>
 <div><h3>逐条查看</h3><p>正确建议原样接受。需要多次操作才能重新画好一条也只算一次重选。这里没有计时，没有考察语义、署名和个人操作能力。结果是知道正确选区时的模拟。</p></div></div>
 <p>原始试验与本次操作保留独立记录。Gamma 的本地访客限流曾使 ${num(b.priorStops)} 次尝试中止，等允许重试后才继续。<a href="#trial-new">看全部首选</a>，或<a href="#assist">对照另一批 42 篇论文</a>。</p>`,
 "0.9.9 与 Gamma 0.5.7　·　原始输入与首选逐一复核　·　未用第三方写入器替补")
}
function replayRoles05(){
 const x=field05.reviewReplay;
 if(!x)return absent05("replay-roles","真实审稿选区");
 const a=x.reviews,b=x.reviewneg;
 const keys=["pf099","pfprobe","gamma","gamma_plain","zotero","margin","margin11","pf099_all","pfprobe_all","gamma_all"];
 const rows=keys.map(k=>{
    const fresh=k.startsWith("pf");
    const val=(panel,src)=>{
       if(!fresh)return groups[src].results[k];
       const n=panel.positive[k];
       return {exact:n.exact,miss:n.placed-n.exact,defer:n.n-n.placed};
    };
    const l=val(a,"fresh"),r=val(b,"freshneg");
    return [shade05(k),bindLabels05[k],pair05(l),q05(l,"defer"),pair05(r),q05(r,"defer"),
         bad(fresh?b.negative[k].placed:warn05(r))];
 });
 return sheet("replay-roles","期刊　·　原选区再测","PEER REVIEW   /   REPLAY",`
 <h2>真正在审稿时划的，表现如何？</h2>
 <p class="lede">用 16 份审稿原件的 802 个真实选区，统一转为编号高亮。先对照出版稿，再拿同一份原件重排并增删、复制页面。两列“对 / 偏”分别列出精确选区和有偏差的选区，留表示没有给位置。</p>
 ${line(["方法","出版对 / 偏","出版留","乱序对 / 偏","乱序留","不该放却放"],rows,"dense compareStack")}
 <p class="caption">对照出版稿可核验 117 条。乱序对照有 267 条仍有唯一位置。末列另计 234 条删页、301 条重页中有输出的源条数。定位模块给出位置也算。全选未确认每条适用性。Gamma 采取默认导出或按提示筛选。</p>
 <h3>哪些情况不能下结论？</h3>
 <p>出版稿另有 ${num(a.negative.pf099.n)} 条没有可靠答案。正式版仍自动放了 ${num(a.negative.pf099.placed)} 条，不能据此宣称全对。可核验的部分，Gamma 无提示精确 ${num(groups.fresh.results.gamma_plain.exact)} 条，页渡自动仅 ${q05(a.positive.pf099,"exact")} 条。如果文件大幅重新分段，仍需留出核对时间。</p>
 <p>段落实验版多找回 ${num(a.positive.pfprobe.placed-a.positive.pf099.placed)} 条可核对位置。两版全选都会给原页消失或有两个副本的 ${num(b.negative.pf099_all.placed)} 条建议，不能整批通过。</p>`,
 "沿用独立期刊组的输入和原有工具成绩　·　0.9.9 与段落实验版为事后复验")
}
const sheetOrder05=["pf099","pf0paper","gamma","unique","align","cloner","maforn","pf099_all","pf0paper_all","gamma_all"];
const sheetName05=k=>[shade05(k),({pf0paper:"图文实验版",pf0paper_all:"图文全选"})[k]||nick05[k]];
function paperHold05(){
 const f=field05.morePaper;
 if(!f)return absent05("paper-hold","图文样本");
 const v=f.variants,c=v.cover,m=v.mixed,i=v.inset;
 const rows=sheetOrder05.map(k=>{
    const n=m.methods[k];
    const sum=["failed","empty"].map(prop=>num([m,c,i].reduce((prev,x)=>prev+(x.methods[k][prop]||0),0)));
    return [...sheetName05(k),...[c,i,m].map(x=>pair05(x.methods[k],"place","full")),bad(n.double),...sum];
 });
 return sheet("paper-hold","真实笔记　·　再抽 31 份","NEW FILES   /   01",`
 <h2>换一批带批注的文件再看</h2>
 <p class="lede">用过前 25 份文件后，固定实验版再打开新样本。31 份里 ${num(c.truth.books)} 份有可用批注，${q05(f.selection,"no_native")} 份没有原生批注，${q05(f.selection,"active")} 份因交互内容筛查跳过。每格为<strong>位置对 / 再要求正文和署名也对</strong>。</p>
 ${line(["方法","封面","缩版","混排","重页写入","失败份","没写份"],rows,"dense compareStack")}
 <p class="caption">封面和 87.5% 缩版各有 ${num(c.truth.keep)} 条。混排中 ${num(m.truth.keep)} 条有唯一去处，${num(m.truth.drop)} 条原页被删，${num(m.truth.double)} 条所在页出现两次。重页写入按导出对象计，可能一条写两次。失败和没有生成文件按三个任务合计 ${num(c.truth.books+m.truth.books+i.truth.books)} 份的机会统计。</p>
 <h3>新的是文件，来源仍相同</h3>
 <p>在同四个公开仓库中按固定目录顺序等距抽取。按 Git 对象去重，排除之前抽过的文件。作者、笔记习惯和同一文章的不同拷贝仍可能重叠，不能当作独立读者。每次换版都用同一批笔记，三个分母不能相加当成新样本。</p>
 <p>混排有 ${q05(m.truth,"rebuilt")} 份首次制样不符合检查，保留原失败后按既有规则修正。缩版有 ${q05(i.truth,"noQuote")} 页仅能按几何核对。<a href="#paper-forms">每类批注分别看</a>。</p>`,
 "与前组相同的评分器　·　原生批注配受控新版　·　读回实际导出 PDF")
}
function paperForms05(){
 const f=field05.morePaper;
 if(!f)return absent05("paper-forms","手绘图与文字");
 const t=f.types,v=f.variants,c=v.cover,i=v.inset;
 const detail=["Highlight","Ink","Square","FreeText"],label=["高亮","笔迹","方框","文本框"];
 const rows=sheetOrder05.map(k=>[...sheetName05(k),...detail.map(key=>[c,i].map(x=>q05(x.types[key],k+"_full")).join(" / ")),q05(c.methods[k],"drawn")]);
 const join=(group,kind)=>["pf099","pf0paper","gamma"].map(k=>q05(group.types[kind],k+"_full")).join(" / ");
 const s=k=>[k,"pf0paper","gamma"].map(id=>num([c,v.mixed,i].reduce((o,a)=>o+(a.methods[id].background||0),0))).join(" / ");
 return sheet("paper-forms","真实笔记　·　分种类","NEW FILES   /   02",`
 <h2>写了几个字，画了个框</h2>
 <p class="lede">表头是原始对象数。每格是<strong>加封面 / 缩版</strong>后位置、正文和作者同时通过的数量。最后一列只看封面，还要原有外观可核对且渲染相符，最多 ${num(c.truth.ap)} 条。</p>
 ${line(["方法",...detail.map((k,j)=>label[j]+" "+num(t[k])),"封面外观"],rows,"dense compareStack")}
 <p class="caption">方框包含 PDF 中以 Square 保存的手绘图。FreeText 指放在页面上的文本框。正文可能原本就空，作者也可能缺省。格式和作者没有对上时，即使位置正确也不会加入此表。</p>
 <h3>看小类时要小心</h3>
 <p>按正式版、图文实验版、Gamma 默认的顺序，加封面后方框分别通过 ${join(c,"Square")} 条，文本框分别通过 ${join(c,"FreeText")} 条。缩版后方框通过 ${join(i,"Square")} 条，文本框通过 ${join(i,"FreeText")} 条。</p>
 <p>同样顺序，跨三个任务的底页检查分别有 ${s("pf099")} 份有差异。底页对照包括页框、旋转、文字和去批注后的画面。单有颜色舍入差异也可能被记下。<a href="#paper-lock">另看绘图外观复核</a>。</p>`,
 "位置＋正文＋署名　·　按对象计　·　分类型，未按作者平均")
}
function paperLock05(){
 const d=field05.renderControls;
 if(!d)return absent05("paper-lock","绘图底页复核");
 const stats=Object.entries(d.viewers).map(([name,x])=>["",name,...["checks","same","hide","clean","peak"].map(k=>q05(x,k))]);
 return sheet("paper-lock","图文实验　·　看上去是否相同","TWO RENDERERS",`
 <h2>移走批注，底图也变了吗？</h2>
 <p class="lede">有些手绘批注存成一张带透明度的小图，包在方框的外观里。图文实验版仅尝试经过检查的这类图，以及一部分带嵌入字体的文本框。不能恢复原应用的逐笔编辑。需要继续修改笔迹时，请保留原稿。</p>
 <h3>先看打印出来是否一致</h3>
 <p>在 ${num(d.accepted)} 个自制可迁移样本中，用两套引擎分别以 72、108、216 dpi 绘制原页与写回页。逐像素对照带批注的整页。第二步只隐藏批注，第三步从内存中的副本移除它们，再比较底图。</p>
 ${line(["阅读引擎","检查","整页相同","仅隐藏有差异","移除后相同","隐藏最大差"],stats,"compareStack")}
 <p class="caption">同一个样本测三种分辨率，不是三份不同文件。最大差按一个颜色通道计，范围 0 至 255。另核对页面指令、正文及其位置。只隐藏时的细微差异仍保留在数据里。</p>
 <h3>再试不应直接放过的样本</h3>
 <p>另造 ${num(d.held)} 个对照，涉及透明边界越界、隐藏图层、底页改变、字体替换、重复页等，实验版均未自动写入。人工构造的挑战不能说明在其他软件生成的 PDF 上有同样的效果。</p>
 <p>建议用真实文件核对颜色、遮挡和字体。粗线和透明画笔尤其要看细节。<a href="#paper-hold">返回新样本结果</a>。</p>`,
 "本地实验版单独提供　·　不把渲染一致当作完整保留原编辑器功能")
}
