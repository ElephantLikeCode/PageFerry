// Comparisons keep same-note and new-target denominators separate.
// No original annotation text, author or PDF is included in this file.
const archive05=field05.library;
const rows05=["pf099","pf098","gamma","unique","cloner","align","maforn","pf099_all","pf098_all","gamma_all"];
const nick05={
 pf099:"页渡 0.9.9",pf098:"页渡 0.9.8",pf099_all:"0.9.9 全选",pf098_all:"0.9.8 全选",
 gamma:"Gamma 默认",gamma_all:"Gamma 全选",unique:"唯一相同页",cloner:"Cloner 内容",align:"Cloner 默认",maforn:"maforn"
};
const tag05=k=>[shade05(k),nick05[k]];
function wordChanges05(){
 const c=field05.cohorts?.horizon;
 if(!c)return absent05("word-change","文字是否改动");
 const rows=["pf098","gamma","gamma_plain","zotero","margin11","margin","hypothesis","quote","pf098_all","gamma_all"].map(k=>[
    shade05(k),k==="pf098"?"页渡自动":k==="pf098_all"?"页渡全选":brief05[k],
    ...[c.literal,c.hyphen,c.altered].map(t=>pair05(t[k])),
    num([c.literal,c.hyphen,c.altered].reduce((v,t)=>v+(t[k].failed||0),0))]);
 const l=c.literal.pf098,h=c.hyphen.pf098,r=c.altered.pf098;
 return sheet("word-change","论文　·　同一句话还在吗","TEXT   /   AFTER SCORING",`
 <h2>写对了位置，原话却变了</h2>
 <p class="lede">把<a href="#round60">这批论文</a>按实际选中文字分成三组。原文相同的 ${num(l.n)} 条中，页渡 0.9.8 自动带走 ${q05(l,"exact")} 条，Gamma 无提示项对上 ${q05(c.literal.gamma_plain,"exact")} 条。每格为<strong>位置精确 / 位置偏差</strong>。</p>
 ${line(["工作方式","相同 "+num(l.n),"行末短横 "+num(h.n),"其他差异 "+num(r.n),"总失败"],rows,"dense compareStack")}
 <p class="caption">空白、全半角、部分标点和连字统一后比较，区分大小写。“行末短横”指仅再移除行尾横线就能相同。负号和本应保留的连字符也可能被算入，不能直接批量去掉。剩余含未写、无坐标和失败。</p>
 <h3>位置能核实，原评论是否合适得另看</h3>
 <p>其他差异的 ${num(r.n)} 条中，页渡全部接受首选时对上 ${q05(c.altered.pf098_all,"exact")} 条，偏差 ${q05(c.altered.pf098_all,"miss")} 条。即使新句能精确框选，旧评语针对的数字、条件或结论也可能已经改变。</p>
 <p class="note">这是看完结果后的分层，使用独立参考位置，未用任何工具的输出决定归组。这里是模拟高亮，定位工具只计选区。各产品的“全选”含义见<a href="#round60">该组说明</a>。</p>`,
 "原记录保留　·　源句与目标句独立提取　·　未验证评论语义")
}
function libraryScope05(){
 const x=archive05;
 if(!x)return absent05("lib-cover","第二批阅读库");
 const repos=Object.values(x.archives),s=x.selection;
 const total=k=>repos.reduce((sum,d)=>sum+(d[k]||0),0);
 const rows=repos.map(v=>["",sourceLink("https://github.com/"+v.source+"/tree/"+v.commit,v.source.split("/")[0]),...[v.n,v.picked,v.download,v.books,v.notes].map(t=>num(t||0))]);
 return sheet("lib-cover","新的阅读样本　·　取样","READERS   /   01",`
 <h2>再看十个公开阅读库</h2>
 <p class="lede">按目录次序等距抽取，每库最多 8 份。先选文件再看里面的批注。每份合格原件都保留，小到只有一个对象也计入。下表可打开所用代码库的固定版本。</p>
 ${line(["公开库所有者","库内 PDF","抽取","读入","有可测批注","对象"],rows,"dense compareStack")}
 <p class="caption">共 ${num(total("n"))} 份，选中 ${total("picked")} 份。${s.size} 份超出大小限制，${total("download")} 份下载到本地，${s.active} 份含活动内容，${s.no_native} 份未检出独立标记。空库和不合格文件不补抽。</p>
 <h3>${num(total("notes"))} 个真实批注，三种人为改动</h3>
 <p>对 ${total("books")} 份可测文件分别<a href="#lib-sizes">加封面或缩正文</a>，再试<a href="#lib-duplicates">缺页与重复页</a>。每组单算，不把同一条算作三个样本。这些文件主要来自机器学习阅读库，不能代表普通读者。</p>
 <p class="note">三份目标文件首制时未通过图像校验。保留原记录，重新保留目录结构并分开重复页面，在三种比例下核对后才锁定给各工具。数据包有清单、计数和校验值，不附论文或读者原话。</p>`,
 "25 份原件来自 4 个库　·　真实笔记配模拟变化　·　与旧版修订论文分开解读")
}
function librarySizes05(){
 const x=archive05;
 if(!x)return absent05("lib-sizes","加封面与缩版");
 const a=x.variants.cover,b=x.variants.inset;
 const rows=rows05.map(k=>[...tag05(k),...[a,b].flatMap(t=>["place","text","full"].map(p=>q05(t.methods[k],p)))]);
 return sheet("lib-sizes","新的阅读样本　·　位置与内容","READERS   /   02",`
 <h2>位置对了，作者还在吗？</h2>
 <p class="lede">左边只加一页封面，右边在原来的纸上把正文居中缩至 87.5%。每种最多 ${num(a.truth.keep)} 条。重新打开导出的 PDF，一对一核对。表中每组三列逐步加条件。</p>
 ${line(["工具","封面位置","+ 正文","+ 作者","缩版位置","+ 正文","+ 作者"],rows,"dense compareStack")}
 <p class="caption">位置要求种类、回复关系和页码正确。几何差在 0.08 磅以内，或高亮等精确覆盖同一非空字形范围。正文、作者均比较原字段，包括空值。外观另查。缩版有两页的字形顺序或坐标未能核实，只按几何评分。</p>
 <h3>为什么要拆成三列</h3>
 <p>只找回高亮，先看位置。要交给合作者，另看评论正文和署名。两列之间的减少代表相应要求没有全部满足，不能直接解释为写错地方或主动删掉作者。</p>
 <p class="note">页渡前两行启用自动迁移。Gamma 的默认导出包括可能待确认的项。全选用脚本接受所有可写首选，含可整页处理的项。读者批注常有同文和空值，无法仅按正文对应提示，未虚构“无提示”子集。</p>`,
 "Cloner 均自动找页，内容模式另加 content_aware　·　各工具相同输入　·　缺失和失败未从分母剔除")
}
function libraryMixed05(){
 const x=archive05;
 if(!x)return absent05("lib-duplicates","重复与缺页");
 const a=x.variants.mixed,d=a.truth;
 const rows=rows05.map(k=>{
  const m=a.methods[k];
  return [...tag05(k),q05(m,"read"),q05(m,"place"),q05(m,"full"),bad(m.double),bad(m.insert),q05(m,"failed")];
 });
 return sheet("lib-duplicates","新的阅读样本　·　页数变化","READERS   /   03",`
 <h2>原来那一页，变成了两份</h2>
 <p class="lede">一次改变页序，同时把带批注的页轮流保留、删除或复制。只有 ${num(d.keep)} 条有唯一去处，另有 ${num(d.drop)} 条原页消失、${num(d.double)} 条原页一分为二。这时多复制一份未必合理。</p>
 ${line(["工具","写出","位置对","含正文作者","重页写入","空页等","失败份"],rows,"dense compareStack")}
 <p class="caption">仅在唯一目的地计成功。重页是落在任一副本上的可读对象数，两份都写会计两次。空页等为插入页或多出页面的写入数。两列都按输出计，不能直接除以源批注数当作误写率。</p>
 <h3>不凭缺失的身份线索推断</h3>
 <p>如果删掉旧页，工具也可能把那条批注写到另一张正文页。缺少稳定标识时无法可靠回指原件，所以只报告可证实的对应和风险位置。写出总数减去位置正确数不等于误写数。</p>
 <p class="note">各工具不知道参考页序。唯一相同页只用页幅、去除标记的内容和 144 dpi 图像找双向唯一的页面，并要求足够的文字。它是一个独立对照。</p>`,
 "缺页的旧笔记不计应迁移　·　重页应由人决定　·　工具失败另列")
}
function libraryNotes05(){
 const x=archive05;
 if(!x)return absent05("lib-kinds","按笔记种类分开");
 const v=x.variants,types=["Highlight","Ink","Text","Square","FreeText","Underline"];
 const part=(key,t,k)=>pair05(v[key].types[t],k+"_place",k+"_full");
 const left=(name)=>rows05.filter(k=>!k.startsWith("pf098")).map(k=>[...tag05(k),...types.map(t=>part(name,t,k))]);
 const names=["高亮","手写","便笺","方框","文本框","下划线"];
 const head=["工具",...types.map((t,i)=>names[i]+" "+x.types[t])];
 return sheet("lib-kinds","新的阅读样本　·　笔记种类","READERS   /   04",`
 <h2>不只检查高亮</h2>
 <p class="lede">表头是原件里各类对象的数量。每格列出<strong>位置对 / 再要求正文和作者对</strong>。正文空白时也要核对字段。有些表面上相同的记号其实是不同种类。</p>
 <h3>增加封面，正文尺寸不变</h3>
 ${line(head,left("cover"),"dense compareStack")}
 <h3>页数不变，正文整体缩小</h3>
 ${line(head,left("inset"),"dense compareStack")}
 <p class="caption">每类样本数差异很大，尤其下划线只来自少量文件。方框指独立的 Square 批注，印到原稿上的矩形不计。上下两表重复使用同一批原件。</p>`,
 "公开数据包另含页渡 0.9.8 的相同分项　·　定位只计同类对象")
}
function sameWeight05(panel,k,what=0){
 const docs=Object.values(panel.documents).filter(d=>d.keep>0);
 const macro=docs.reduce((a,d)=>a+d[k][what]/d.keep,0)/docs.length;
 return [(macro*100).toFixed(1)+"%",docs.filter(d=>d[k][what]===d.keep).length+"/"+docs.length];
}
function librarySpread05(){
 const x=archive05;
 if(!x)return absent05("lib-spread","同一文档权重");
 const v=x.variants;
 const rows=rows05.map(k=>[...tag05(k),...[v.cover,v.mixed,v.inset].flatMap(t=>sameWeight05(t,k))]);
 const byRepo=Object.entries(x.archives).filter(([,a])=>a.books).map(([id,a])=>{
    const q=v.cover.owner[id];
    return ["",a.source.split("/")[0],a.books,num(q.keep),...["pf099","gamma","cloner","unique"].map(k=>q05(q,k+"_place"))];
 });
 return sheet("lib-spread","新的阅读样本　·　文档差异","READERS   /   05",`
 <h2>批注少的文章，也占一票</h2>
 <p class="lede">先按每份文件算位置、正文和作者全部符合的比例，再给每份文件相同权重求平均。右边列出全部可迁对象都符合的文件数。无唯一去处的整份文件不参加该列。</p>
 ${line(["工具","封面","全对","混排","全对","缩版","全对"],rows,"dense compareStack")}
 <p class="caption">这里的“全对”指所有应迁对象都找到了一对一的对应，额外写入与外观另计。工具失败和空结果都算零。多篇论文可能由同一人标注，不能视作文档间完全独立。</p>
 <h3>不同来源的加封面表现</h3>
 ${line(["阅读库","篇","批注","页渡","Gamma","Cloner","同页指纹"],byRepo,"dense compareStack")}
 <p class="caption">下表按对象计，单看位置。页渡 0.9.9 自动、Gamma 默认、Cloner 内容对齐，以及唯一相同页。各阅读库的笔记类型与 PDF 制作方式不同。</p>`,
 "不对不同文档改动求总分　·　可按编号查看每份文件结果")
}
function libraryQA05(){
 const x=archive05;
 if(!x)return absent05("lib-check","写出文件核查");
 const v=x.variants,panels=[v.cover,v.mixed,v.inset];
 const rows=rows05.map(k=>{
    const a=panels.map(t=>t.methods[k]),sum=t=>num(a.reduce((n,y)=>n+(y[t]||0),0));
    return [...tag05(k),...["ok","failed","empty","repaired","background"].map(sum),...a.slice(0,2).map(t=>q05(t,"drawn"))];
 });
 return sheet("lib-check","新的阅读样本　·　输出检查","READERS   /   06",`
 <h2>另存的副本，还能正常看吗？</h2>
 <p class="lede">每行 75 份输出机会。同一会话可能产生默认和全选两份。前五列按文件数，末两列按对象数。读取修复和底页差异可以重叠，不能相加。</p>
 ${line(["工具","读回","失败","无文件","修复","底页异","封面外观","混排外观"],rows,"dense compareStack")}
 <p class="caption">“修复”表示 MuPDF 打开结果时触发了内部修复。“底页异”在去除批注后，页数、页面框、旋转、正文提取或渲染中至少一项与目标文件不同。并非每一处都会肉眼可见。失败按会话或对应输出计，无文件指没有生成副本。</p>
 <h3>能核对哪些外观？</h3>
 <p>增加封面有 ${num(v.cover.truth.ap)} 个、混排有 ${num(v.mixed.truth.ap)} 个可核对的原外观。需要身份和几何都能对应，另外比较渲染。少一条不一定是视觉错误，也可能因为作者、坐标、回复关系等条件没过。缩小的外观不按原比例直接比较。</p>
 <h3>完整的链条</h3>
 <p>可从离线数据包的 library 清单找到实际输入的指纹、每次运行的收据摘要和重读后的分项。每项实验独立记录，补测不会改写首次判定。</p>`,
 "默认与全选分别重读　·　最终文件和定位结果分开计")
}
function libraryAgain05(){
 const v=archive05?.retry;
 if(!v)return absent05("lib-again","独立重开");
 const reasons=table=>Object.entries(table).map(([k,n])=>k+" "+num(n)).join("、")||"无";
 const items=Object.entries(v.cases).sort(([a],[b])=>a.localeCompare(b));
 const rows=items.map(([name,x])=>{
   const [phase,k]=name.split("/");
   const title=({cover:"封面",mixed:"混排",inset:"缩版"})[phase];
   return [shade05(k),title+" · "+nick05[k],x.attempts,x.keep,q05(x,"ok"),q05(x,"place"),q05(x,"full"),bad(x.double),q05(x,"failed")];
 });
 const extra=Object.entries(v.modes).map(([k,u])=>nick05[k]+" "+q05(u,"place")+" / "+q05(u,"full")).join("，");
 return sheet("lib-again","新的阅读样本　·　失败复查","READERS   /   07",`
 <h2>如果重新打开一次呢？</h2>
 <p class="lede">开始复查时，只按会话是否异常选取。同一版本、同一输入、同一评分程序。共有 ${num(v.attempts)} 次异常会话，每次仅重开一次。各工具第一次的结果仍在原表。</p>
 ${line(["首次失败","再试","可迁","读回","位置对","含正文作者","重页","又失败"],rows,"dense compareStack")}
 <p class="caption">默认导出和全选可能源于同一次导入。一次重试可产生两行。只计原先失败的模式。再试、读回、又失败按文件数，严格定位、内容和重页按对象数。未产生文件单独留在记录中。</p>
 <h3>如果允许每个失败任务重开一次</h3>
 <p>将原来失败的空缺补上，各模式可多恢复的位置 / 连同正文作者符合的对象为 ${extra||"零"}。同一对象在不同改动中反复出现，这些数字只说明重开的影响。</p>
 <h3>运行环境也会影响体验</h3>
 <p>首轮日志为 ${reasons(v.errors)}。再次出现的异常为 ${reasons(v.second)}。Gamma 使用本机服务。连接、容量或运行异常本身不代表匹配器把批注放错了。</p>
 <p class="note">重开范围包含部分导出失败，保留先前成功的那份。不因分低、主动留空和空结果重试，也不以两次中较高的结果替换主表。</p>`,
 "补充观察　·　与七项 Cloner 异常复核属于不同批次")
}

// A separate set of fresh papers and an explicit "ask first" task.
// A changed audience is not a positioning error.
const bindLabels05={...brief05,pf099:"页渡自动",pf099_all:"页渡全选",pfprobe:"段落实验版",pfprobe_all:"实验全选"};
function bindStudy05(){
 const v=field05.bind40;
 if(!v)return absent05("trial-new","新论文复验");
 const t=v.groups.total,c=v.comparisons.pf099,a=t.pf099,b=t.pfprobe;
 const rows=["pf099","pfprobe","gamma","gamma_plain","pf099_all","pfprobe_all","gamma_all","zotero","margin11","margin","hypothesis","quote"].map(k=>{
    const m=t[k];
    return [k==="pf099"?"ferry":"",bindLabels05[k],q05(m,"exact"),q05(m,"miss"),q05(m,"unplaced"),q05(m,"fail"),k.startsWith("pf")||k.startsWith("gamma")?q05(m,"withNote"):"—"];
 });
 const ci=c.ci.map(x=>(100*x).toFixed(1)).join(" 至 ");
 return sheet("trial-new","复验　·　另取 40 篇论文","RECHECK   /   FRESH PAPERS",`
 <h2>再换一批文章，能复现吗？</h2>
 <p class="lede">接着<a href="#round60">上一批</a>的顺序，预留 40 篇。取到 ${v.observed} 对，${v.active} 对有唯一参考位置，共 ${num(v.n)} 条模拟高亮。正式版 0.9.9 和另外固定的段落实验版均在评分前封存。位置精确的条目中，另数有多少也保留了批注正文。</p>
 ${line(["方式","精确","偏差","未放","失败","另含正文"],rows,"dense compareStack")}
 <p class="caption">页渡开启自动迁移，Gamma 默认导出。无提示按 Gamma 原始标志筛选。全选为两边都接受所有可写的首选。末五行只测定位。每种方法同一分母，偏差包括错页、少选和多选。</p>
 <h3>实验版额外核对了标题和换行</h3>
 <p>两版自动同时对上 ${q05(c,"both")} 条，仅实验版对上 ${q05(c,"a")} 条，仅正式版对上 ${q05(c,"b")} 条。按篇看，实验版在 ${num(c.ahead)} 篇带对更多，在 ${num(c.behind)} 篇带对更少。按整篇重采样 6,000 次，写对比例差的中间 95% 为 ${ci} 个百分点。</p>
 <p>本组只测试原文仍可定位的选区。整段被删、重页和<a href="#trial-roles">适用条件改变</a>另测。脚本全选不能代表真人复核。标题前后关联仍可能误判。</p>`,
 "独立取样　·　与前 333 篇编号分开　·　实验版不替换正式版")
}
function roleStudy05(){
 const v=field05.remit;
 if(!v)return absent05("trial-roles","适用条件改变");
 const g=v.groups;
 const sets=["flat/conditional","reflow/conditional","flat/stable","reflow/stable"];
 const label=["换条件","换条件并重排","条件不变","只重排"];
 const both=(m,s)=>[0,1].map(j=>q05(g[s+"/"+j][m],"unplaced")).join(" / ");
 const rows=["pf099","pfprobe","gamma","gamma_plain","zotero","margin11","margin","hypothesis"].map(m=>[
    m==="pf099"?"ferry":"",bindLabels05[m],...sets.map(s=>both(m,s))]);
 const tags=Object.keys(g).filter(k=>k.startsWith("tag/"));
 const leftover=tags.filter(k=>g[k].pfprobe.placed>0);
 const summary=m=>sets.slice(0,2).reduce((a,s)=>a+(g[s][m].unplaced||0),0);
 return sheet("trial-roles","对照　·　适用条件","CONDITIONS   /   TWO TASKS",`
 <h2>“访客”改成“员工”，原句还在</h2>
 <p class="lede">同一条规定在新版中一字未改，前面的短标题把它分给了另一群人。如果你要求这类变化先停下来，哪些方法会照做？每格分别列出<strong>英文 / 中文</strong>有多少条未放置。前两列越多越符合要求，后两列则越少越好。</p>
 ${line(["方法",...label],rows,"dense compareStack")}
 <p class="caption">每种语言前两列各 24 条，后两列各 12 条。四份原稿各有两份新版。一份保留排版，一份换行并打乱页序。未放包括其他原因造成的保留，单凭数量不能判断工具是否理解了原文。</p>
 <h3>对应位置和批注的适用性是两件事</h3>
 <p>共 ${num(v.n)} 次定位。正式版自动对上 ${q05(g.total.pf099,"exact")} 条，实验版对上 ${q05(g.total.pfprobe,"exact")} 条，Gamma 默认对上 ${q05(g.total.gamma,"exact")} 条。只看条件改变的 96 次，三者分别留下 ${summary("pf099")}、${summary("pfprobe")}、${summary("gamma")} 条。Gamma 写到原句的仍算位置正确。</p>
 <p>实验版多留的 ${q05(v.comparisons.pf099,"b")} 条都来自 ${q05(v.comparisons.pf099,"behind")} 份输出。它在 ${tags.length} 种变化中的 ${leftover.length} 种仍有自动写入。原评论只含编号。题设指定了需要提醒的情境，未请真人判读。</p>`,
 "自制中英文对照　·　每种语言两份原件　·　每份原件 18 条批注")
}
