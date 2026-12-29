// Additional cohorts. Each table declares a unit and stays separate.
const confNames={...nick05,...bindLabels05,
 pfwordB:"断词实验 B",pfwordB_all:"B 全选",unique:"唯一相同页",cloner:"Cloner 内容",
 align:"Cloner 默认",pdfanno:"pdfanno",pdfanno_plain:"pdfanno 无提示",maforn_plain:"maforn 非模糊"};
const confRows=(g,order,props)=>order.filter(m=>g[m]).map(m=>[shade05(m),confNames[m],...props.map(k=>k==="wrong"?bad(g[m][k]):q05(g[m],k))]);
const confOrder=["pf099","pfwordB","gamma","gamma_plain","unique","cloner","align","maforn","maforn_plain","pf099_all","pfwordB_all","gamma_all"];
const findOrder=["margin","margin_top","margin11","margin11_top","zotero","zotero_top","pdfanno","pdfanno_plain","hypothesis","quote"];
const amount05=(n,d=2)=>(n>0?"+":"")+n.toFixed(d);
function conference05(){
 const d=field05.proceedings;
 if(!d)return absent05("proceedings","论文集修订");
 const f=d.group.printed,a=f.pf099,b=f.gamma_plain;
 const titles=sourceLink("https://aclanthology.org/info/corrections/","ACL 修订规则");
 const sample=sourceLink("https://aclanthology.org/2024.acl-long.693/","有两个版本的实例");
 return sheet("proceedings","作者改版　·　公开论文集","PROCEEDINGS   /   01",`
 <h2>作者正式更正后，哪些原句还在？</h2>
 <p class="lede">取 2024 和 2025 年的 ACL 长文、EMNLP 主会论文，各 8 篇。每篇用作者两次发布的 PDF，加模拟高亮。${num(d.n)} 条中，有 ${num(d.counts.printed)} 条保留原文且两侧各 32 个字符能唯一定位。先看这一组。</p>
 ${line(["读回 PDF","精确","偏差","未写","失败","精确且含正文"],confRows(f,confOrder,["exact","wrong","defer","failed","note"]),"dense compareStack")}
 <p class="caption">前四个数字互斥。偏差包括重复、错页或多选少选字。末列再要求编号笔记完整，未查署名。无提示只保留默认导出中的相应项目。全选会接受不确定的建议。</p>
 <h3>主表只回答原句能否找到</h3>
 <p>页渡自动比 Gamma 无提示${a.exact===b.exact?"写对的条数相同":(a.exact>b.exact?"多":"少")+"写对 "+num(Math.abs(a.exact-b.exact))+" 条"}。忽略文字改变的部分可能高估整篇的效果，下一页单看这些位置。</p>
 <p class="note">${titles}　/　${sample}　/　这些论文的改版来自作者，批注由程序加入。</p>
 `,"v1 → v2，按文章分组，逐字回读，原程序失败保留");
}
function conferenceEdge05(){
 const d=field05.proceedings;
 if(!d)return absent05("proceedings-edge","边界与未知");
 const f=d.group,order=[...confOrder.filter(k=>k!=="maforn_plain"),"zotero","hypothesis","margin"].filter(k=>f.printed[k]);
 const pair=(g,m)=>g[m].exact+" / "+g[m].placed;
 const rows=order.map(k=>[shade05(k),confNames[k],pair(f.moved,k),pair(f.joined,k),pair(f.editorial,k),q05(f.unknown[k],"placed")]);
 return sheet("proceedings-edge","作者改版　·　难例","PROCEEDINGS   /   02",`
 <h2>改过的句子，先别当成原句</h2>
 <p class="lede">前三列分别为精确定位数 / 给出位置数。换页是上一页的子集。其余三组指主表之外的选区。末列只记工具做了几次决定，位置仍待核实。</p>
 ${line(["工具","换页 "+num(f.moved.pf099.n),"断词 "+num(d.counts.joined),"改写 "+num(d.counts.editorial),"未知 "+num(d.counts.unknown)],rows,"dense compareStack")}
 <p class="caption">断词需要额外忽略行尾连字符。改写用两侧各 64 个相同字符夹出对应片段，不保证意思相同。未知位置写入一条，不据此加分或扣分。</p>
 <h3>大改版也保留</h3>
 <p>${sourceLink("https://aclanthology.org/2024.emnlp-main.468/","有篇论文")}从 14 页变到 9 页。该篇模拟了 55 条标记，只有 9 条满足主表的双侧条件，另有 1 条改写和 45 条未知。没有用另一篇容易的样本替换它。</p>
 `,"定位组件只报告位置，没有生成 PDF 的成绩");
}
function conferenceLocate05(){
 const d=field05.proceedings;
 if(!d)return absent05("proceedings-locate","论文集定位");
 const f=d.group.printed;
 const main=Object.entries(d.status).map(([m,n])=>(confNames[m]||m)+" "+num(n)).join("、");
 return sheet("proceedings-locate","作者改版　·　定位器","PROCEEDINGS   /   03",`
 <h2>只问「在哪儿」时，差距有多大？</h2>
 <p class="lede">只用 ${num(d.counts.printed)} 条有严格原文参照的位置。这里把 PDF 里的最终选区与组件返回的坐标并列，后者不计写入能力。宽松一列按同页字形覆盖计 F1，包含精确匹配。</p>
 ${line(["方法","精确","偏差","未给位置","失败","F1 ≥ .90"],confRows(f,["pf099","gamma_plain",...findOrder,"pf099_all","gamma_all"],["exact","wrong","defer","failed","near"]),"dense compareStack")}
 <p class="caption">首选照收候选列表第一项，可能与程序建议不同。Hypothesis 从旧稿生成选区描述，再在新版找范围。只用引文为简化对照。pdfanno 按返回区域核对字形中心。</p>
 <p>共有 ${num(d.sessions)} 次文章与实现的配对运行，导出模式和多个定位器会共享会话。文件级失败为${main||"零"}。共有 ${num(d.rows)} 行记录，同一批批注重复出现。</p>
 `,"没有精确坐标时不视为定位成功");
}
function conferenceSample05(){
 const d=field05.proceedings;
 if(!d)return absent05("proceedings-sample","论文集抽样");
 const order=["short","phrase","line","two","hyphen"],name=["短词","短语","整行","两行","行末连字符"];
 const arms=order.map((key,i)=>{
    const g=d.group["arm-"+key];
    return ["",name[i],d.arms[key],g.pf099.n,...["pf099","gamma_plain","pf099_all","gamma_all"].map(t=>num(g[t].exact))];
 });
 const diff=([key,v])=>["",({silent:"自动 − 无提示",all:"两边都全选",version:"B − 发布版",versionAll:"全选 B − 发布版"})[key],
   v.win+" / "+v.tie+" / "+v.loss,v.plus+" / "+v.minus,amount05(v.average),amount05(v.pp),
   amount05(v.lo)+" 至 "+amount05(v.hi)];
 const src=sourceLink("https://github.com/acl-org/acl-anthology/tree/e338cafdb85b80593a280a03b1a7ad5ba6a8764d/data/xml","出版记录");
 return sheet("proceedings-sample","作者改版　·　抽样与不确定性","PROCEEDINGS   /   04",`
 <h2>把论文作为一次观察</h2>
 <p class="lede">在${src}中选出有两版附件校验码的文章。四个年份与会议组合依次有 ${["2024.acl","2024.emnlp","2025.acl","2025.emnlp"].map(k=>num(d.ordering[k])).join("、")} 篇，各取按序号等分的八段中点。每篇至多选 12 页，每页尝试 5 种标记。</p>
 ${line(["输入","全部","可核原句","页渡自动","无提示","页渡全选","Gamma 全选"],arms,"dense compareStack")}
 <p class="caption">后四列只数原句位置完全相同的条数。另有 ${q05(d.arms,"change")} 条专找改写。这里的设计会增加跨行和短标记，不能拿来推算读者通常怎样划线。</p>
 ${line(["页渡与对照","胜 / 平 / 负","增 / 减","等篇差","逐条差","区间"],Object.entries(d.paired).map(diff),"dense compareStack")}
 <p class="caption">按篇胜平负，按条计增加和减少。差为精确比例的百分点。等篇差让每篇权重相同。区间按文章整组有放回重抽 ${num(d.draws)} 次，取逐条差的 2.5% 与 97.5% 分位。它描述这批文章的敏感性，不能抵消来源偏差。</p>
 <p class="note">首次制样 ${num(d.initial)} 篇成功。另 ${num(d.corrected)} 篇正文含空字符，恰好与评测脚本的分页符冲突。单改内部分页符后纳入对照，未改 PDF，涉及空字符的选区 ${num(d.nul)} 条。</p>
 `,"同一篇上的选择不会被当作互相独立");
}
function spelling05(){
 const d=field05.spelling;
 if(!d)return absent05("spelling","断词试验");
 const names={base:"0.9.9",englishA:"断词 A",englishB:"断词 B"};
 const order=Object.keys(names);
 const controls=order.map(k=>{
   const c=d.controls[k];
   return [k==="base"?"ferry":"",names[k],c.positive.good,bad(c.negative.on),bad(c.compound.on)];
 });
 const rows=order.map((k,i)=>{
    const tool=["pf099","pfwordA","pfwordB"][i],r=d.stats[tool];
    return [i?"":"ferry",names[k],r.exact,bad(r.off),r.gain,r.loss,d.gains[tool],d.losses[tool]];
 });
 const extra=field05.proceedings?.paired?.version;
 const l=sourceLink("https://github.com/hyphenation/tex-hyphen/blob/5684c0f51c0b81133db2efbe60a408b4155a3ff5/hyph-utf8/tex/generic/hyph-utf8/patterns/tex/hyph-en-us.tex","美式英语断词规则");
 const w=sourceLink("https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690","CMU 发音词典");
 return sheet("spelling","实验　·　行末连字符","HYPHENS",`
 <h2>能断开的地方，也可能本来就有横线</h2>
 <p class="lede">A 版用离线${l}验证换行位置。它对负例犯了一个系统性错误。作者本意保留连字符时，正好在这里换行也能满足规则。B 版加入${w}的词形检查。</p>
 ${line(["模拟控制","正常通过 / 40","改义等误过 / 58","复合词误过 / 142"],controls,"compareStack")}
 <p class="caption">程序合成。复合词按两个方向计数，已经用于否定 A、改进 B。词典未覆盖所有专业词汇。仅靠词形也无法证明作者没有改变词义。</p>
 <h3>再看 72 篇已用过的论文</h3>
 ${line(["开发组","写对","偏差","新增","丢失","赢篇","输篇"],rows,"dense compareStack")}
 <p>共 ${num(d.stats.pf099.n)} 条。B 比发布版多写对 ${d.stats.pfwordB.gain} 条，只有 ${num(d.gains.pfwordB)} 篇受益。A 已经在复合词上失守，不进入新论文试验。</p>
 <p class="note">${extra?"冻结 B 后再测论文集，原句组多写对 "+extra.plus+" 条，少写对 "+extra.minus+" 条。变化只代表这个子集。":"新版结果另表列出。"} 断词实验没有替换默认程序。</p>
 `,"开发组用于找错，不能代替新样本");
}
function writerRetry05(){
 const a=archive05,b=field05.morePaper;
 if(!a?.sensitivity||!b?.sensitivity)return absent05("writer-null","简单工具复查");
 const f=a.sensitivity,r=b.sensitivity;
 const rows=[[f,"首组"],[r,"新组"]].flatMap(([obs,name])=>["cover","mixed","inset"].flatMap(phase=>["unique","gamma"].map(k=>{
     const item=obs.groups[phase+"/"+k],t=({cover:"封面",mixed:"混排",inset:"缩版"})[phase];
     return ["",name+" "+t+" · "+(k==="unique"?"唯一页":"Gamma"),item.keep,item.before,item.changed,item.place,item.full,bad(item.double)];
 })));
 return sheet("writer-null","真实笔记　·　写入器复查","READER SENSITIVITY",`
 <h2>整页没变，简单复制就很强</h2>
 <p class="lede">唯一相同页对照用 PyPDF ${esc(f.writer)} 写文件。有 ${num(f.first+r.first)} 份的批注数组显式写为 null，脚本不能追加。修复仅在空值时新建数组，对所有原本失败的文件再做一次，不动选页规则。</p>
 ${line(["对照","可迁","首轮对","补测份","补后对","再加正文作者","重页写入"],rows,"dense compareStack")}
 <p class="caption">补后对表示将首轮失败按补测结果计入时的总数。Gamma 两组均计独立重开后的默认导出。补测份是文件数，其余各列按批注计。首轮表使用第一次的成绩。</p>
 <p>额外核查了评分程序。它在首组第 ${a.recovery.initial} 对之后异常退出。改为每对独立进程，复算的前 ${a.recovery.initial} 对评分摘要逐字节一致，完成 ${a.recovery.n+b.recovery.n} 对。未替换任何软件的导出文件。</p>
 `,"对照脚本由本项目编写，结果不代表 PyPDF 自带迁移");
}
function outside05(){
 const link=sourceLink;
 const blue=link("https://support.bluebeam.com/revu/how-to/transfer-markups-with-batch-slip-sheet.html","Bluebeam Revu");
 const right=link("https://www.rightpdf.com/en/helpcontent/Right-PDF-Pro/10235-Migrate-comments","Right PDF Pro");
 const ac=link("https://help.autodesk.com/view/BUILD/ENU/?guid=Markup_Promotion&p=DOCS","Autodesk Build");
 const power=link("https://docshield.tungstenautomation.com/powerpdf/en_us/4.1.0-7qjur27uhf/help/PowerPDF_help/t_migratecomments.html","Tungsten Power PDF");
 return sheet("other-products","公开文档　·　未做同机测量","PRODUCT CONTEXT",`
 <h2>已有软件能把批注带到新版</h2>
 <p class="lede">一键复制和逐条核对都有成熟先例。这四款产品只查了官方帮助。测试机没有可用的对应安装，不能据此给它们打分，也不能声称页渡优于它们。</p>
 <h3>单份修订稿，迁移后按状态核对</h3>
 <p>${right} 可从另一份文件迁入批注，初始状态为未确认。${power} 的迁移列表可以筛选待确认的项目，按条决定留不留。对常用桌面软件的团队，先试现有流程很合理。</p>
 <h3>成套图纸，换页与复用</h3>
 <p>${blue} 的 Batch Slip Sheet 可跨多页及多份 PDF 批量复制批注。另有${link("https://support.bluebeam.com/revu/how-to/transfer-markups.html","原位粘贴和列表操作")}。要批量替换一套图纸，应优先考察这些流程。</p>
 <h3>协作项目，需要沿用版本关系</h3>
 <p>${ac} 在上传新文件版本时，能让当前版本的二维标记随版本前移。后来加到旧版的标记不会自动跟上。图纸和文件适用的规则也不同。</p>
 <h3>页渡值得试的情形</h3>
 <p>有两份本地 PDF，划过的文字可能换页、合并或改写，还要交付能在其他阅读器打开的副本。先看自动留下几条要审，再核对原有署名、回复或笔迹。只做整页复制时，还应把简单工具放在旁边比较。</p>
 <p class="note">点击产品名打开原厂文档。这里没有测量价格、响应速度、隐私条款或个人复核时间。</p>
 `,"文档说明功能，只有实际运行的工具进入前面的结果表");
}

// Follow-ups leave the original scores and invocation statuses visible.
function conferenceBlind05(){
 const s=field05.proceedings?.supplemental;
 if(!s)return absent05("proceedings-extra","未能确认的选区");
 const h=s.groups.extra,u=s.groups.unresolved;
 const order=["pf099","pfwordB","gamma","gamma_plain","unique","cloner","align","maforn","pf099_all","pfwordB_all","gamma_all","margin","zotero","hypothesis"];
 const r=order.filter(k=>h?.[k]).map(k=>[shade05(k),confNames[k],q05(h[k],"exact"),bad(h[k].wrong),q05(h[k],"defer"),q05(h[k],"failed"),q05(u[k],"placed")]);
 return sheet("proceedings-extra","作者改版　·　补充核对","PROCEEDINGS   /   05",`
 <h2>上下文变短，仍能核对多少？</h2>
 <p class="lede">首轮缺少位置依据的 ${num(field05.proceedings.counts.unknown)} 条里，又找到 ${num(s.sizes.extra)} 条原文相同、上下文独特且能从页面确认的选区。其中 ${num(s.moved)} 条换了页。余下 ${num(s.sizes.unresolved)} 条仍然存疑。</p>
 ${line(["方法","对上","偏差","留空","失败","存疑中有位置"],r,"dense compareStack")}
 <p class="caption">前四列只看补充确认的 ${num(s.sizes.extra)} 条。末列单算仍存疑的位置，不奖不罚。定位器仅返回坐标。</p>
 <p>两边各多看至多 120 个字符，选区所在连续原文至少 22 个字符，且两版各出现一次。第二个有竞争力的位置需少匹配至少 24 个字符。先复核两版截图，再合并工具输出。保留初次分类。</p>
 `,"模型辅助补核　·　没有独立人工标注　·　不计入主表");
}
function conferenceFollow05(){
 const d=field05.proceedings;
 if(!d?.split)return absent05("proceedings-retry","定位器分开复测");
 const split=d.split,s=d.supplemental;
 const order=["zotero","zotero_top","margin11","margin11_top"];
 const retry=order.map(k=>[shade05(k),confNames[k],pair05(split.new[k],"exact","wrong"),q05(split.new[k],"defer"),q05(split.new[k],"failed"),pair05(split.overall[k],"exact","wrong")]);
 const edit=s.groups["editorial-lexical"];
 const r=["pf099","pfwordB","gamma","gamma_plain","pf099_all","gamma_all","margin","hypothesis"].filter(k=>edit?.[k]).map(k=>[shade05(k),confNames[k],q05(edit[k],"exact"),bad(edit[k].wrong),q05(edit[k],"defer"),q05(edit[k],"failed")]);
 return sheet("proceedings-retry","作者改版　·　复测与改写","PROCEEDINGS   /   06",`
 <h2>两个定位器共用进程时</h2>
 <p class="lede">有一篇让共享进程中断。把两个组件分开跑，保留原版程序、输入和评分方法。最后一列只用独立调用替换这一篇。</p>
 ${line(["组件","本篇 对 / 偏","留空","失败","全部 对 / 偏"],retry,"dense compareStack")}
 <p class="caption">首次复测脚本漏了导入，尚未启动定位器。修正后 PDF Update 仍未返回结果。MarginCarry 的这批位置单列在此，初次总表保留两边的失败。</p>
 <h3>原文的说法变了</h3>
 <p>${num(d.counts.editorial)} 处改写里，措辞、数值或公式的变动 ${q05(s.screen.editorial,"lexical")} 处，大小写、引文等表面改动 ${q05(s.screen.editorial,"surface")} 处，${q05(s.screen.editorial,"inconclusive")} 处无法判定。下表只看措辞、数值或公式的变动。</p>
 ${line(["方法","改写范围相同","偏差","留空","失败"],r,"dense compareStack")}
 <p class="caption">范围相同只表示选中了新版的替换文字。作者可能已修改论点，仍要重读原批注。</p>
 `,"独立进程复测与模型辅助分类　·　不合并计算");
}
function patience05(){
 const m=field05.manuals,e=m?.longWait;
 if(!e)return absent05("manual-wait","大手册延长等候");
 const names=["letter","revised","sections"],labels=["纸张变化","版本变化","初版删重页"];
 const rows=names.flatMap((g,i)=>["gamma","gamma_plain","gamma_all"].map(k=>{
    const p=m.groups[g+"-long"][k],q=e.groups[g+"-long"][k];
    return [shade05(k),labels[i],brief05[k],q05(p,"failed"),q05(q,"exact"),bad(q.miss||0),q05(q,"defer"),q05(q,"failed")];
 }));
 return sheet("manual-wait","出版手册　·　等待时间","PYTHON   /   POLLING",`
 <h2>多等一会儿，Gamma 能完成吗？</h2>
 <p class="lede">原来测试程序最多等 180 秒。有三次在等候结果时超时，不能据此认定 Gamma 无法处理这些大文件。把所有这类输入重新跑一次，最长等 25 分钟，每两秒查询一次。</p>
 ${line(["情形","Gamma","原失败","对上","偏差","留空","仍失败"],rows,"dense compareStack")}
 <p class="caption">原失败列保留初测。右边四列只算延长等待后的结果，只统计可核对的目标位置。其他设置不变。三种导出策略共用同一次匹配。</p>
 <p>删重页这一项重复最早的造页方式，两个位置曾指向同一页对象。它只用于检验等候时间的影响。完整对比见<a href="#manual-long">独立页对象的那次测试</a>。</p>
 <p>文件在本机的独立服务中运行，受同时运行的任务影响。单次超时和单次成功都不能代表响应时间分布。</p>
 `,"补跑只替换等候超时项　·　不与另一次内存复测拼接");
}

function conferenceTolerance05(){
 const d=field05.proceedings,v=d?.width;
 if(!v)return absent05("proceedings-width","检查相差的文字");
 const f=v.glyphs.printed,b=f.gamma;
 const order=["pf099","pfwordB","gamma","gamma_plain","pf099_all","pfwordB_all","gamma_all","unique","align","cloner","maforn","hypothesis","zotero","margin","margin11","pdfanno"];
 const rows=order.filter(m=>f[m]).map(m=>{
   const a=f[m],e=a.exact||0;
   return [shade05(m),confNames[m],fmt(e),fmt(e+(a.spaces||0)),q05(a,"overlap"),q05(a,"one"),q05(a,"placed")];
 });
 return sheet("proceedings-width","作者改版　·　选区边界","PROCEEDINGS   /   07",`
 <h2>只差一个字，算搬对了吗？</h2>
 <p class="lede">同一批 ${num(d.counts.printed)} 条原句，宽严两种标准会得出不同的排序。Gamma 默认导出和标准答案差一个可见字符的有 ${q05(b,"one")} 条。其中少选 ${q05(b,"less")} 条，多选 ${q05(b,"more")} 条。没有把它们当作找错了段落。</p>
 ${line(["方法","精确","容许空白","重合 ≥90%","仅差一字","给出位置"],rows,"dense compareStack")}
 <p class="caption">前 3 列分别计算，不能相加。精确要求页码、字形编号完全一致。容许空白另接纳仅差空白或零宽字形、且有共同可见字的结果。重合按同页字形交集的两倍除以两组字数之和。单字差异列与前几列可重叠。</p>
 <p>浏览时能找到原句，已经有价值。若高亮用于精确摘录，仍要检查边界。末列只说明有落点，可能是错页。组件只返回位置，不能据此推断它能写回批注。</p>
 `,"同一批导出文件再读一次　·　没有重新匹配或更换程序");
}
function conferenceUnknown05(){
 const d=field05.proceedings,a=d?.width;
 if(!a)return absent05("proceedings-unknown","无法判分的选区");
 const s=d.supplemental,r=a.inspection;
 const names=["pf099","pfwordB","gamma_plain"];
 const rows=names.filter(m=>r[m]||s.groups.unresolved[m]).map(m=>{
    const g=r[m]||{};
    return [shade05(m),confNames[m],q05(s.groups.unresolved[m],"placed"),q05(g,"same"),q05(g,"range"),q05(g,"different"),q05(g,"edited"),q05(g,"unclear")];
 });
 const extra=confRows(a.glyphs.extra,["pf099","pfwordB","gamma","gamma_plain","pf099_all","pfwordB_all","gamma_all","hypothesis","margin","zotero"],["exact","overlap","one","placed"]);
 return sheet("proceedings-unknown","作者改版　·　难判的落点","PROCEEDINGS   /   08",`
 <h2>短词相同，段落可能完全不同</h2>
 <p class="lede">还有 ${num(s.sizes.unresolved)} 条没有可靠目标。把下列自动模式给出的 ${num(a.u)} 个不同落点与旧选区逐一并排查看，打乱顺序、遮去工具名。碰到同一个数值在不同表格行、同一个词落在另一条定理等情况。</p>
 ${line(["自动模式","有位置","相同","边界变","不同处","改写","存疑"],rows,"dense compareStack")}
 <p class="caption">同一个落点可能被多个工具采用。这里是看到候选后的模型辅助判断，无法证明有唯一正确去处，不加到准确率里。</p>
 <h3>另看能补充确认的 ${num(s.sizes.extra)} 条原句</h3>
 ${line(["方法","精确","重合 ≥90%","仅差一字","给出位置"],extra,"dense compareStack")}
 <p class="caption">下表与上表分母不同。只有下表能独立于定位器重建出目标选区。重合沿用前页的同页字形标准。</p>
 `,"未决选区继续保留　·　没有用建议位置反推参考答案");
}

function mounted05(){
 const a=field05.morePaper?.form,b=field05.library?.form;
 if(!a||!b)return absent05("form-inset","整页实验复验");
 const keys=["inset","cover","mixed"],names=["缩版","加封面","删重页"];
 const summary=(g,n,kind)=>keys.map((k,i)=>{
   const x=g.summary[k+"/"+kind];
   return ["",n+" · "+names[i],q05(x,"keep"),q05(x,"old_full"),q05(x,"new_full"),q05(x,"gain"),bad(x.loss),x.better+" / "+x.worse];
 });
 const lead=a.summary["inset/raw"];
 const head=["文件","可核","原版","整页版","新保住","新丢失","增 / 减篇"];
 return sheet("form-inset","真实批注　·　整页实验","ON PAPER   /   01",`
 <h2>纸上的字和笔迹一起缩小</h2>
 <p class="lede">先看全新的 ${num(a.documents)} 篇。正文缩小到 87.5% 后，位置、正文、署名和关系都对的自动迁移有 ${q05(lead,"new_full")} 条。与原版相比，净变化 ${amount05(lead.new_full-lead.old_full,0)} 条。</p>
 ${line(head,[...summary(a,"新","raw"),...summary(b,"旧","raw")],"dense compareStack")}
 <p class="caption">原版固定为 0.9.9。每条批注只配一次。同内容的对象可能对调，新增和丢失按原批注序号看，最后一列按整篇的净变化数篇。删重页只计仍有唯一去处的对象。</p>
 <h3>要是把首选都接受</h3>
 ${line(head,[...summary(a,"新","suggested"),...summary(b,"旧","suggested")],"dense compareStack")}
 <p>主要看第一行自动结果。按文章成对抽样 6,000 次，差值的 95% 区间为 ${amount05(a.lo)} 到 ${amount05(a.hi)} 个百分点。每篇等权的平均变化为 ${amount05(a.average)} 个百分点。</p>
 <p class="caption">旧的 ${num(b.documents)} 篇参与开发。新文件的来源和变化方式相同，已知文件清单、运行成败等，实验代码在查看其迁移成绩前固定。区间没有校正同一作者的相关性。</p>
 `,"新旧两组独立列示　·　同一批注会在多个场景复用");
}
function mountedRead05(){
 const a=field05.morePaper?.form,b=field05.library?.form;
 if(!a||!b)return absent05("form-read","整页实验回读");
 const rows=(g,n,kind="inset")=>{
    const x=g.summary[kind+"/raw"];
    return ["old","new"].map((m,i)=>[i?"focus":"",n+(i?" · 整页":" · 原版"),...["place","full","drawn","unmatched","double","failed"].map(t=>q05(x,m+"_"+t))]);
 };
 const names={Ink:"笔迹",FreeText:"文本框",Highlight:"高亮",Text:"便签",Square:"矩形",Underline:"下划线",StrikeOut:"删除线",Line:"直线",Circle:"椭圆"};
 const entries=a.types["inset/raw"];
 const marks=Object.entries(entries).filter(([,x])=>x.keep).sort((a,b)=>b[1].keep-a[1].keep).map(([k,x])=>["",names[k]||k,q05(x,"keep"),...["old_place","new_place","old_full","new_full"].map(n=>q05(x,n))]);
 const all=[...Object.values(a.summary),...Object.values(b.summary)];
 const sum=k=>all.reduce((s,g)=>s+(g[k]||0),0);
 return sheet("form-read","真实批注　·　核对写回","ON PAPER   /   02",`
 <h2>哪些笔记仍然没搬过去？</h2>
 <p class="lede">新一组缩版后自动写回，按原来的标记类型拆开。每项先看位置与关系，再加正文和作者。匹配不代表仍可逐笔编辑。</p>
 ${line(["类型","可核","原位置","新位置","原含作者","新含作者"],marks,"dense compareStack")}
 <h3>缺少对应位置的输出也要查</h3>
 ${line(["自动","位置","含作者","外观","无配对","重页上","失败篇"],[...rows(a,"新缩版"),...rows(b,"旧缩版"),...rows(a,"新乱序","mixed"),...rows(b,"旧乱序","mixed")],"dense compareStack")}
 <p class="caption">外观还要求源标记可见且外观检查通过。无配对为读回对象减去对上位置的对象，包括重页上的写入。外观和无配对都不参与净增计算。</p>
 <p>合计两组、三种改版和两种导出选择。整页版有 ${num(sum("new_repaired"))} 次打开时触发阅读器修复，${num(sum("new_background"))} 次页面背景检查有变化。原版相应为 ${num(sum("old_repaired"))} 次与 ${num(sum("old_background"))} 次。</p>
 `,"额外要求原页唯一、版面比例相符，渲染核对不过则留待确认");
}

function languageGuide05(){
 const a=field05.guides;
 if(!a)return absent05("language-guide","公开中文手册");
 const f=a.group.original;
 const titles=sourceLink("https://docs.kicad.org/10.0/zh/","KiCad");
 const linux=sourceLink("https://www.debian.org/releases/bookworm/installmanual","Debian 安装指南");
 return sheet("language-guide","跨版阅读　·　中文手册","MANUALS   /   01",`
 <h2>换到下一版，原来的操作步骤还在吗？</h2>
 <p class="lede">${titles} 的入门、主程序、命令行与 GerbView 手册取第 7 到第 10 版的相邻版本。${linux} 取第 11 到第 13 版。14 对中有 1 对旧文件返回 404，余下 13 对都测。</p>
 <p>对同一批 ${num(a.length)} 条模拟高亮，先取两边各 32 个字符能唯一核验的 ${num(a.kinds.printed)} 条，再加各 16 个字符能核验的 ${num(a.kinds.shorter)} 条。本页只统计这 ${num(f.pf099.n)} 条，单独看位置与原批注正文。</p>
 ${line(["写入文件","精确","也保留备注","偏差","暂留","失败"],confRows(f,confOrder,["exact","note","wrong","defer","failed"]),"dense compareStack")}
 <p class="caption">“无提示”去掉 Gamma 标出风险的项目。两方全选只表示把能写的首选都勾上，手工复核有可能拒绝或重选。备注是添加的识别符，不能代表复杂讨论串。</p>
 <h3>只评坐标和范围</h3>
 ${line(["位置算法","精确","偏差","暂留","无几何","失败"],confRows(f,["hypothesis","quote","zotero","margin","margin11","pdfanno"],["exact","wrong","defer","invisible","failed"]),"dense compareStack")}
 <p class="caption">工具在同一对 PDF 上定位。核验要求同页、同一组字形。该标准比看起来接近更严格。只测定位的工具不和完整导出混排。</p>`,
 "18 份可用 PDF　·　相邻版本可能共用中间一版　·　不同手册的条目数不等");
}
function languageMarks05(){
 const a=field05.guides;
 if(!a)return absent05("language-marks","汉字与数字");
 const f=a.group;
 const col=["pf099","gamma_plain","gamma","pf099_all","gamma_all","hypothesis"];
 const val=r=>r?num(r.exact)+" / "+num(r.wrong):"—";
 const head=["旧版选区","条数","自动","无提示","默认","页渡全选","Γ 全选","Hyp."];
 const entries=(items)=>items.filter(([k])=>f[k]).map(([k,t])=>[k==="hasHan"?"focus":"",t,q05(f[k].pf099,"n"),...col.map(n=>val(f[k][n]))]);
 return sheet("language-marks","跨版阅读　·　按实际文字拆开","MANUALS   /   02",`
 <h2>单字、数值和整行，区别有多大？</h2>
 <p class="lede">文档标为中文，选到的也可能是快捷键或英文。${num(a.sources)} 条原选区含汉字，另 ${num(a.length-a.sources)} 条没有。下表限可核验原句。每格为精确数 / 偏差数，其余可能没写或运行失败。</p>
 ${line(head,entries([["hasHan","含汉字"],["noHan","无汉字"],["arm-han","单个汉字"],["arm-number","数字"],["arm-short","短词"],["arm-phrase","短句"],["arm-line","整行"],["moved","换页"],["stationary","同页"]]),"dense compareStack")}
 <p class="caption">页渡自动与全选分开，Γ 表示 Gamma。无提示与默认也都是 Gamma 的输出。Hyp. 只给出位置。含汉字按原选区中是否有中日韩统一表意文字判定。单个汉字是专门抽的一组，和含汉字有重叠。</p>
 <h3>哪本手册影响最大？</h3>
 ${line(head,entries([["family-0","Debian"],["family-1","入门"],["family-2","主程序"],["family-3","命令行"],["family-4","GerbView"]]),"dense compareStack")}
 <p class="caption">每页的五类高亮分别取至多一处，互不覆盖。有些英文段落还没翻译。同一手册的多版相互关联，不能当作独立用户或整个中文阅读场景。</p>`,
 "选区按类型拆开　·　单字也要核对字符位置，不能只碰巧划中同一个字");
}
function guideUnresolved05(){
 const a=field05.guides;
 if(!a)return absent05("language-rest","手册未知目标");
 const f=a.group,methods=["pf099","gamma_plain","gamma","hypothesis","margin","zotero","pf099_all","gamma_all"];
 const value=(name,k)=>num(f[k][name].exact)+" / "+num(f[k][name].wrong);
 const rows=methods.map(t=>[shade05(t),confNames[t],value(t,"editorial"),value(t,"context"),value(t,"layout"),value(t,"seen-same"),q05(f.unresolved[t],"placed")]);
 const controls=[["printed","原句 32"],["shorter","原句 16"],["editorial","改写"],["context","上下文"],["layout","版面"]].map(([key,lab])=>{
   const u=a.controls[key];return ["",lab,num(a.criteria[key]),num(u.same||0),num(u.changed||0),num(u.unclear||0)];
 });
 return sheet("language-rest","跨版阅读　·　难判断的选区","MANUALS   /   03",`
 <h2>读整句，可能看漏两个颠倒的字母</h2>
 <p class="lede">另有 27 条局部改写，1,153 条起初没有可靠答案。先给后者补找去处，再看各家输出。上下文能另找 395 条，版面能另找 27 条。余下 731 条只能数写入，不能判对错。</p>
 ${line(["核对方法","候选数","抽看相同","有改动","看不准"],controls,"dense compareStack")}
 <p>先锁定 137 条抽读结果。其中 1 条手册把 <b>sumbit</b> 改成 <b>submit</b>，模型看图时漏掉了。抽读仍保留这个误判。原始替换标签和迁移得分都不改。</p>
 <h3>与不同参考位置一致的有多少？</h3>
 ${line(["输出","改写 27","上下文 395","版面 27","抽同 59","余下写入"],rows,"dense compareStack")}
 <p class="caption">前四列为精确 / 偏差。抽同包括上下文与版面抽到且认作相同的选区，和前两类重叠。改写只核对替换落点，无法确认旧意见仍适用。位置算法最后一列为提出位置数。</p>
 <p class="caption">上下文要求两端唯一、可反查的长片段。版面要求新旧页互为最相似，行与选区相同，位置接近。这些额外规则具有偏好，不能把它们当成新的标准答案。</p>`,
 "补核与正式统计分开　·　抽读只做了一次，未经独立双人标注");
}

function glyphs05(){
 const s=field05.morePaper,t=field05.library;
 if(!s?.glyphsFirst||!s?.glyphsLater||!t?.glyphsFirst||!t?.glyphsLater)return absent05("letters-scale","缩版的字符范围");
 const keys=["pf099","pf0paper","pf0form","gamma","unique","align","cloner","maforn","pf099_all","pf0form_all","gamma_all"];
 const names={...confNames,pf0paper:"图文版",pf0form:"整页版",pf0form_all:"整页全选"};
 const rows=v=>{
    const g={...v.glyphsFirst.methods,...v.glyphsLater.methods};
    return keys.filter(k=>g[k]).map(k=>[k==="pf0form"?"focus":"",names[k],...["initial","paper","projected"].map(j=>q05(g[k],j)),num(g[k].seen||0),num(g[k].empty||0),num(g[k].failed||0)]);
 };
 const a=s.glyphsFirst.data,b=t.glyphsFirst.data;
 const head=["导出方式","原口径","原字形","投影","写出数","空篇","失败篇"];
 const com=(v,k)=>{const a=v.glyphsFirst.methods.pf099,b=v.glyphsLater.methods.pf0form;
     return k+"原版 +"+num(a.paperPlus)+" / −"+num(a.paperMinus)+"，整页版 +"+num(b.paperPlus)+" / −"+num(b.paperMinus)};
 return sheet("letters-scale","页内缩放　·　换个角度核对","ON PAPER   /   03",`
 <h2>把标记按比例缩放，还划在相同的字上吗？</h2>
 <p class="lede">保留几何位置、类型、内容和作者的检查，只换一种核对文字范围的办法。原字形按旧页上被圈中的字逐个对照，投影用缩放后旧框内的字。空篇是正常结束但没生成文件。</p>
 ${line(head,rows(s),"dense compareStack")}
 <p class="caption">新组 27 篇。原版 4 个自动写出却没有配上的高亮，逐字检查有 ${num(a.identical)} 个字形完全一致，共漏 ${num(a.miss)} 字、多 ${num(a.extra)} 字。漏掉的包括一个数学符号。这些诊断促成了补查。</p>
 <h3>旧组 25 篇同样复查</h3>
 ${line(head,rows(t).filter((r,i)=>i<6),"dense compareStack")}
 <p class="caption">${com(s,"新组")}。${com(t,"旧组")}。正负数是改用原字形核对后多配上和少配上的条数。旧页连同批注抽字后，顺序、字数或起点有变化的 ${num(a.skipped+b.skipped)} 页只查几何。旧组 ${num(b.unreadable||0)} 个诊断无法取得完整的三种读数。</p>`,
 "同一份导出，以同样方式重读　·　不把补查中最有利的一列当作主成绩");
}
function physical05(){
 const d=field05.physical;
 if(!d)return absent05("physical-inspect","整页压力测试");
 const a=d.base,b=d.form;
 const mk=(m,k,g)=>num(m.groups[k].wrote)+" / "+num(m.groups[k].n);
 const item=(k,m)=>["",k,mk(m,"regular"),mk(m,"reject"),mk(m,"inspect"),num(m.metadata.exports),num(m.metadata.repair)];
 const row=(k,t)=>["",t,...[a,b].map(m=>m.delta[k]?m.delta[k].edges.toFixed(5):"未写"),b.delta[k]?.center===null?"—":String(b.delta[k].center)];
 const check=(k,v)=>["",k,...["fields","page","flags","off","bare","pdfium"].map(j=>q05(v.metadata,j))];
 return sheet("physical-inspect","合成页　·　回读和属性","ON PAPER   /   04",`
 <h2>保护标记有没有跟过去？</h2>
 <p class="lede">每版都试 96 对合成 PDF。旋转、已有批注、内容重复、插图改动和不同缩放分别测试。以下是开发检查，计数单位是文件。</p>
 ${line(["自动导出","应当搬","应拒绝","另观察","共导出","需修复"],[item("页渡 0.9.9",a),item("整页实验",b)],"dense compareStack")}
 <p class="caption">前三列是实际写出 / 测试对数。应拒绝一列越少越好。另观察包含处理方式可以不同的文件。</p>
 <h3>相对预定位置的边缘偏差</h3>
 ${line(["项目","0.9.9","整页实验","新便签中心偏差"],[row("highlight-inset","高亮缩小"),row("highlight-offset","高亮偏移"),row("pin-inset","便签缩小"),row("pin-offset","便签偏移")],"dense compareStack")}
 <p class="caption">单位是 PDF 点。便签保留图标大小，中心位置和四边分开看。</p>
 <h3>旧文件的属性出现两处丢失</h3>
 ${line(["版本","信息相同","页码对","标志变化","隐藏时","移除后","PDFium"],[check("0.9.9",a),check("整页实验",b)],"dense compareStack")}
 <p>两版都把一条带锁高亮的标志从 644 写成 4，另一条回复从 28 写成 4。请保留原件，不要用这两个版本保存带限制的标记。</p>
 ${field05.policy?`<p><b>校对版的复测</b>　重做 96 对后，两处丢失都已修正。另测 50 组标记和回复，其中 ${num(field05.policy.visibility.protected)} 组按原保护属性写入 PDF，${num(field05.policy.visibility.xfdf)} 组还能写入 XFDF，${num(field05.policy.visibility.withheld)} 组含隐藏或未知属性，整组暂留。</p>`:""}
 <p class="caption">后 3 列数背景有差异的文件。关闭批注显示时，最大色阶差 ${num(Math.max(a.metadata.channel,b.metadata.channel))}。移除副本的批注再看，MuPDF 与 PDFium 分别复核。</p>`,
 "独立生成例　·　导出后回读　·　位置正确不能证明阅读权限标记完整");
}
