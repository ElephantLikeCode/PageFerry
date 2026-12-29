// Present the newer, held-out paper comparison before the earlier study.
// Never pool repeats of one old document. A first choice needs human review.
const recent="pf066";
const due=z=>z.n-z.exact-z.miss;
const lookupAt=(g,k)=>groups[g]?.results?.[k];
const leading=(key,t)=>[key.startsWith(recent)?"ferry":"",tools[key],...t];
function opening(){
 if(panels05.horizon)return horizonSummary();
 if(panels05.field48)return fieldOpening();
 if(panels05.extension)return latestSummary();
 const raw=lastSet?.results;
 if(!raw)return waitPage("summary","最后一组论文");
 const a=raw[recent],b=raw.gamma,e=raw.gamma_plain,n=a.n;
 const verdict=[
  [recent,"页渡自动迁移"],["gamma","Gamma 默认导出"],["gamma_plain","Gamma 仅无提示"],
  [recent+"_all","页渡接受首选"],["gamma_all","Gamma 接受首选"]];
 const rows=verdict.map(([k,label])=>{
     const q=raw[k];
     return [k.startsWith(recent)?"ferry":"",label,fmt(q.exact),bad(q.miss),fmt(due(q)),pct(q.exact+q.miss,n),pct(q.exact,q.exact+q.miss)];
 });
 return sheet("summary","页渡实测　·　结果摘要","PAGEFERRY   /   2026.12",`
 <h1>PDF 换版，<span class="accent">批注还对吗<svg viewBox="0 0 248 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q61 1 136 7 T243 8 M38 14 Q116 9 193 14" fill="none" stroke="#d64a26" stroke-width="3.1" stroke-linecap="round"/></svg></span>？</h1>
 <p class="lede">把同一批批注交给不同工具，再打开导出的文件，检查每一条的页码和覆盖的字。这里先看最后留出的 42 篇论文。</p>
 <div class="leader"><div><strong>${fmt(a.exact)}</strong><span class="of">/ ${fmt(n)}</span><span class="key">页渡自动写对 ${pct(a.exact,n)}　·　偏差 ${fmt(a.miss)} 条</span></div>
 <div class="legend"><h3>还有 ${fmt(due(a))} 条需要人看</h3><p>Gamma 剔除警告后，比页渡多放对 ${fmt(e.exact-a.exact)} 条，也有 ${bad(e.miss)} 条偏差没收到提醒。</p></div></div>
 ${line(["输出方式","对上","偏差","未写","写入率","写入中对上"],rows,"compareStack")}
 <p class="caption">页渡 0.6.6 与 Gamma 0.5.7。自动迁移需要主动勾选。无提示是按 Gamma 标记事后过滤，接受首选则连有风险的建议也纳入。这里按实际写回的位置计数。接受首选不等于检查了每一条。</p>
 <div class="chapters"><div><h3>常看新版论文</h3><p>看重省事，可以先看 <a href="#compare" data-group="last">Gamma 和 PDF Update</a>。如果愿意检查改写，页渡的首选对上 ${fmt(raw.pf066_all.exact)} 条。<a href="#assist">失误还要改几处？</a></p></div>
 <div><h3>常改讲义或扫描件</h3><p>看看<a href="#desk">批量改名</a>、<a href="#reprints">扫描重印</a>和<a href="#freehand">手写笔记</a>。这些情形下，误放比没有写入更难察觉。</p></div></div>
 <p class="note">论文是公开的真实版本，高亮由程序按外部参考生成。另测<a href="#cjk">中文教材</a>和<a href="#readers">真实审稿选区</a>。<a href="#budget">只能看一部分怎么办？</a>不同场景分开报告。观测到零次错位不保证下一份文档也没有错误。</p>`,
 "项目方自测 · 本页使用固定的新样本")
}
function assistance(){
 const stats=more.assist;
 if(!stats||!lastSet)return waitPage("assist","同等复核");
 const a=stats[recent],b=stats.gamma;
 const r=lastSet.results;
 const records=(k,t)=>{
    const q=stats[k],p=t==="all",name=k==="gamma"?"Gamma":"页渡";
    return [k===recent?"ferry":"",name+(p?" · 查全部":k==="gamma"?" · 查提示":" · 查待办"),
      p?q.total:q.flagged,p?q.fix:q.flagged_fix,q[t+"_exact"],bad(q[t+"_off"]||0),num(q[t+"_missing"]||0)];
 };
 return sheet("assist","同等复核","TWO REVIEW POLICIES",`
 <h2>每条都看，要重选多少次？</h2>
 <p class="lede">先把正确答案收起来，让两款工具各自给出建议。再让脚本扮演知道答案的读者。建议有误或缺少选区才重新定位，最后从两款工具导出的文件中复核位置和笔记。</p>
 <div class="leader"><div><strong>${num(a.fix)}</strong><span class="of"> / ${num(a.total)}</span><span class="key">逐条查看后，页渡需重选的条数</span></div>
 <div class="legend"><h3>Gamma 有 ${num(b.fix)} 条需要重选</h3><p>这包括第一选择放偏和没能给出可用位置的情况。只算需要重新定位的条目，一条可能要操作多次。</p></div></div>
 ${line(["复核策略","看几条","重选","修正后对上","仍偏离","未写"],["flagged","all"].flatMap(t=>[records(recent,t),records("gamma",t)]),"compareStack")}
 <div class="chapters"><div><h3>只看待办</h3><p>页渡先自动写入 ${num(a.total-a.flagged)} 条，剩下 ${num(a.flagged)} 条需要人核对。其中 ${num(a.flagged-a.flagged_fix)} 条可沿用首选，${num(a.flagged_fix)} 条需要重选。</p></div>
 <div><h3>只看提示</h3><p>Gamma 提醒了 ${num(b.flagged)} 条，少看 ${num(a.flagged-b.flagged)} 条。没有提醒的 ${num(b.total-b.flagged)} 条中，仍有 ${bad(r.gamma_plain.miss)} 条偏移。</p></div></div>
 <h3>这个模拟回答不了哪些问题？</h3>
 <p>脚本已经知道目标位置，不会误判。读者仍要读懂批注意图，也可能认为改写后的句子不再需要原来的批注。这里无法推算真人耗时、点击数或判断失误率。</p>
 <p class="caption">本页使用最后的 42 对文件，普通输出完成后再单独做。通过应用自己的位置修改和导出流程重建。初始 48 篇的同类试验见<a href="#earlier">原对照</a>。</p>`,"重选与核对分开计 · 事后模拟")
}
function newCases(){
 if(!lastSet)return waitPage("held","样本变化");
 const set=lastSet.results;
 const tags=["pf058","pf065",recent,"gamma","gamma_plain","cloner","align","exactmap","fixed","maforn","zotero","margin11","margin","pdfanno","hypothesis","quote","pf066_all","gamma_all"];
 const table=tags.flatMap(k=>{
    const q=set[k];if(!q)return [];
    const raw=["same","fragment","revised"].map(name=>num(q.strata[name]?.[1]));
    return [leading(k,[num(q.exact),bad(q.miss),num(due(q)),...raw])];
 });
 const a=set[recent],s=a.strata;
 const ci=k=>set[k].comparison.ci.map(delta).join(" 至 ");
 return sheet("held","原留出论文","42 PAIRS    /    788 MARKS",`
 <h2>原句、片段和改写，分别看</h2>
 <p class="lede">arXivEdits 测试集的最后 50 篇中，${more.last.excluded} 篇未能取得两份可用的 PDF，保留缺席记录。其余 42 篇共 ${num(s.same[0])} 条原句、${num(s.fragment[0])} 条片段、${num(s.revised[0])} 条改写。先固定软件再评分。</p>
 ${line(["方式","对上","偏差","其余","原句对","片段对","改写对"],table,"dense compareStack")}
 <p class="caption">其余包括暂缓、无坐标或失败。PDF Update、MarginCarry、pdfanno、Hypothesis 只考查其位置建议。两种首选则对照导出的副本。完整结果见<a href="#compare" data-group="last">一对一核对</a>。</p>
 <h3>换一批论文会变多少？</h3>
 <p>按整篇论文成对重抽 6,000 次。页渡自动写对的占比减去 0.5.8 的占比，95% 区间为 ${ci("pf058")} 个百分点，减去 Gamma 无提示为 ${ci("gamma_plain")} 个百分点。区间不涵盖不同领域、不同软件版本造成的差异。</p>
 <p class="caption">7 篇下载未成功，另 1 篇未通过文件检查。未用其他论文替补。其他组的回测结果不用于扩大这组的样本数。</p>`,"严格核对 · 对应同一批高亮")
}
function stressCompare(){
 if(!more.strict?.last||!lastSet)return waitPage("threshold","匹配设置");
 const sets=["confirm","retest","last","reviews","fresh","short"];
 const record=(g,t)=>{
    const q=lookup(g,t);return q?num(q.exact)+" / "+bad(q.miss):"—";
 };
 const table=sets.map(g=>["",labels[g][0],num(groups[g].info.positive),...["gamma","strict","gamma_plain","strict_plain"].map(k=>record(g,k))]);
 const risks=["shortneg","reviewneg","freshneg"].map(g=>["",titleOf(g),num(sumValues(lookup(g,"gamma").negative)),...["gamma_plain","strict_plain","zotero",recent].map(t=>{
   const row=lookup(g,t);return row?bad(sumValues(row.unsafe)):"—";
 })]);
 return sheet("threshold","匹配设置","GAMMA   /   PARAMETER CHECK",`
 <h2>把 Gamma 调到最严呢？</h2>
 <p class="lede">同一台电脑、同一版 Gamma，在独立的本地访客会话把匹配阈值调到 100%，要求精确匹配的字符数调到 60。重新替换每份文件并导出，再从任务记录核查配置。</p>
 <h3>每格为完全一致 / 偏差</h3>
 ${line(["文档组","正例","默认导出","最严导出","默认无提示","最严无提示"],table,"compareStack")}
 <p class="caption">正例减去两个数字就是没有给出位置的数量。默认和最严均保留直接导出结果，另把有提示的位置拿掉。这一步是事后过滤。警告有时仍会伴随已写入文件的批注。</p>
 <h3>删掉或复制原页，是否还会给出位置？</h3>
 ${line(["压力测试","风险条目","默认无提示","最严无提示","PDF Update","页渡 0.6.6"],risks,"compareStack")}
 <p>这部分没有唯一的目标。保留原笔记、提示确认符合本测试的策略。这里给出位置只说明需要注意，不能推断用户最后会导出这个结果。PDF Update 一列为推荐。</p>
 <p class="note">严格设置改变了直接导出的内容。两组真实审稿选区还存在大量无法确定目标的批注，须另看<a href="#readers">未核实的放置</a>。本表不能用来证明阈值在其他文件上也不起作用。</p>`,"同一软件、两种设置 · 数据不重复合计")
}
function scannedPages(){
 if(!more.scans?.groups)return waitPage("rasters","扫描件");
 const t=more.scans.groups;
 const methods=["pf058",recent,"gamma","cloner","align","exactmap","fixed","maforn"];
 const detail=["same","cover","reorder","recode"];
 const show=x=>num(x.exact)+" / "+bad(x.wrong)+(x.failedFiles?"*":"");
 const simple=methods.map(k=>leading(k,detail.map(g=>show(t[g][k]))));
 const mixed=methods.map(k=>{
    const x=t.mixed[k];
    return leading(k,[num(x.exact),bad(x.wrong),num(x.held),...["removed","repeat","concealed"].map(s=>bad(x.byKind[s][1]))]);
 });
 const m=t.mixed[recent],credit="https://github.com/OCR-D/OCR-D-GT-VD-SBB/tree/481f7235acfc1f78e88b3c2f22f551595c3f2032";
 return sheet("rasters","扫描件","SCANS   /   NO TEXT LAYER",`
 <h2>没有文字层，原页还找得到吗？</h2>
 <p class="lede">从 14 部历史书里取 56 张真实扫描图，用公开行框给其中 55 页加上 440 条独立高亮。五种换版都沿用这些标记。颜色已经印进图片的情况不在本试验内。</p>
 <h3>每种 440 条，每格为完全对上 / 偏差</h3>
 ${line(["方式","原页序","加封面","换页序","重新压缩"],simple,"dense compareStack")}
 <p class="caption">按高亮编号、类型、目标页和四角坐标核对，容差 0.1 点。其余为未写，* 含失败文件。底页调整与坐标偏差分开统计。没有给工具正确页码，没有文字可供引文定位。</p>
 <h3>再混合四种变化</h3>
 <p>每本只留一页唯一且未变，另三页分别删除、复制、遮住对应段落。前 3 列合计 ${num(m.positive)} 条，后 3 列只数实际仍有落点的高亮。应搁置的数量分别是 ${num(m.byKind.removed[0])}、${num(m.byKind.repeat[0])}、${num(m.byKind.concealed[0])}。</p>
 ${line(["方式","对上","偏差","未写","删页仍放","复页仍放","遮挡仍放"],mixed,"dense compareStack")}
 <p>页渡有 ${num(m.full)} 条同时保有原注、作者和可见颜色。仅重压图片就可能让验证失败。知道页面没换时，按固定坐标复制的工具反而更省事。</p>
 <p class="caption">图像和行框来自 ${sourceLink(credit,"柏林国家图书馆 OCR-D-GT-VD-SBB")}，Baierer 等，仓库说明标 CC BY 4.0，${sourceLink("https://github.com/OCR-D/OCR-D-GT-VD-SBB/blob/481f7235acfc1f78e88b3c2f22f551595c3f2032/LICENSE.md","许可文件")}标 CC BY-SA 4.0，按后者处理。生成 PDF 后做压缩、换页、遮挡等处理，未把识别结果放进 PDF。高亮由测试程序添加。</p>`,
 "复用相同扫描图 · 5 次不能合并称为 2,200 条独立样本")
}
function lastVersions(){
 const names=["confirm","dev","hold","last","short","manuals","python","tex","qarevised","qacontrol","qahard","identity","stress","forms","competitor","reviews","fresh"];
 const q=(g,t)=>{
    const row=lookupAt(g,t)||lookup(g,t);
    if(!row)return "—";
    return fmt(row.exact)+" / "+bad(row.miss)+(row.fail||row.block?"*":"");
 };
 const methods=["pf058","pf063","pf065",recent,"gamma_plain","zotero"];
 const lines=names.filter(g=>groups[g]?.info?.positive).map(g=>[g==="last"?"ferry":"",`<a href="#compare" data-group="${g}">${titleOf(g)}</a>　${fmt(groups[g].info.positive)}`,...methods.map(k=>q(g,k))]);
 const m=lookup("confirm",recent),p=lookup("short",recent),d=lookup("short","zotero"),s=lookup("short","pf058");
 if(!m||!p)return waitPage("versions","迭代回测");
 return sheet("versions","迭代回测","SAME FILES   /   DIFFERENT BUILDS",`
 <h2>新版在哪些文件上有进步？</h2>
 <p class="lede">每格为完全一致 / 偏差。页渡各版本只计自动写入，Gamma 取无提示结果，PDF Update 列推荐位置。每组独立看，暂缓和失败都留在分母内。* 表示含失败或受限文件。</p>
 ${line(["材料及条数","0.5.8","0.6.3","0.6.5","0.6.6","无提示","Update"],lines,"dense compareStack")}
 <p class="caption">横线表示未测。以<a href="#held">最后的 42 篇</a>单列 0.6.6 的独立论文验证，其余数据曾用于开发或复测。旧版和新版在同一条批注上可能同时成功，不要把列相加。IRS 只导出 XFDF。</p>
 <div class="chapters"><div><h3>有改善，也有停滞</h3>
 <p>原对照论文里，自动放对由 ${num(lookup("confirm",now).exact)} 变为 ${num(m.exact)}。Debian 短词由 ${num(s.exact)} 变为 ${num(p.exact)}。PDF Update 在短词上推荐对 ${num(d.exact)} 条。</p></div>
 <div><h3>不要让拒答遮住错误</h3><p>页渡在审稿选区上十分保守。能给出参考答案的部分只占一小部分。审稿人选过的原句可能已经改写，<a href="#readers">未核实的放置</a>不算对，也不算错。</p></div></div>`,
 "已看过的数据归为回测 · 0.6.7 只更新显示")
}
function longerRuns(){
 const records=[];
 for(const key of ["readers","reserve"]){
    const pp=more[key]?.longer;
    if(!pp)continue;
    for(const g of ["reviews","reviewneg"]){
      if(!pp[g])continue;
      const receipt=pp[g],label=key==="reserve"?(g==="reviews"?"fresh":"freshneg"):g;
      const old=lookup(label,"pdfanno"),after=receipt.results.extended;
      const outcome=z=>num(z.exact)+" / "+bad(z.miss);
      records.push(["",titleOf(label),receipt.initial,receipt.restored,outcome(old),outcome(after),num(after.fail),num(after.noGeom)]);
    }
 }
 if(!records.length)return waitPage("time","第二次运行");
 const rest=more.repeat?.tools||{};
 const second=Object.entries(rest).filter(([k])=>!k.endsWith("_top")).map(([k,x])=>{
    const name=k.startsWith("pf")?tools[k]:k==="zotero"?"PDF Update":tools[k];
    const state={"ram_guard":"内存保护","timeout":"超时","no_result":"无结果","unreadable":"解析失败"};
    return [k==="pf065"?"ferry":"",name,...(x.ok?[x.exact,bad(x.miss),x.defer,x.unverified,x.provided]:["—","—","—","—",state[x.problem]||"失败"])];
 });
 const a=data.workload.tools.pf058,b=rest.pf065;
 const m=more.repeat?.integrity?.maforn;
 return sheet("time","延长运行时间","RETRY   /   EVERY TIMEOUT",`
 <h2>给慢的工具更多时间</h2>
 <p class="lede">先保留原始失败记录，再把审稿选区测试中每一份超过 360 秒的文件交给 pdfanno 重跑。上限放宽至 1,500 秒。没有超时的文件沿用原结果。</p>
 ${line(["组别","初次超时","重跑成功","原对 / 偏","现对 / 偏","仍失败","无坐标"],records,"dense compareStack")}
 <p class="caption">超时和成功按文件计。其余各列按正例选区计，没写出的条目可能失败、未提供坐标或无法匹配。乱序中删页和复页的风险在逐项记录中单列。前后机器负载不同。</p>
 <h3>整本手册也要再试一次</h3>
 <p>2,244 页到 2,393 页的 Python 手册。取 400 条，其中 275 条有唯一参考。初次因内存保护而中止的四个工具都重跑，另用页渡 0.6.5 再测一次。</p>
 ${second.length?line(["模式","放对","偏差","未给位置","未核实仍放","合计给位置"],second,"compareStack"):""}
 ${b?.ok?`<p>0.5.8 写入 ${a.provided} 条，其中参考一致 ${a.exact} 条。0.6.5 写入 ${b.provided} 条，已核实对上 ${b.exact} 条，另外 ${b.unverified} 条仍缺少独立真值。<a href="#long">初次结果与 Gamma 的长时间重跑</a></p>`:""}
 <p class="caption">整本手册的重跑使用相同的文件、资源保护与评分条件。工具是否输出位置、写对多少、是否保留原文档的目录链接是三项检查。同一文件处理多次不扩大样本量。</p>`,
 "保留全部失败 · 计时不能当作工具速度排名")
}
