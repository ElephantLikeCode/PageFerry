function heavy(){
 const w=data.workload,t=w.tools,a=t[now]||t.pf055,c=data.integrity?.[now];
 const failStatus=(k,q)=>k==="gamma"?"等候超时":({"ram_guard":"内存保护","timeout":"限时内未完成","no_result":"未生成结果","unreadable":"无法解析"})[q.problem]||"无结果";
 const large=[now,"gamma","gamma_long","gamma_long_plain","zotero","margin11","cloner","fixed","maforn","pdfanno"].flatMap(k=>{
    const q=t[k]||(data.preview&&k===now?a:null);
    if(!q)return [];
    return [[styleOf(k),tools[k],...q.ok?[q.exact,bad(q.miss),q.defer,q.unverified,q.provided]:["—","—","—","—",failStatus(k,q)]]]
 });
 const form=lookup("forms",now),field=data.forms.gamma;
 const valid=c&&c.original===c.pages&&c.same.text===c.original&&c.table&&c.same.links===c.original&&c.same.boxes===c.original;
 return sheet("long","大文件与表格","A FULL MANUAL   /   FORMS",`
 <h2>四百条批注，一次交给它</h2>
 <p class="lede">取 Python 标准库整本手册，旧版 ${fmt(w.pages[0])} 页，新版 ${fmt(w.pages[1])} 页。先在 400 个不同的旧页上标记数字、短词、短语和段落，再找答案。新版保留官方 PDF 原件。</p>
 <h3>能独立核实 ${a.eligible} 条，还有 ${w.count-a.eligible} 条缺乏唯一证据</h3>
 ${line(["工具","核实对上","核实偏差","核实暂缓","未核实仍给位置","给位置合计"],large,"dense compareStack")}
 <p class="caption">前三列分母均为 ${a.eligible}。不能核实的位置单列。“给位置”包含建议和写入，不代表全都正确。默认客户端等候 Gamma 任务 180 秒后超时。单独放宽上限至 40 分钟，取得了导出件。测试机并行负载不同，不按耗时排名。</p>
 <div class="chapters"><div><h3>还要看多少条？</h3>
 <p>页渡在 Chrome 离线版里实际写了 ${a.written} 条，余下 ${a.total-a.written} 条待核对。已写入部分有 ${a.unverified} 条尚不能判定。${valid?`逐页核查显示，正文、页面尺寸、链接和目录均与目标一致。`:`导出件共 ${num(a.output?.[0])} 页、${num(a.output?.[1])} 项目录和 ${num(a.output?.[2])} 个链接。`}</p></div>
 <div><h3>这些时间只供估量</h3>
 <p>本机从开始处理到生成副本约 ${(a.overall_ms/60000).toFixed(1)} 分钟，进程树峰值约 ${(a.peak_tree_mib/1024).toFixed(1)} GiB。点选、保存到磁盘和真人判断都不计时。整书与节选有重叠。</p></div></div>
 <h3>有签名标记的空表，为什么另存批注？</h3>
 <p>16 对 IRS 公开空表，${form.n} 条选区。检测到签名相关标记后，页渡只另存 XFDF，自动写对 ${form.exact} 条，偏差 ${form.miss} 条。用 XML 和 Apache PDFBox 读回坐标，未在所有阅读器逐个验证导入。</p>
 <p class="caption">Gamma 保留了 ${fmt(field.new_fields)} 个表单控件，目录字典中 /Perms 仍在的有 ${field.perm_after} / 16，Cloner 自动配页为 ${data.forms.cloner.perm_after} / 16。这里只检查结构，不能据此判断签名有效性。<a class="screen" href="#compare" data-group="forms">看各工具的表格结果</a></p>`,
 "整本手册单独统计 · 空表不含填报信息")
}
function sampling(){
 const ref=groups[first].info,z=data.rival.normal,u=data.rival.broken,b=lookup("competitor",now),qa=groups.qarevised.info.flow;
 const use=(r,t)=>r.breakdown[t]||(data.preview?r.breakdown.pf054:null);
 const make=(k,score)=>{const v=lookup(k,score);return v?`${v.exact} / ${v.miss}`:"—"};
 const tables=[now,"gamma","gamma_plain","zotero","margin11","cloner","pdfanno"].map(k=>{
   const c=use(z,k.replace("_plain","")), e=use(u,k.replace("_plain",""));
   return [styleOf(k),tools[k],make("qarevised",k),make("qahard",k),make("competitor",k),
      ...k==="gamma_plain"?["—","—"]:[c?(c.agrees||0)+" / "+z.eligible:"—",e?(e.agrees||0)+" / "+u.eligible:"—"]]
 });
 const r=ref.flow.reject||{};
 return sheet("limits","哪些题没算进去","SAMPLE   /   UNCERTAINTY",`
 <h2>好测的句子，更容易留下来</h2>
 <p class="lede">没有唯一参考位置，就不知道哪一个工具对。筛掉这些句子本身会影响结果。读者的笔记可能恰好集中在最容易改动的段落。</p>
 <div class="fold"><div><h3>新一轮论文</h3><p>从 ${fmt(ref.flow.links)} 条对齐记录中排除 ${fmt(r.placeholder||0)} 条占位或缺失记录、${num(r.one_many||0)} 条非一对一记录，其余也要能在新旧 PDF 精确框选。按篇限额后，最后保留 ${fmt(ref.n)} 条。</p></div>
 <div><h3>问答证据</h3><p>QASPER 抽到 24 篇，14 篇 PDF 完全一致。另 10 篇有 ${qa.available} 段候选，${qa.reject.before_unmapped} 段在旧版找不到，${qa.reject.before_multiple} 段不唯一，另 10 段新版有歧义或文字变化。只剩 ${qa.n} 段可直接评分。</p></div></div>
 <h3>读者选段与第三方试题</h3>
 ${line(["工具","问答 47","疑难 39","自带题 58","复核 A","复核 B"],tables,"dense compareStack")}
 <p class="caption">前三列为完全对上数 / 偏差数。后两列为重核后对上数 / 可重核数。问答疑难组由本项目按上下文标定，包括 31 条来源重复、6 条改写、2 条目标重复。它和问答组来自同一批材料。均为重建选区。</p>
 <h3>原题和复核结果都展示</h3>
 <p>pdfanno 自带题采用项目给出的定位。对 ${z.n} 条正例，页渡写对 ${b.exact} 条，${b.miss} 条与参考不符。用上下文独立重找时，A 组只有 ${z.eligible} 条可以核实，其中 ${z.agrees} 条与原答案一致。B 组为另外 ${u.n} 条低置信度题，仅 ${u.eligible} 条能重核，${u.agrees} 条与原标签一致。</p>
 <p class="note">重核使用前后文与字形，和页渡的证据相关，也可能偏向它。保留原有标签并单列分歧。不能把全部分歧解释为对方答案错了。低置信度题不作为已知删页。</p>`,
 "与 PDF 文本完全对应只是一种任务定义")
}


function matrix(){
 const tags=[now,"gamma","gamma_plain","zotero","margin11","pdfanno"];
 const show=(g,k)=>{
   const v=lookup(g,k);if(!v)return "—";
   const extra=v.fail+v.block;
   if(extra===v.n)return "未完成";
   return fmt(v.exact)+"/"+bad(v.miss)+(extra?"*":"")
 };
 const chosen=Object.keys(labels).filter(k=>data.experiments[k]?.info?.positive>0);
 const body=chosen.map(g=>[g===first?"ferry":"",`<a href="#compare" data-group="${g}">${titleOf(g)}</a> · ${groups[g].info.positive}`,...tags.map(t=>show(g,t))]);
 const cli=lookup(first,"pdfanno"),z=lookup("short","zotero"),b=lookup("short",now),
      py=lookup("python","zotero"),book=lookup("python",now);
 const budget=data.timeout.dbde;
 return sheet("matrix","初始对照　·　页渡 0.5.8","ORIGINAL SETS",`
 <h2>换一种文档，结果会变</h2>
 <p class="lede">页渡列使用 0.5.8。每格为完全对上数 / 偏差数，材料旁标出可评分的总数。前 3 列能输出文件，后 3 列是定位建议。点开材料名可查看所有工具、暂缓和失败的条数。</p>
 ${line(["材料与正例数","页渡","Gamma","无提示¹","Update²","Margin³","pdfanno"],body,"dense compareStack")}
 <p class="caption">¹ Gamma 事后只留无提示结果。² PDF Update 推荐。³ MarginCarry 推荐。* 部分文件运行失败。页渡对空表输出 XFDF。删页和重页另表记录。样本有复用，请勿按列累加。追加手册见<a href="#gcc">补充检查</a>。</p>
 <div class="chapters"><div><h3>短词是页渡的弱项</h3>
 <p>Debian 说明中 PDF Update 推荐对 ${z.exact} 条，偏差 ${z.miss} 条。页渡自动写对 ${b.exact} 条。Python 手册里它推荐对 ${py.exact} 条，页渡写对 ${book.exact} 条。推荐并不代表已导出 PDF。</p></div>
 <div><h3>有原句也可能没坐标</h3><p>新论文中 pdfanno 给出的页码与文字有 ${cli?.anyText??"—"} 条相符，有 ${cli?.noGeom??"—"} 条没有几何范围。对这类结果，无法验证落在同页同一句的哪一次出现。</p></div></div>
 <p class="note">常规小组的 pdfanno 单文档限时 360 秒。单独把两本 Debian 手册放宽到 1,500 秒，德语版用时约 ${Math.round(budget.seconds/60)} 分钟，命中 ${budget.exact}/${budget.n}，英语版仍超时。加时结果不覆盖原表。</p>`,
 "表内省略其余状态 · 不给工具排总名次")
}
const delta=x=>x==null?"—":(x>0?"+":"")+(x*100).toFixed(1);
function confidence(){
 const info=groups[first].info,r=lookup(first,now);
 const old=lookup(first,"pf057"),tags=["pf04","gamma","gamma_plain","zotero","margin11","margin","pdfanno","cloner"];
 const comparisons=tags.flatMap(k=>{
   const row=lookup(first,k),z=row?.comparison;
   if(!z)return [];
   return [["",tools[k],z.a,z.b,z.both,z.neither,delta(z.gain),z.ci?z.ci.map(delta).join(" 至 "):"—"]];
 });
 const types=[["same","原句"],["fragment","短选区"],["revised","句子改写"]];
 const strata=[now,now+"_all","pf04","gamma","gamma_plain","zotero","zotero_top","margin11","pdfanno"].flatMap(t=>{
    const a=lookup(first,t);if(!a)return [];
    return [[styleOf(t),tools[t],...types.map(([g])=>a.strata[g].slice(1,3).join(" / ")),rate(a.macro)]];
 });
 const base=lookup(first,"pf04"),b=base.comparison||{};
 return sheet("confidence","按同一条批注配对","PAIRED DIFFERENCES",`
 <h2>哪些地方在进步？</h2>
 <p class="lede">每条批注都保留同一个编号。把新一轮 ${info.n} 条按实际任务拆开看，句子改写时以新版里对应的整句为准。只找回原来相同的几个字也会扣分。</p>
 ${line(["工具",...types.map(([k,l])=>l+" · "+info.strata[k]),"逐篇平均"],strata,"dense compareStack")}
 <p class="caption">分组数字为对上 / 偏差。“逐篇平均”先算各篇对上比例再平均，每篇权重相同。页渡全选、PDF Update 首选都包含需核对的候选。</p>
 <h3>页渡自动结果与各项对照的差值</h3>
 ${line(["对照","只页渡对","只对照对","都对","都没对上","差值","95% 区间"],comparisons,"dense compareStack")}
 <p class="caption">差值为页渡自动写对比例减对方写对比例，单位为百分点。按论文有放回抽样 6,000 次，取 2.5% 和 97.5% 分位。仅表示这批论文的抽样波动，不含答案误差、不同任务偏好和挑选样本的影响。</p>
 <p>较 0.4 版，${b.ahead} 篇多带走了批注，${b.behind} 篇减少。若把待核对的首选也算上，正确位置从 ${data.firstSuggestions[first].pf04.exact} 条增加到 ${data.firstSuggestions[first][now].exact} 条。${old?`修正旧例的标题冲突后，0.5.7 和 0.5.8 在这批都自动写对 ${r.exact} 条、偏差 ${r.miss} 条。`:""}</p>`,
 "近似标准另列 · 暂缓不给正确分")
}


function extraStudy(){
 const paper=groups.manuals?.info,ctrl=groups.manualneg?.info;
 const detail=lookup("manuals",now),neg=lookup("manualneg",now);
 const total=ctrl?.n??0;
 const negSize=neg?.negative??{};
 const rows=[now,"pf059","gamma","gamma_plain","zotero","margin11","margin","cloner","fixed","maforn","pdfanno"].flatMap(k=>{
   const a=lookup("manuals",k),b=lookup("manualneg",k);
   if(!a||!b)return [];
   const cut=a.fail+b.fail+(b.negativeDetail?.unresolved||0);
   return [[styleOf(k),tools[k],a.exact,bad(a.miss),b.exact,bad(b.miss),bad(b.unsafe.drop||0),bad(b.unsafe.double||0),cut||0]]
 });
 const r=data.sensitivity.confirm?.counts;
 const c=data.supplement.candidate?.groups||{};
 const diff=(k)=>{
  const z=c[k]?.results?.pf059,b=lookup(k,now);
  if(!z||!b)return "…";
  const d=z.exact-b.exact;
  return d===0?"持平":(d>0?"多":"少")+Math.abs(d)+" 条";
 };
 const trial=lookup("manuals","pf059");
 const note=trial&&neg?`追加组写对 ${trial.exact} 条，偏差 ${trial.miss} 条。回到已经用过的材料，Debian 短标记${diff("short")}，Python 手册${diff("python")}，新一轮论文${diff("confirm")}。`:"尚未完成候选版的复测。";
 if(!paper||!detail||!ctrl||!neg)return sheet("gcc","补充检查","ADDITIONAL MANUALS","<h2>候选版与公开手册</h2><p>补充实验进行中</p>","补充对照");
 return sheet("gcc","补充检查","GCC   /   SHORT MARKS",`
 <h2>面对更多短词和数字</h2>
 <p class="lede">从 ${sourceLink("https://gcc.gnu.org/onlinedocs/","GCC 官方手册")} 14.2.0 版先抽 ${total} 条。对照 15.3.0 版，有 ${detail.n} 条能独立核实，另 ${total-detail.n} 条保留缺口。两版可用 ${paper.books} 本，另一本未取到。长手册各取首、中、末三段。</p>
 <h3>同一批旧标记，两种不同的去向</h3>
 <p>左侧比较真实换版。右侧仅改动旧版的页序和份数，有 ${neg.n} 条保留一份、${negSize.drop} 条被删除、${negSize.double} 条有两份。重复页能找到两份的任意一份，也不能说明读者想选哪份。</p>
 ${line(["工具","换版对上","换版偏差","保留对上","保留偏差","删页给位","重页给位","失败"],rows,"dense compareStack")}
 <p class="caption">“给位”包括直接写入或推荐。失败合计两种试验中无法执行的条数。未显示的状态可在网页切换<a href="#compare" data-group="manuals">真实换版</a>或<a href="#compare" data-group="manualneg">乱序对照</a>查看。两组有重复，不能相加。</p>
 <div class="chapters"><div><h3>尝试增加自动迁移</h3>
 <p>实验版 0.5.9 检查标记两侧的连续原文能否分别锁定唯一位置。${note} 这些回测和预先封存的首轮结果分开保留。</p></div>
 <div><h3>对照工具也受文字提取影响</h3>
 <p>在 ${r.total} 条新论文标记中，MarginCarry 与适配版同时推荐了 ${r.both_recommended} 条，页码相同 ${r.same_page} 条。原阅读器的 ${r.reader_wrong} 条严格偏差中，${r.reader_wrong_f90} 条字形 F1 达到 90%，${r.reader_wrong_one_or_two} 条只差一两个字形。</p></div></div>
 <p class="note">论文和手册没有共同的总分。测的是能否在指定位置恢复选区，不能推断笔记在新版仍然适用。此页是补充测试，评分规则和程序在读取本组结果前固定。</p>`,
 "GCC 手册 · 附加实验")
}

// Real ranges, a context audit, labelled originals, raw inputs and control risks.
const grades=()=>data.publicReview||{};
const waitPage=(id,title)=>sheet(id,title,"PREVIEW","<h2>数据核对中</h2>","内部校样");
const series=(chapter,key="cleanfront")=>grades()[chapter]?.native?.[key]||{};
const editorialStyle=k=>k==="pf060"?"ferry":"";
const twin=(a,b)=>num(a)+" / "+(b==null?"—":bad(b));
const caseNames=[now,"pf059","pf060","gamma","gamma_plain","zotero","margin11","margin","pdfanno","cloner","fixed","maforn"];
const nativeNames=[now,"pf059","pf060","gamma","gamma_plain","cloner","fixed","maforn","cloner_guided",now+"_guided"];
function readerStudy(){
 const a=grades().readers?.inventory,b=grades().reserve?.inventory;
 if(!a||!b)return waitPage("readers","审稿原选区");
 const x=lookup("reviews",now),y=lookup("fresh",now);
 const location=(k,t)=>{
   const v=lookup(k,t);
   if(!v)return ["—","—","—"];
   return [twin(v.exact,v.miss),num(v.n-v.exact-v.miss),num(v.unverified)];
 };
 const body=caseNames.map(k=>[styleOf(k),tools[k],...location("reviews",k),...location("fresh",k)]);
 const pick=(id,inv,z)=>`先收集 ${inv.pages} 个讨论页的 ${inv.distinct} 份附件。其中 ${inv.eligible} 份有文字标记。能与出版稿配对的 ${num(z?.total)} 处，独立规则可确定 ${num(z?.n)} 处，另 ${num(z?.unknown)} 处暂时无法核实。<a href="#compare" data-group="${id}">逐项比较</a>`;
 return sheet("readers","审稿原选区","REVIEW   /   PUBLISHED ARTICLE",`
 <h2>换成审稿人真正划的那几笔</h2>
 <p class="lede">从 ${sourceLink("https://publications.copernicus.org/services/public_peer_review.html","Copernicus 公开评议")}的附件找回原始文字范围，统一换成带编号的高亮，再到出版稿中找同一段。原件没有提供新版答案。</p>
 <div class="chapters tight"><div><h3>首组　·　${sourceLink("https://acp.copernicus.org/articles/21/16609/2021/acp-21-16609-2021-discussion.html","ACP")}、${sourceLink("https://tc.copernicus.org/articles/15/1719/2021/tc-15-1719-2021-discussion.html","TC")}</h3><p>${pick("reviews",a,x)}</p></div>
 <div><h3>留出　·　${sourceLink("https://amt.copernicus.org/articles/15/3353/2022/amt-15-3353-2022-discussion.html","AMT")}、${sourceLink("https://hess.copernicus.org/articles/29/1259/2025/hess-29-1259-2025-discussion.html","HESS")} 等</h3><p>${pick("fresh",b,y)}</p></div></div>
 <h3>每组三列依次为对上 / 偏差、无落点、未知中给了位置</h3>
 ${line(["方式","首组对 / 偏","无落点","未知给位","留出对 / 偏","无落点","未知给位"],body,"dense compareStack")}
 <p class="caption">首选和无提示筛选的口径与前表一致。无落点包含暂缓、失败、无坐标和受限。未知项全部排除在命中率之外，给位置也不自动算错。“—”表示没有测这一组合。两组文件无相同摘要，组内可能有同一篇论文的多份审稿。</p>
 <p>审稿常指向短词、错误和后续被重写的地方。只有新旧都能精确定位的未改文字进入上表前两列。被排除的部分另抽样，下一页看改写和消失的句子。</p>
 <p class="note">留出组有 1 处标记没覆盖可提取字形，仍保留在原生对象检查中。为避免把服务故障当成定位错误，访客空间冲突或容量不足时，用相同输入独立重试一次。原失败计数保留在数据包内。</p>`,
 "原范围 · 统一编号高亮 · 真正换版")
}
function auditStudy(){
 const audit=grades().audit;
 if(!audit)return waitPage("audit","上下文复查");
 const body=[now,now+"_all","pf059","gamma","gamma_plain","gamma_all","zotero","zotero_top","margin11","margin","pdfanno","cloner","maforn"].flatMap(k=>{
   const r=audit[k];
   return r?[[styleOf(k),tools[k],twin(r.same.exact,r.same.miss),twin(r.revised.exact,r.revised.miss),
      r.revised.meanF.toFixed(3),r.removed.placed,r.unknown.placed,r.scored.fail+r.unknown.fail+r.removed.fail]]:[];
 });
 const me=audit[now],yes=audit[now+"_all"],other=audit.gamma;
 if(!me||!yes||!other)return waitPage("audit","上下文复查");
 return sheet("audit","上下文复查","CHANGED WORDS   /   AUDIT",`
 <h2>如果作者按意见改过了呢？</h2>
 <p class="lede">从首组无法自动核实的 549 条里按附件抽 166 条，每份最多 12 条。在查看工具输出之前，用新旧上下文判断哪些话还在、哪些已改。标签由 AI 助手判读，未做双人复核。</p>
 <h3>原文仍在 31 条，已有改写 78 条，消失 8 条，仍有疑义 49 条</h3>
 ${line(["方式","未改对 / 偏","改写对 / 偏","改写 F1","消失给位","疑义给位","失败"],body,"dense compareStack")}
 <p class="caption">偏差是工具实际给出的位置未与参考范围完全吻合，缺失另计。改写列的 F1 按同页字形重叠计，缺失为 0。消失或有疑义的条目单独点数。读者原建议可能已被采纳，即使位置吻合也应先判断有没有必要迁移。</p>
 <div class="chapters"><div><h3>页渡主动放弃了多少？</h3><p>31 条仍在的原文，自动写对 ${me.same.exact} 条。改写的 78 条里，自动写入 ${me.revised.exact+me.revised.miss} 条。若不检查就接受全部首选，改写中会有 ${yes.revised.exact} 条正确、${yes.revised.miss} 条偏差。</p></div>
 <div><h3>Gamma 在这批上的表现</h3><p>未改的对上 ${other.same.exact} 条，改写的对上 ${other.revised.exact} 条，分别有 ${other.same.miss}、${other.revised.miss} 条偏差。另有 ${other.removed.placed} 条旧段落已消失，仍写入了一个位置。</p></div></div>
 <p class="note">此页重复使用首组文件和既有输出，只有独立判读的参考位置变化。数字用于找弱点，不能外推到 549 条里的其余部分，更不能与上一页相加。</p>`,
 "抽样复读 · AI 判读 · 不作人工金标准")
}
function objectGrade(t,x){
 const n=x[t];
 return n?[num(n.exact),bad(n.miss),num(n.absent+n.fail),num(n.bound)+" / "+num(n.edges)]:["—","—","—","—"]
}
function typedStudy(){
 const a=grades().readers?.inventory,b=grades().reserve?.inventory;
 if(!a||!b)return waitPage("typed","便签和修改");
 const A=series("readers"),B=series("reserve"),q=grades().correction;
 const body=nativeNames.map(k=>[editorialStyle(k),tools[k],...objectGrade(k,A).slice(0,3),...objectGrade(k,B).slice(0,3)]);
 const types=["Highlight","Text","Caret","Group","Reply","StrikeOut","Underline","Squiggly","Ink","FreeText","Square","Circle"];
 const c=(s,t)=>s?.byType?.[t];
 const sub=types.filter(t=>c(A.pf060,t)||c(B.pf060,t)).map(t=>["",({Highlight:"高亮",Text:"独立便签",Caret:"插入符",Group:"组合成员",Reply:"回复",StrikeOut:"独立删除线",Underline:"下划线",Ink:"手写",FreeText:"文本框"})[t]||t,
   ...[A,B].map(set=>{let z=c(set.pf060,t);return z?fmt(z.exact)+" / "+fmt(z.n):"—"})]);
 const edge=r=>r?fmt(r.bound)+" / "+fmt(r.edges):"—";
 return sheet("typed","便签、修改和回复","ORIGINAL GEOMETRY   /   RELATIONS",`
 <h2>把“改成这句话”连同删除线带走</h2>
 <p class="lede">取首组 ${a.fileCount} 份、留出组 ${b.fileCount} 份原件，给目标加一张封面。保留原批注类型、坐标和父子关系，用编号替换作者和评论。逐项核验原页、类型、几何、作者、正文与关联。</p>
 <h3>首组 ${fmt(a.objects)} 项，留出 ${fmt(b.objects)} 项</h3>
 ${line(["工具","首组完整","不符","未写或失败","留出完整","不符","未写或失败"],body,"dense compareStack")}
 <p class="caption">不符项可能位置正确但评论或类型变化。单列给定页码的操作。回复要挂回原父项，不要求弹出图标位置相同。外观和富文本未列入完整性指标。组内同一批注的不同模式不相加。</p>
 <div class="chapters tight"><div><h3>0.6.0 完整项 / 输入项</h3>${line(["类型","首组","留出"],sub,"dense compareStack")}</div>
 <div><h3>谁回复了谁？</h3><p>首组有 51 条删除线与插入符组合，另有 20 条真实回复。只有两端均合格且子项指回正确父项才算保留。0.6.0 保留首组 ${edge(A.pf060)}，留出 ${edge(B.pf060)}。Cloner 指定页码时为 ${edge(A.cloner_guided)} 和 ${edge(B.cloner_guided)}。</p>
 <p class="caption">首次准备时将富文本字段设成空值，Cloner 给定页码只跑通 ${q?.neutral??"—"} 份，原文件能跑通 ${q?.raw??"—"} 份。该批全部作废。改成删除字段后，全体工具都重新测试。</p></div></div>`,
 "0.6.0 首组探索 · 留出前锁定程序")
}
function riskCount(x){
 if(!x)return ["—","—","—"];
 return [twin(x.exact,x.miss),bad(x.risk),num(x.failedUnsafe+x.fail)]
}
function riskStudy(){
 const a=series("readers","cleandup"),b=series("reserve","cleandup");
 const meta=(set)=>Object.values(set)[0];
 const key=meta(a),test=meta(b);
 const body=nativeNames.filter(k=>!k.endsWith("_guided")).map(k=>[editorialStyle(k),tools[k],...riskCount(a[k]),...riskCount(b[k])]);
 const txt=(group,t)=>{
   const x=lookup(group,t);
   if(!x)return ["—","—","—"];
   return [twin(x.exact,x.miss),bad((x.unsafe?.drop||0)+(x.unsafe?.double||0)),num(x.fail+(x.negativeDetail?.unresolved||0))]
 };
 const rows=[now,"pf060","gamma","gamma_plain","zotero","margin11","margin","pdfanno"].map(k=>[styleOf(k),tools[k],...txt("reviewneg",k),...txt("freshneg",k)]);
 const captions=["工具","首组对 / 偏","危险给位","失败","留出对 / 偏","危险给位","失败"];
 const desc=(v,n)=>v?fmt(v[n])+" 条唯一，"+fmt((v.total??v.n)-v[n])+" 条删除或重复":"核对中";
 return sheet("typerisk","原页变化","MISSING OR COPIED PAGES",`
 <h2>没有唯一落点，谁替你做了决定？</h2>
 <p class="lede">用同一批审稿件造出明确答案。每页独立决定删去、留一份或留两份，再换序、加封面。“危险给位”把删页和重页仍直接放置或推荐的条目相加，无法运行的条目单列。</p>
 <h3>保留原生批注类型、几何和关系</h3>
 <p class="tightCaption">首组 ${desc(key,"unique")}。留出 ${desc(test,"unique")}。</p>
 ${line(captions,body,"dense compareStack")}
 <h3>只比较原文字范围，统一换成编号高亮</h3>
 <p class="tightCaption">首组 ${desc(lookup("reviewneg",now),"n")}。留出 ${desc(lookup("freshneg",now),"n")}。</p>
 ${line(captions,rows,"dense compareStack")}
 <p class="caption">每组“对 / 偏”只看保留一份的旧页。两张表共用了大部分原始选区，前者查原对象，后者只查文字。给出重复页中的一份不一定是错位，却不能证明符合读者意图。数据包保留删页与重页明细。</p>
 <p class="note">按条计会放大密集批注的影响。留出组有一份就贡献了 300 条文字范围。每份文件的明细可按编号单独检查。<a href="#compare" data-group="reviewneg">首组数据</a>　<a href="#compare" data-group="freshneg">留出数据</a></p>`,
 "已知逐页映射 · 不代表现实发生率")
}
function originalStudy(){
 const a=grades().readers?.raw||{},b=grades().reserve?.raw||{};
 const tags=[now,"pf060","gamma","cloner","fixed","maforn","cloner_guided"];
 const seq=(t,s)=>t.map(k=>[editorialStyle(k),tools[k],...["provided","geometry","lf","strict","files","failures","changed"].map(n=>num(s[k]?.[n]))]);
 const columns=["模式","写入","几何关系","统一换行","严格","有副本","失败","底页差异"];
 return sheet("authentic","原件对照","UNTOUCHED SOURCE FILES",`
 <h2>不改动原评论，再做一遍</h2>
 <p class="lede">直接以期刊公开 PDF 原件为输入，保留真实评论、作者、空内容和原来的富文本字段。目标仍是只加封面的空白注释副本。重新运行能导出 PDF 的几种方法，不沿用编号结果。</p>
 <h3>首组　·　${num(a.pf060?.books)} 份，${num(a.pf060?.n)} 项</h3>
 ${line(columns,seq(tags,a),"dense compareStack")}
 <h3>留出　·　${num(b.pf060?.books)} 份，${num(b.pf060?.n)} 项</h3>
 ${line(columns,seq(tags,b),"dense compareStack")}
 <p class="caption">从“几何关系”到“严格”逐步收紧。几何关系要求目标页、类型和坐标符合，且回复或组合成员挂在对应的父项。统一换行另要求纯文本作者和正文一致，忽略回车与换行的编码区别。严格列连换行也须一致。每个输出对象只能匹配一次。</p>
 <div class="chapters"><div><h3>底页也要检查</h3><p>最后三列按文件计。去除批注显示，比较目标与导出件的页数、尺寸、旋转、正文与渲染缩图。底页差异只提示需要另查，不能直接认定损坏。</p></div>
 <div><h3>这一页仍有边界</h3><p>这里查的是控制变量下能保住多少原对象。未验证每个阅读器的弹窗、富文本样式与交互。给定页码的 Cloner 得到了正确对应关系。原件和评论没有随报告分发。</p></div></div>`,
 "原件未经重写 · 与前两页样本重合")
}

function provenance(){
 const link=(url,name)=>sourceLink(url,name);
 const sha=data.sha256;
 const git=(repo,tag,name)=>link("https://github.com/"+repo+"/tree/"+tag.split(" @ ").at(-1),name);
 const v=data.toolchain;
 const mz="https://github.com/mozilla/pdf.js/blob/901028623eabe97a7bd611627200d4a3659de4aa/test/test_manifest.json";
 const records=[
 ["真实论文的两个版本",`${link("https://aclanthology.org/2022.emnlp-main.641/","arXivEdits 论文")} 与 ${git("chaojiang06/arXivEdits","113913d68522c1c8428d8e191d5c9bed633da6ce","对齐数据")}。在同一测试集的 150 篇中固定排序，依次取 36、48、16、50 篇。把参考句映射到 v1 和 v2，再附加测试高亮。对齐数据含人工标注与算法结果。`],
 ["问答与原生批注",`${link("https://aclanthology.org/2021.naacl-main.365/","QASPER")} 提供答题线索，模拟读者选区。${link(mz,"Mozilla PDF.js")} 整理的测试原件自带批注。没有真实用户跨版本迁移的最终答案。`],
 ["手册和短标记",`${link("https://tug.org/texlive/doc.html","TeX Live")} 手册，Debian ${link("https://www.debian.org/releases/bookworm/releasenotes","12")} 和 ${link("https://www.debian.org/releases/trixie/releasenotes","13")} 发行说明，Python ${link("https://www.python.org/ftp/python/doc/3.11.0/","3.11.0")} 和 ${link("https://docs.python.org/3.12/download.html","3.12")} PDF。翻译、多轮抽样和乱序组互相关联。`],
 ["表格与差异检查",`${link("https://www.irs.gov/prior-year-forms-and-instructions","IRS 2023、2024 空白表格")}。${link("https://pdfbox.apache.org/","Apache PDFBox")} 与 PyMuPDF 独立读取。标记页码不符、覆盖额外字形或缺字均按严格偏差计。`],
 ["能写入 PDF 的工具",`${git("tim4431/gamma",v.gamma,"Gamma 0.5.7")} 使用本机实例替换附件后导出。${git("Hypercub3/pdf-annotation-cloner",v.cloner,"Cloner 1.2.2")} 在自动配页下测内容、页面框和原坐标三种对齐方式，另测固定页码。${git("maforn/pdf-annotations-transfer",v.maforn,"maforn")} 用默认设置，模糊标记另做过滤。`],
 ["定位工具",`${git("bpiwowar/zotero-pdf-update","0eb9eb8f74bfafc9f180a1d0b8b2289d1347ffd1","PDF Update 0.2.1")} 和 ${git("0then0/margincarry",v.margincarry,"MarginCarry 0.10.0")} 运行同版 Zotero 11 阅读器模块及各自定位代码。${git("youngfly93/pdfanno",v.pdfanno,"pdfanno 0.2.2")} 使用 diff 输出，另测项目自带例题。`]
 ];
 return sheet("sources","材料与复核","REPRODUCIBILITY",`
 <h2>这些结果可以说明什么？</h2>
 <p class="lede">这份本地实验回答的是同一条 PDF 批注能否跟到指定的新位置。商业软件未做同文件实测。没有给真人计时。</p>
 <div class="credits">${records.map(([title,desc])=>`<p><strong>${title}</strong>${desc}</p>`).join("")}</div>
 <h3>如何复查一条结果</h3>
 <p>主表有 ${fmt(data.records)} 条模式记录，含同一批注的多种输出。按组、文档、批注编号对齐，可比较严格命中、字形重合、文字是否保留和未写入原因。参考选区和程序按哈希核对，原始出版物按来源另取。</p>
 <p class="caption">程序与测量脚本在新一轮前封存。旧例暴露标题问题后，另行登记了 0.5.8 补充版本，原封存结果同时保留。这是本地记录，不具备独立时间戳。报告仅含公开材料实验数据和自制示意图，链接由读者主动打开。</p>
 <div class="trace"><p>初始 0.5.8 离线版 SHA-256<br>${sha.standalone}</p><p>逐项记录 SHA-256<br>${sha.ledger}</p></div>`,
 "页渡项目自测 · 结果不等于第三方认证")
}
$("book").innerHTML=[editionSummary05(),chooseTool(),opening(),compare(),horizonTrial(),wordChanges05(),bindStudy05(),humanSet05(),humanPaper05(),humanPaper05(true),humanMore05(),humanSight05(),typeGrid05(),furtherPaper05(),letterProgress05(),furtherSight05(),proofAgain05(),seriesFirst(),seriesNew(),seriesGaps(),seriesScope(),carryRead05(),carryFresh05(),labelChange05(),seriesReader05(),carryCases05(),longerTime05(),conference05(),conferenceEdge05(),conferenceLocate05(),conferenceSample05(),conferenceBlind05(),conferenceFollow05(),conferenceTolerance05(),conferenceUnknown05(),languageGuide05(),languageMarks05(),guideUnresolved05(),guideSight05(),spelling05(),pageStudy05(),checkBoth05(),equalTime05(),roleStudy05(),replayRoles05(),fieldTrial(),followUps(),manuals05(),detailManual05(),riskManual05(),longManual05(),patience05(),manualNotes05(),widthManual05(),libraryScope05(),librarySizes05(),libraryMixed05(),libraryNotes05(),librarySpread05(),libraryQA05(),libraryAgain05(),paperHold05(),paperForms05(),paperLock05(),mounted05(),mountedRead05(),glyphs05(),transferClean05(),authors05(),physical05(),policy05(),worker05(),workerMore05(),workerPublic05(),workspace05(),printSeries05(),printWorker05(),printFresh05(),platePair05(),plateClean05(),plateRival05(),plateWorker05(),deskWorker05(),deskOrigin05(),plateSimple05(),guardVersion05(),guardText05(),writerRetry05(),outside05(),archives(),nativeScores(),editionScores(),twoViews(),mixedCopies(),carbon(),reverseInk(),wrappedInk(),inkLimits(),engineering(),compatibility(),safeDrawings(),education(),wideStudy(),clicks(),morePapers(),assistance(),budgetPage(),deskStudy(),queueStudy(),newCases(),bookStudy(),titlePairs(),shelfStudy(),boxStudy(),referenceStudy(),lostSentences(),stressCompare(),scannedPages(),editorStudy(),reprintStudy(),recognitionStudy(),penTrial(),penChallenge(),handScanStudy(),publicBoxes(),manyBoxes(),twinCheck(),scriptsStudy(),controlStudy(),lastVersions(),readerStudy(),riskStudy(),typedStudy(),nativeAgain(),lead(),evidenceAgain(),controls(),spanPages(),shapes(),heavy(),longerRuns(),sampling(),matrix(),confidence(),extraStudy(),auditStudy(),originalStudy(),dualTrial(),provenance()].join("");
wire();
wireBudget();
