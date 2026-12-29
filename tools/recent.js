// Read the newly registered studies without adding repeat runs to the
// original paper or book totals. Suggestions and exports have distinct rows.
const scored83=(t,list)=>list.map(([key,title])=>{
 const a=t[key];
 return [key==="pf083"?"ferry":"",title,num(a.exact),bad(a.miss),num(due(a)),pct(a.exact+a.miss,a.n),pct(a.exact,a.exact+a.miss)];
});
function latestSummary(){
 const p=panels05.extension,u=p.flow,r=groups.extension.results,a=r.pf083,e=r.gamma_plain;
 const top=[["pf083","页渡自动迁移"],["gamma","Gamma 默认导出"],["gamma_plain","Gamma 仅无提示"],["pf083_all","页渡接受首选"],["gamma_all","Gamma 接受首选"]];
 const gain=e.exact-a.exact;
 return sheet("summary","页渡实测　·　结果摘要","PAGEFERRY   /   2026.12",`
 <h1>PDF 换版，<span class="accent">批注还对吗<svg viewBox="0 0 248 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q61 1 136 7 T243 8 M38 14 Q116 9 193 14" fill="none" stroke="#d64a26" stroke-width="3.1" stroke-linecap="round"/></svg></span>？</h1>
 <p class="lede">这次另取 75 篇修订论文，${u.active} 篇能建立独立参考。为每款工具提供同样的批注，重新打开导出的文件，检查页码和实际划到的每个字。</p>
 <div class="leader"><div><strong>${num(a.exact)}</strong><span class="of">/ ${num(a.n)}</span><span class="key">页渡自动写对 ${pct(a.exact,a.n)}　·　偏差 ${bad(a.miss)} 条</span></div>
 <div class="legend"><h3>还有 ${num(due(a))} 条未写入</h3><p>Gamma 剔除警告后，${gain===0?"写对的条数相同":(gain>0?"多":"少")+"写对 "+fmt(Math.abs(gain))+" 条"}，未提示的偏差有 ${bad(e.miss)} 条。</p></div></div>
 ${line(["输出方式","对上","偏差","未写","写入率","写入中对上"],scored83(r,top),"compareStack")}
 <p class="caption">页渡 0.8.3 与 Gamma 0.5.7。页渡需勾选自动迁移。无提示是按 Gamma 标记事后筛选。接受首选会连同有风险的建议一起写进副本，不能当成人已核对。</p>
 <div class="chapters"><div><h3>常看修订论文</h3><p>先比较<a href="#compare" data-group="extension">各工具的误放与暂缓</a>。选区按外部对齐记录生成。另看<a href="#gone">疑似删句</a>和<a href="#readers">真实审稿选区</a>。</p></div>
 <div><h3>常改讲义或扫描件</h3><p>看<a href="#titles">标题里的短划线</a>、<a href="#reprints">重印与遮挡</a>、<a href="#freehand">手写和圈画</a>。这些情形与论文改写单独评。</p></div></div>
 <p class="note">只看一次最好成绩容易误判。这里保留<a href="#newpapers">全部新增论文</a>，包括运行失败。另一批 788 条还做了<a href="#assist">同等复核</a>和<a href="#budget">限量抽查</a>。零次观测错误也不保证下一份文档没有错误。</p>`,
 "项目方自测 · 公开版本与合成高亮 · 逐项回读")
}
function morePapers(){
 const p=panels05.extension;
 if(!p)return absent05("newpapers","另取的修订论文");
 const r=groups.extension.results,u=p.flow,a=r.pf083;
 const ci=x=>x?.length===2?x.map(k=>(k*100).toFixed(1)).join(" 至 "):"—";
 const choices=["pf082","pf058","gamma","gamma_plain","zotero","margin11","margin","hypothesis"];
 const trials=choices.map(k=>{
    const item=r[k],c=p.contrasts.pf083[k];
    return ["",label05(k),num(item.exact),bad(item.miss),num(item.fail),pct(item.exact,item.n),ci(c?.ci)];
 });
 const cuts=p.groups.hold.cuts;
 const f=[["tiny","1 至 3 字形"],["short","4 至 8 字形"],["long","9 字形以上"],["moved_page","跨到别页"],["annotated_alignments","人工对齐"]].filter(([k])=>cuts[k]).map(([k,label])=>{
    const y=cuts[k],ok=t=>num(y[t][1])+" / "+num(y[t][2]);
    return ["",label,fmt(y.pf083[0]),ok("pf083"),ok("gamma_plain"),ok("zotero"),ok("margin")];
 });
 return sheet("newpapers","另取的修订论文","UNSEEN PAPERS   /   DEV.JSON",`
 <h2>再换一批文章，差别还在吗？</h2>
 <p class="lede">采用 ${sourceLink("https://github.com/chaojiang06/arXivEdits","arXivEdits")} 的整个开发划分。与前 150 篇没有交集。75 篇中取到 ${u.received} 对，${u.active} 对可核实，共 ${num(u.known)} 条。高亮、短选区与改写仍用前次规则生成。</p>
 ${line(["对照工具","对上","偏差","失败","对上占比","差值区间"],trials,"dense compareStack")}
 <p class="caption">最后一列是页渡 0.8.3 自动写对占比 ${pct(a.exact,a.n)} 减去对照，单位为百分点。以整篇论文为单位重采样 6,000 次，取中间 95%。区间跨零不能证明等效。PDF Update、MarginCarry 与 Hypothesis 只测定位。</p>
 <h3>按字数和位置拆开看</h3>
 ${line(["选区","条数","页渡","无提示","PDF Update","适配版"],f,"dense compareStack")}
 <p>各工具列均为「对上 / 偏差」。无提示为 Gamma，适配版是改用 PyMuPDF 提取字形的 MarginCarry。最后两行与前三行有重合。<a href="#compare" data-group="extension">查看全部输出</a>。</p>`,
 "先封存版本 · 按篇抽样 · 不补齐缺失论文")
}
function titlePairs(){
 const p=panels05.hanbook;
 if(!p?.later)return absent05("titles","印刷标题");
 const t=groups.hanbook.results,b=t.pf082,a=t.pf083,m=p.later;
 const k=["pf082","pf083","pf083_all","gamma","gamma_plain","gamma_all","hypothesis","margin"];
 const q=k.map(z=>{
    const x=t[z],cs=m.secondary[z]||p.window.detail[z];
    return [ident05(z),label05(z),num(x.exact),bad(x.miss),num(due(x)),num(cs.placed),num(cs.exact),num(cs.other)];
 });
 const s=m.secondary.pf083,y=Object.values(p.window.counts).reduce((x,z)=>x+z,0);
 return sheet("titles","标题中的一个字","PRINTED HEADINGS   /   POST HOC",`
 <h2>只划了一个字，还能自动跟过去吗？</h2>
 <p class="lede">上一页的中文教材暴露了一个问题。章节里的短标记可能出现很多次，同一个标题还会在目录出现。我们在看过这些结果后做了 0.8.3，用同一批材料回测。</p>
 <div class="leader"><div><strong>${num(a.exact-b.exact)}</strong><span class="of"> 条</span><span class="key">与 0.8.2 相比，自动写对数的变化</span></div><div class="legend"><h3>只看印在页面上的线索</h3><p>目录条目和正文标题各只出现一次。章节编号、上级标题和划线字符一致，还要借多页交叉核对印刷页码与物理页的关系。</p></div></div>
 ${line(["方法","对上","偏差","未定位","另放置","佐证","冲突"],q,"dense compareStack")}
 <p class="caption">前三列只算 ${fmt(a.n)} 个已知位置。另放置是 ${a.unknown} 个未知位置中仍给出范围的数量。仅 ${s.supported} 个有额外的唯一上下文，最后两列核对其中实际给出的位置。缺少佐证不能判错，额外线索也不能替代原答案。</p>
 <p>共核对 ${fmt(y)} 条。Hypothesis 和 MarginCarry 只测定位。自动覆盖率只用可判定部分，${pct(b.exact,b.n)} → ${pct(a.exact,a.n)}。<a href="#shelf">换其他手册</a>，检查效果能否延续。</p>`,
 "同一中文教材 · 看过结果后再改进 · 辅助核对不计入主分")
}
function shelfStudy(){
 const p=panels05.shelf;
 if(!p)return absent05("shelf","另取的手册");
 const t=groups.shelf.results,a=t.pf083;
 const books=Object.entries(p.flow).map(([k,z])=>{
   const q=p.summary?.[k],e=z.editions;
   const tool=name=>q?num(q[name].exact)+" / "+num(q[name].off):"—";
   const name=z.series==="missing"?"中文 "+e.join(" → "):z.series==="NumPy"?"NumPy 1.17 → 1.18":z.series;
   return ["",esc(name),num(z.drawn),num(z.target?.confirmed||0),tool("pf082"),tool("pf083"),tool("gamma_plain")];
 });
 const n=Object.values(p.flow).reduce((a,z)=>a+(z.links||0),0);
 const b=t.pf082;
 return sheet("shelf","另取的中英文手册","INDEPENDENT TITLES   /   NINE PAIRS",`
 <h2>离开这本教材，效果怎样？</h2>
 <p class="lede">预先选定九对文件。每本取至多 64 个等距目录项，尝试标题和邻近一句。计划 ${num(n)} 处，制成 ${num(a.total)} 条，${num(a.n)} 条可核实。工具看不到用于判分的 PDF 书签。</p>
 ${line(["版本","制成","核实","0.8.2","0.8.3","无提示"],books,"dense compareStack")}
 <p class="caption">后三列是「对上 / 偏差」，无提示指 Gamma。两对中文版本都来自${sourceLink("https://github.com/criwits/missing-pdf/releases","《你缺失的那门计算机课》")}。另取 ${sourceLink("https://numpy.org/doc/","NumPy")} 用户手册和 ${sourceLink("https://cran.r-project.org/manuals.html","R 的六本手册")}。R 发行版与开发版可能很接近，保留作对照。</p>
 <div class="chapters"><div><h3>新版多带回多少</h3><p>页渡自动写对 ${num(b.exact)} → ${num(a.exact)}，偏差 ${num(b.miss)} → ${num(a.miss)}。另有 ${num(a.unknown)} 处未核实，仍给出位置 ${num(b.unverified)} → ${num(a.unverified)}。</p></div>
 <div><h3>按材料分别判断</h3><p>同一标题的不同版本不能当作不同作者。样本偏向有目录的书。换成普通段落、无编号标题或扫描件，不能照搬这个比例。<a href="#compare" data-group="shelf">查看所有工具</a>。</p></div></div>`,
 "先定书目再测 · 同名与改写未能核实者另列")
}
function lostSentences(){
 const p=panels05.omission;
 if(!p)return absent05("gone","疑似删句");
 const t=groups.omission.results,flow=p.flow,counts=flow.counts,initial=t.pf083;
 const list=["pf083","pf083_all","pf058","gamma","gamma_plain","gamma_all","margin","zotero","hypothesis","pdfanno"];
 const records=list.map(k=>{
   const a=t[k],v=p.strata[k];
   return [ident05(k),label05(k),num(a.exact),bad(a.miss),num(a.unverified),num(v.closed?.placed||0),num(v.unlinked?.placed||0),num(v.missing_quote?.placed||0)];
 });
 return sheet("gone","原句不见了","MISSING QUOTES   /   ADJACENT CONTROLS",`
 <h2>新稿没有这句话，还会往里写吗？</h2>
 <p class="lede">在同一批 225 篇论文的版本记录里，找到 ${flow.screened} 篇共 ${flow.potential} 处旧句没有对应，前后两句在新版接到了一起。核对实际 PDF 后，留下 ${initial.unknown} 处原句找不到的高亮，并另取 ${initial.n} 条相邻句做正对照。</p>
 ${line(["工具","对上","偏差","另放置","接合","有间隔","仅缺句"],records,"dense compareStack")}
 <p class="caption">对上与偏差只计可验证的邻句。另放置只看疑似删句。后三列将另放置按线索拆分。接合 ${counts.closed||0} 条，原来的前后句在新版之间无字母或数字。有间隔或换页 ${counts.unlinked||0} 条。其余 ${counts.missing_quote||0} 条无法精确还原两侧的范围。</p>
 <h3>没有完整原句，原意仍可能在</h3>
 <p>作者可能把一句话合并到了相邻段落，或换了表述。这些放置值得查看，却不能直接算成错误。反过来，暂缓也不算写对。PDF Update、Hypothesis、MarginCarry 和 pdfanno 只看建议位置。</p>
 <p class="note">使用已经取得的原文与修订版，按不同规则构造新选区。同一篇文章可能在多处出现。<a href="#compare" data-group="omission">查看相邻句的全部对照</a>。</p>`,
 "额外诊断 · 建议与写入分开 · 不并入总数")
}

// Each cell represents an independent output. Repeated documents are
// workload controls, never appended to the sample of public publishers.
const boxTools=[
 ["pf085","页渡 0.8.5¹"],["pf084","页渡 0.8.4"],["pf083","页渡 0.8.3"],["gamma","Gamma 默认"],
 ["cloner","Cloner 内容"],["align","Cloner 页框"],["exactmap","Cloner 原坐标"],
 ["fixed","Cloner 同页"],["maforn","maforn"],["photocopy","唯一底图对照"]
];
function freeCell(u,key){
 if(!u||u.failed)return "未完成";
 return num(u[key]||0);
}
function publicBoxes(){
 const samples=typedPanel();
 if(!samples)return absent05("freeText","原件中的文本框");
 const m=samples["public-move"],s=samples["public-still"];
 const all=samples["public-twice"],gone=samples["public-gone"];
 const list=[...boxTools,["pf085_all","0.8.5 首选"],["gamma_all","Gamma 首选"]];
 const rows=list.map(([key,title])=>[key==="pf085"?"ferry":"",title,freeCell(s[key],"exact"),freeCell(m[key],"position"),freeCell(m[key],"exact"),freeCell(m[key],"image"),freeCell(all[key],"writes"),freeCell(gone[key],"writes")]);
 const z=m.zotero_top,p=m.margin11_top;
 return sheet("freeText","原文件中的文本框","FREETEXT   /   PUBLIC FIXTURES",`
 <h2>文字还在，外观也一样吗？</h2>
 <p class="lede">5 份公开的单页测试文件共有 11 个文本框，含 1 个正文为空、1 个没有原外观的批注。旧文件原样交给各工具。另制四种新文件，逐份核对底图。</p>
 ${line(["输出方式","原序对上","插页位置","插页对上","外观相同","双页写入","删页写入"],rows,"dense compareStack")}
 <p class="caption">位置要求文本框页码正确，矩形四边误差各不超过 0.01 点。对上还要全文和署名相符。外观只从插页对上的结果里计，独立渲染器用 144 dpi 比较所有颜色和透明度。可核实原外观的有 ${num(m.pf084.expectedAP||0)} 个。复制两份和整页移除都应先不写入。</p>
 <div class="chapters"><div><h3>阅读器给出的坐标</h3><p>按 Zotero 格式转入原矩形。插页后，PDF Update 首选对上 ${freeCell(z,"sourceOK")} 个，MarginCarry 首选对上 ${freeCell(p,"sourceOK")} 个。建议不代表已生成批注。</p></div>
 <div><h3>这些文件来自哪里</h3><p>${sourceLink("https://github.com/mozilla/pdf.js/tree/901028623eabe97a7bd611627200d4a3659de4aa/test/pdfs","PDF.js")} 3 份，${sourceLink("https://github.com/0xabu/pdfannots/blob/main/tests/FreeText-annotation.pdf","pdfannots")} 和 ${sourceLink("https://github.com/pymupdf/PyMuPDF/blob/main/tests/resources/test_2270.pdf","PyMuPDF")} 各 1 份。适合查兼容问题，不代表用户文档分布。</p></div></div>`,
 "¹ 0.8.5 为看到结果后重跑 · 首选表示接受第一建议")
}
function manyBoxes(){
 const samples=typedPanel();
 if(!samples)return absent05("field","批量文本框");
 const m=samples["bulk-move"],twins=samples["bulk-twice"],lost=samples["bulk-gone"],b=samples["two-move"];
 const row=(key,label)=>[key==="pf085"?"ferry":"",label,freeCell(m[key],"position"),freeCell(m[key],"exact"),freeCell(m[key],"image"),freeCell(twins[key],"writes"),freeCell(lost[key],"writes"),freeCell(b[key],"exact")];
 return sheet("field","批量文本框","FREETEXT   /   CONTROL LEDGER",`
 <h2>一册 300 条，能自动带走多少？</h2>
 <p class="lede">另做两册水位记录。英文册 20 页，每页 15 个文本框，中英合写册 2 页 15 个。两册都加封面并倒序。另测英文册整页复制与全部移除，查看会不会写进没有唯一落点的页。</p>
 ${line(["输出方式","放对位置","全文署名","外观相同","重页写入","删页写入","双语对上"],boxTools.map(v=>row(...v)),"dense compareStack")}
 <p class="caption">前三列逐步加严，各从 300 个文本框计。中英合写只按全文、署名、类型和位置计。每册由同一程序写成，样本内重复性高。即使 300 条全对，也不能说 300 份不同文件都能成功。</p>
 <div class="chapters"><div><h3>简单方法的实力</h3><p>用 MuPDF 看无批注底图，页框、旋转和像素都一致，且在两版中各只有一份，才用 pypdf 复制文本框。这项自制对照能检验单纯换页时有没有必要启用复杂匹配。</p></div>
 <div><h3>自动迁移有边界</h3><p>页渡把符合条件的普通文本框按页合并核对。无可靠外观、带引线或锁定的文本框留在原件。这里检查当前渲染。再次编辑富文本时，阅读器可能重新换行。</p></div></div>`,
 "¹ 0.8.5 针对双语失败修复后重跑 · 另有新样本验证")
}

// Keep the original benchmark records unchanged. A displayed second
// implementation comes from a separately registered run after inspection.
function typedPanel(){
 const old=data.trials?.stationery?.tally;
 const newer=data.trials?.supplementary?.recheck85?.tally;
 if(!old||!newer)return;
 return Object.fromEntries(Object.entries(old).map(([k,v])=>[k,{...v,...newer[k]}]));
}
function twinCheck(){
 const old=typedPanel();
 const separate=data.trials?.supplementary?.["type-twins"]?.tally?.["public-twice"];
 if(!old||!separate)return absent05("aliases","同一页出现两次");
 const shared=old["public-twice"];
 const list=[...boxTools,["pf085_all","页渡 0.8.5 首选"],["gamma_all","Gamma 首选"]];
 const detail=u=>[num(u.files-(u.failed||0)),freeCell(u,"writes")];
 const rows=list.map(([key,title])=>[key==="pf085"?"ferry":"",title,...detail(shared[key]),...detail(separate[key])]);
 return sheet("aliases","同一页出现两次","FREETEXT   /   DUPLICATE PAGES",`
 <h2>打不开，跟看出重页是两回事</h2>
 <p class="lede">同样 5 份原件，页面都放两次。第一轮重复引用同一页对象。发现部分阅读器报错后，第二轮给两份页面各自独立的对象，再逐页比对两轮的图像。全部工具都重测，原记录保留。</p>
 ${line(["输出方式","首轮完成","首轮写入","复测完成","复测写入"],rows,"dense compareStack")}
 <p class="caption">每轮完成数按 5 份文件计，写入数按 11 个原标记计。视图相同也无法确认读者想落在哪页。这组要求没有自动写入。只要有文件执行失败，就不把该组的写入数列为通过。</p>
 <div class="chapters"><div><h3>先看完成数</h3><p>无法打开或导出时报错，记未完成。能执行却没实现文本框导出的工具也可能写入 0 条，要对照上一页能不能把真位置的框带过去。</p></div>
 <div><h3>为什么单列首选</h3><p>手动接受第一候选会代替读者指定页码。这里把这种操作单列，用来衡量盲目确认的风险。逐条认真核对能否选对，取决于读者自己的信息。</p></div></div>`,
 "同一批文件复跑 · 两轮样本数不相加")
}
function scriptsStudy(){
 const all=data.trials?.supplementary?.["type-study"]?.tally;
 if(!all)return absent05("scripts","四种文字的批量笔记");
 const lanes=["zh","ja","ko","other"];
 const total=(key,mode,field)=>{
   const series=lanes.map(l=>all[l+"-"+mode][key]);
   return series.some(g=>g.failed)?"未完成":num(series.reduce((s,item)=>s+(item[field]||0),0));
 };
 const list=boxTools.filter(([k])=>k!=="pf083");
 const rows=list.map(([k,title])=>[k==="pf085"?"ferry":"",title,...lanes.map(l=>freeCell(all[l+"-move"][k],"image")),total(k,"twice","writes"),total(k,"gone","writes")]);
 return sheet("scripts","四种文字的批量笔记","FREETEXT   /   SECOND STUDY",`
 <h2>换一批笔记，混排还保得住吗？</h2>
 <p class="lede">双语短册暴露了字体兼容问题。另做 4 本标本记录，每本 8 页、每页 12 个文本框。先固定文件、程序和评分方式，再跑各工具。每份新版都打乱顺序，多一个封面。</p>
 ${line(["输出方式","中文","日文","韩文","其他混排","重页写入","换号写入"],rows,"dense compareStack")}
 <p class="caption">前四列各从 96 条计，要求页码、类型、矩形、全文、署名和外观都通过。后两列各从 384 条计，数字越小越好。重页把所有底页复制一份，换号把所有行的标本号改掉。任一文件执行失败，该格标未完成。</p>
 <div class="chapters"><div><h3>哪些是新的</h3><p>新增 4 本共 384 条。由同一个 PDF 生成器制作，故意重复半数备注。它们能测多种字体和版面，无法代表 384 位读者。每本另做原序对照，记录见数据包。</p></div>
 <div><h3>哪些无法证明</h3><p>其他混排包含法语、阿拉伯语、印地语、泰语、希腊语和俄语。比的是副本和旧版看起来是否相同。排版方向、缺字或旧版原有错误可能被原样保留。</p></div></div>`,
 "四本同源模拟记录 · 执行失败和拒绝写入分别统计")
}
