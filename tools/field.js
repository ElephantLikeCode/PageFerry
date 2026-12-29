// Do not pool documents across conditions, or infer errors from unmatched outputs.
// Original programme records stay separate from supplementary release replays.
const field05=data.trials?.fields||{};
const volumes05=field05.reading;
const marks05=data.trials?.printed;
const recheck05=data.trials?.rechecks;
const zip05=field05.drawing;
const noteNames={pf099:"页渡 0.9.9",pf098:"页渡 0.9.8",pf096:"页渡 0.9.6",pf097:"页渡 0.9.7",pf088:"页渡 0.8.8",pf089:"页渡 0.8.9",pf091:"页渡 0.9.1",pf092:"页渡 0.9.2",pf093:"页渡 0.9.3",
 suni:"SuniPDF 指定页",unique:"唯一相同页",ranges:"Cloner 指定页",lift:"原件重组",cloner:"Cloner 按内容",align:"Cloner 调页框",
 fixed:"Cloner 按序",exactmap:"Cloner 保留坐标",gamma:"Gamma 默认",maforn:"maforn 默认"};
const note05=k=>noteNames[k]||tools[k]||k;
const shade05=k=>k.startsWith("pf0")?"ferry":"";
function fieldOpening(){
 const p=panels05.field48,f=p.flow,r=groups.field48.results,a=r.pf094,e=r.gamma_plain;
 const picks=[["pf094","页渡自动迁移"],["gamma","Gamma 默认导出"],["gamma_plain","Gamma 无提示"],["pf094_all","页渡接受首选"],["gamma_all","Gamma 接受首选"]];
 return sheet("earlier-summary","论文次轮　·　48 篇","PAGEFERRY   /   2026.12",`
 <h1>PDF 换了版，<span class="accent">笔记还对吗<svg viewBox="0 0 248 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q61 1 136 7 T243 8 M38 14 Q116 9 193 14" fill="none" stroke="#d64a26" stroke-width="3.1" stroke-linecap="round"/></svg></span>？</h1>
 <p class="lede">本轮预先取 48 篇修订论文，${f.active} 篇能建立双版本参考。将同一套合成高亮交给每款工具，重新打开导出的 PDF，逐字核对页码与选区。</p>
 <div class="leader"><div><strong>${num(a.exact)}</strong><span class="of">/ ${num(a.n)}</span><span class="key">页渡自动写对 ${pct(a.exact,a.n)}　·　偏差 ${bad(a.miss)} 条</span></div>
 <div class="legend"><h3>还有 ${num(due(a))} 条没有写入</h3><p>Gamma 去掉有提示的结果后，写对 ${num(e.exact)} 条，另有 ${bad(e.miss)} 条偏差。两种选择的代价不同。</p></div></div>
 ${line(["导出策略","对上","偏差","未写","写入率","写入中对上"],scored83(r,picks).map((row,i)=>[i===0?"ferry":"",...row.slice(1)]),"compareStack")}
 <p class="caption">页渡 0.9.4 需勾选自动迁移。Gamma 0.5.7 无提示按其标记事后筛选。接受首选模拟全部同意。见<a href="#assist">同等复核</a>。Gamma 有 25 条运行失败，<a href="#followup">补测后</a>无提示对上 653 条。</p>
 <div class="chapters"><div><h3><a href="#archives">真实读者的笔记</a></h3><p>一份真实修订稿上，只看位置，Gamma 对上的更多。保留原作者字段时，结论改变。<a href="#audit-two">拆开看两种标准</a>。</p></div>
 <div><h3><a href="#carbon">笔迹已印进正文</a></h3><p>试着找回视觉笔迹，需要逐页确认。另看<a href="#engineer">工程图</a>、<a href="#coursework">大学讲义</a>和<a href="#readers">审稿原件</a>。</p></div></div>
 <p class="note">同一份材料的不同版本、对照和重复运行分别记录。没有出现偏差的组也有未能验证的情形。看<a href="#round48">抽样与对照</a>和<a href="#which">选用建议</a>。</p>`,
 "项目方自测　·　公开对照仅用公开或合成材料　·　不同场景不合并为总分")
}
function fieldTrial(){
 const p=panels05.field48;
 if(!p)return absent05("round48","前一轮 48 篇论文");
 const r=groups.field48.results,f=p.flow,a=r.pf094;
 const choices=["pf093","pf058","gamma","gamma_plain","zotero","margin11","margin","hypothesis"];
 const list=choices.map(k=>{
    const b=r[k],t=p.contrasts.pf094[k];
    const span=t?.ci?.length===2?t.ci.map(x=>(x*100).toFixed(1)).join(" 至 "):"—";
    return ["",label05(k),num(b.exact),bad(b.miss),num(b.fail),num(t?.a),num(t?.b),span];
 });
 const both=p.contrasts.pf094.pf093;
 const v=groups.extension.results;
 return sheet("round48","前一轮 48 篇论文","BLIND SAMPLE   /   TRAIN.JSON",`
 <h2>新取的文章里，谁补上了谁的缺口？</h2>
 <p class="lede">从 ${sourceLink("https://github.com/chaojiang06/arXivEdits","arXivEdits")} 的另外 526 个编号按哈希顺序取 48 篇。与先前 225 篇无交集，${f.missing} 对缺文件、${f.received-f.active} 对没有可用选区，保留 ${f.active} 对共 ${num(f.known)} 条。</p>
 ${line(["对照","对上","偏差","失败","仅页渡","仅对照","差值区间"],list,"dense compareStack")}
 <p class="caption">“仅”指只有该方对上。最后一列是 0.9.4 自动写对比例减去该对照的百分点，按整篇重采样 6,000 次取中间 95%。PDF Update、MarginCarry 和 Hypothesis 只建议位置。<a href="#compare" data-group="field48">全部模式与下载</a>。</p>
 <h3>与前一版的区别</h3>
 <p>0.9.4 多检查了预印本页眉。只有论文标识、反复出现的日期格式、原文和位置都通过才放行。本轮两版同时写对 ${num(both.both)} 条，只有新版对上 ${num(both.a)} 条，只有旧版对上 ${num(both.b)} 条。${!both.a&&!both.b?"这里没有观察到新增收益。":"单一批次无法保证另一篇文章也会受益。"}</p>
 <h3>换一批材料再看</h3>
 <p>早一批 ${num(v.pf083.n)} 条中，0.8.3 自动对上 ${num(v.pf083.exact)} 条、偏差 ${bad(v.pf083.miss)} 条。Gamma 无提示对上 ${num(v.gamma_plain.exact)} 条、偏差 ${bad(v.gamma_plain.miss)} 条。看<a href="#newpapers">早一批完整结果</a>。</p>
 <p class="note">训练划分是数据集的文件名。这里没有训练模型。上游对齐含机器和人工标注，选区是人工构造的测试，不代表读者常画的位置。</p>`,"输入、版本与实施脚本在本组评分前固定　·　下载缺件不替补")
}
function followUps(){
 const z=field05.retries;
 if(!z)return absent05("followup","运行故障补测");
 const c=z.cloner,g=z.gamma,fig=c.categories,kept=fig.retained;
 const pick=[["gamma","默认导出"],["gamma_plain","无提示"],["gamma_all","接受首选"]];
 const numbers=(o)=>[o.exact||0,Object.entries(o).filter(([k,v])=>!["exact","defer","failed"].includes(k)).reduce((n,[k,v])=>n+v,0),o.defer||0,o.failed||0];
 const runs=pick.flatMap(([k,name])=>{
   const v=g[k];
   if(!v.registered)return [];
   return [["",name,"原始",...numbers(v.registered)],["ferry",name,"补测后",...numbers(v.sensitivity)]];
 });
 return sheet("followup","故障与补测","RUN FAILURES   /   REPLAYS",`
 <h2>程序没跑完，怎么算？</h2>
 <p class="lede">主表原样保留运行失败。补测单独核算相同输入在程序正常退出后的结果，已经写出文件也要检查能否打开、写在何处。</p>
 <h3>Gamma　·　一篇论文请求本机服务超时</h3>
 <p>该文的 25 条进入主表失败栏。对相同输入用原程序独立重跑两次，各种模式的 75 项分类一致。下面只替换这一篇，仍以 872 条为分母。</p>
 ${runs.length?line(["策略","口径","对上","偏差","未写","失败"],runs,"dense compareStack"):"<p>原始记录汇总中</p>"}
 <h3>Cloner　·　七次超时和七次正常退出分开看</h3>
 <p>书稿及审稿测试中，七个进程在启动约 3 到 8 秒时出现 Windows 故障，均在 360 秒记为超时。原依赖可复现回收对象时的异常。保留 PyMuPDF 1.26.5 下每项首次正常退出，再仅对该子进程换用 1.26.7，两轮共 14 次正常退出。</p>
 <p>三组分类相同。不同模式共有 ${num(c.observations)} 条观察，涉及 ${num(c.ids)} 个标记。有目标的 26 条中，${kept.defer} 条未写、${kept.disjoint} 条无重叠、${kept.blank} 条落在空白、${kept.page} 条错页，宽松标准也没有对上。另 84 条位置未知，写入的 ${fig.unknown.placed_unknown} 条不判正误。</p>
 <p class="note">补测不改变原表、排名或主表置信区间。核对文件见数据包内的 supplement 目录。</p>`,"同一输入的多次重放不增加样本量")
}
function archives(){
 const v=volumes05;
 if(!v)return absent05("archives","阅读副本");
 const urls=["au1206/paper_annotations","akjindal53244/latest-ml-highlighted-papers-and-notes","Machine-Learning-Tokyo/papers-with-annotations","joaopalmeiro/annotated-papers","shreyansh26/Annotated-ML-Papers"];
 const sources=["au1206","akjindal53244","Machine Learning Tokyo","joaopalmeiro","shreyansh26"];
 const rows=Object.entries(v.inventory).map(([i,item])=>["",sourceLink("https://github.com/"+urls[i],sources[i]),num(item.found),num(item.picked),num(Object.keys(v.counts).filter(k=>Number(k[2])===Number(i)).length)]);
 return sheet("archives","真实读者留下了什么","READING COPIES   /   01",`
 <h2>翻开 ${v.docs} 份别人读过的论文</h2>
 <p class="lede">从五个公开阅读库的 ${v.pool} 份 PDF 按文件列表等距取样，读入 ${v.docs} 份、${num(v.pages)} 页。只有 ${Object.keys(v.counts).length} 份还保留了可以直接编辑的批注对象。</p>
 ${line(["公开阅读库","库内 PDF","抽取","有独立批注"],rows,"compareStack")}
 <h3>能直接编辑的 ${num(sumValues(v.counts))} 条</h3>
 <p>四份原件各有 ${Object.values(v.counts).map(num).join("、")} 个对象。保留原件里的作者、正文和外观，只拿另一个没有批注的文件作目标。先做<a href="#realnative">模拟插页和乱序</a>，再找<a href="#editions">真实出版版本</a>。</p>
 <h3>只有页面，没有可以选择的批注</h3>
 <p>其余 ${v.docs-Object.keys(v.counts).length} 份里面，有些能看到手写、色块或标记，有些找不到足够证据。和干净原稿配对后才能试着分离。看<a href="#wrapped">嵌入页面的笔迹</a>。</p>
 <p class="note">每库至多 12 份，先按排序位置选取，遇到缺件不补。每库入选的前三份用于检查。一个人可能读过多篇，一篇文章也可能参与不同实验。这里没有推算读者群体的比例或需求量。</p>`,
 "阅读者公开分享的文件　·　数据包仅有索引、校验与计数")
}

function scoreCopies(mode){
 const scope=["paper","new"].includes(mode)?"edition":"native";
 const out={...(volumes05?.views?.[scope]?.[mode]||{})};
 for(const [k,v]of Object.entries(volumes05?.follow||{}))out[k]=v.pass1[mode];
 return out;
}
const names05=[...(volumes05?.follow?.pf099?["pf099"]:[]),...(volumes05?.follow?.pf098?["pf098"]:[]),...(volumes05?.follow?.pf097?["pf097"]:[]),"pf093","pf091","pf089","pf088","gamma","cloner","align","exactmap","fixed","maforn","unique"];
function nativeScores(){
 const a=scoreCopies("stationary"),b=scoreCopies("cover"),c=scoreCopies("reverse");
 if(!a.pf093||!a.align)return absent05("realnative","原生批注");
 const items=names05.concat("ranges","lift").map(k=>{
  const run=x=>one05(x[k].accept,x[k].provided);
  return [shade05(k),note05(k),run(a),run(b),run(c),num(a[k].failed+b[k].failed+c[k].failed)];
 });
 const later=a.pf099?"pf099":a.pf098?"pf098":a.pf097?"pf097":"pf093";
 function range(tag){
  const values=Object.values(volumes05.follow[later]).map(x=>x[tag].accept);
  return values.map(num).join(" / ");
 }
 return sheet("realnative","保留可编辑批注","READING COPIES   /   02",`
 <h2>先让阅读笔记跟着整页走</h2>
 <p class="lede">每列都用相同的四个原件、622 条独立批注。把批注从副本中清除，再给副本加封面或颠倒页序。表中为<strong>内容和位置均对上 / 实际写出</strong>。末列是三种情况共 12 对文件中的执行失败数。</p>
 ${line(["工具","原页序","加封面","倒序并加封面","执行失败"],items,"dense compareStack")}
 <p class="caption">核对页、类型、回复关系、作者和正文。位置要求坐标相差不超过 0.08 pt，或覆盖字形完全一致。Cloner 指定页与原件重组预先获知正确页序。“唯一相同页”用严格的页面指纹自动找页。</p>
 <p>${note05(later)} 三次独立启动。加封面分别对上 ${range("cover")} 条，倒序分别对上 ${range("reverse")} 条。正式比较取第一次。${a.pf097?"这四份文件均已用于开发。":""}</p>`,"公开原件　·　人为更改页序　·　同一组不重复累计")
}
function editionScores(){
 const a=scoreCopies("paper"),b=scoreCopies("new");
 if(!a.pf093||!b.gamma)return absent05("editions","真实原稿");
 const matrix=names05.map(k=>[shade05(k),note05(k),num(a[k].accept),num(a[k].provided),num(b[k].accept),num(b[k].provided),num(b[k].unpaired)]);
 return sheet("editions","找回论文的干净版本","READING COPIES   /   03",`
 <h2>换成真正发布的原稿</h2>
 <p class="lede">三份同版原稿有 363 个标记，其中 322 个能独立核实。一份真正换版的论文有 207 个标记，严格条件只能核实 67 个。两种情况分开列。</p>
 ${line(["工具","同版对上","同版写出","换版对上","换版写出","换版未配对"],matrix,"dense compareStack")}
 <p class="caption">新版来自 ${sourceLink("https://arxiv.org/abs/2205.10770","arXiv:2205.10770")} 第一版至第二版，18 页增至 20 页。有 156 个高亮、16 个下划线和 35 个手绘对象。比较原来的笔记正文、作者、页码、类型与位置。</p>
 <p>严格参考优先比整页。正文重排后，要求原选区字形与长短边界可重建，且两旁文字也完全保留。未配对的写出结果可能落在无法核实的区域，或仅丢了作者。<a href="#audit-two">下一页再分开查</a>。</p>
 <p class="note">同版原稿和新版中有同一论文。一篇真换版只能说明一个明确案例。新增软件版本也重用了这些文章。</p>`,
 "公开阅读副本　·　真实出版文件　·　严格口径")
}
function twoViews(){
 const v=volumes05?.two;
 if(!v)return absent05("audit-two","两套文字引擎");
 const row=k=>{
   const a=v.table[k],n=a.dual;
   return [shade05(k),note05(k),num(n[3]),num(n[1]),num(n[0]),num(a.extended[0]),num(a.joined[0])];
 };
 const t=v.table,d=t.pf093,g=t.gamma;
 return sheet("audit-two","位置与原作者要分开看","INDEPENDENT READBACK",`
 <h2>只看位置，Gamma 多对上 ${num(g.dual[3]-d.dual[3])} 条</h2>
 <p class="lede">在同一份换版论文中，MuPDF 与 PDFium 各自按标记框提取原文。只有两者都能唯一找到新版对象、页码和位置也一致，才进入这 127 个补充参考。</p>
 ${line(["工具","位置","加正文","再加作者","较强 90","合并 128"],["pf093","pf088","gamma","cloner","align","fixed","maforn"].map(row),"dense compareStack")}
 <p class="caption">前三列均以 127 条为分母。位置还需类型相同，正文指批注里的文字，可为空。Gamma 有 ${g.dual[1]} 处位置与正文符合，增加原作者字段后剩 ${g.dual[0]} 处。作者字段不同并不表示位置错了。</p>
 <h3>原来未能核实的 43 条，后来呢？</h3>
 <p>页渡 0.9.3 写出 109 个。原先对上 66 个。加入带足量上下文的新证据后共对上 ${num(d.extended[0])} 个。再加入较弱的唯一长引文，共 ${num(d.joined[0])} 个。剩下 ${num(109-d.joined[0])} 个无法由这些条件确定。</p>
 <p>后两列各自把原先 67 个参考与补充参考去重合并，再做一对一匹配。较强组新增 ${num(v.gates.windowNew)} 个，较弱组再加入 ${num(v.gates.quoteNew)} 个至少 32 字形的唯一原文。三组分母互有重叠。</p>
 <p class="note">看到初次结果后追加的检查。位置吻合不代表上下文的含义没有变化，也还原不了读者当时的意图。手绘对象未进入这项文字对照。</p>`,
 "同一份真实换版　·　全体方法重新配对　·　不能相加")
}
function mixedCopies(){
 const a=scoreCopies("mixed"),t=volumes05?.lens?.pf093;
 if(!a.gamma||!t)return absent05("realrisk","真实笔记的重复页");
 const b=t.mixed;
 const audit=volumes05.lens;
 const later=a.pf099&&audit.pf099?"pf099":a.pf098&&audit.pf098?"pf098":a.pf097&&audit.pf097?"pf097":"pf093";
 const rows=[...([later,"pf097"].filter((k,i,z)=>k!=="pf093"&&z.indexOf(k)===i&&a[k]&&audit[k])),"pf093","pf089","pf088","gamma","cloner","align","fixed","maforn","unique","lift"].map(k=>{
    const x=a[k],p=audit[k]?.mixed?.[k]??b[k];
    return [shade05(k),note05(k),num(p.geometry),num(p.without),num(p.all),bad(x.copied),num(x.unpaired),num(x.provided)];
 });
 return sheet("realrisk","缺页、重页和原作者","READING COPIES   /   04",`
 <h2>读者画过的页有两份，该往哪放？</h2>
 <p class="lede">在四个原件中控制哪些页保留、删除或复制。622 个真实批注中，224 个有唯一位置、173 个原页消失、225 个可能有两个去处。这里用后者检查工具是否自行选择了一个副本。</p>
 ${line(["工具","位置","加正文","加作者","落重页","余项","写出"],rows,"dense compareStack")}
 <p class="caption">前三列每种要求分别做一对一最优匹配。落重页统计被写入重复页的对象。余项是上一页严格口径下，写出数减去保留项对上和落重页，可能包含只丢了元数据的对象。不能全算成写错。</p>
 <h3>只看一条笔记的外形，还能保留多少？</h3>
 <p>标记位置没变，也可能从有样式的外观变成基础形状。${note05(later)} 在原页序对照中有 ${one05(scoreCopies("stationary")[later].visible,scoreCopies("stationary")[later].appearance)} 个满足元数据、坐标和批注图片像素均相同。这里只比较可单独渲染的原始批注。</p>
 <p class="note">重页存在多种合理意图，我们只要求自动流程暂停。有人明确选过位置时，应按人的选择判断。原件重组预先取得答案。</p>`,"同时有多个去处的笔记，单列风险")
}

const overlayRow=(name,info,first=false)=>{
 const a=info||{};
 return [first?"ferry":"",name,num(a.known??a.A),num(a.aligned??a.shape),num(a.strict??a.fidelity),num(a.written??a.wrote),bad(a.failed)];
};
function carbon(){
 if(!marks05?.counts||!recheck05?.repeat90direct)return absent05("carbon","纸面笔迹");
 const p=marks05.counts,t=recheck05,a=t.repeat90direct.validation;
 const rows=[overlayRow("页渡 0.8.6",p["direct-validation"]),overlayRow("页渡 0.8.8",t.again88.validation),overlayRow("页渡 0.9.0",a,true)];
 const refs=[sourceLink("https://github.com/AakashKumarNain/annotated_research_papers/tree/ea293a5651cbcb2ef753eb0d861070541d376b3d","AakashKumarNain"),
 sourceLink("https://github.com/fregu856/papers/tree/0ce5c574ef3947234cf4e308b00afd14ac124fe3","fregu856")];
 return sheet("carbon","找回压平的笔迹","INK ON PAPER   /   01",`
 <h2>能看见，点不选，还能带走吗？</h2>
 <p class="lede">从 ${refs.join(" 和 ")} 的公开阅读副本配对 32 篇论文。先看 8 篇，留下 24 篇、596 页核对。独立程序找出 341 个可能有笔迹的页，261 个满足严格的底页和位置条件。</p>
 ${line(["直接对原稿","可核实","形状对上","再核颜色","写出共","文件失败"],rows,"compareStack")}
 <p class="caption">一页有许多笔画也只算一次。界面试验逐页选择了工具给出的所有建议。需人确认。表中的写出总数包含证据不足的页。0.9.0 另写出 ${num(a.unknown)} 个无法核实的页。</p>
 <h3>什么叫“找回”</h3>
 <p>把新增的笔迹分离为可单独移动或删除的图章。对照干净论文，在 144 dpi 下要求两个方向的覆盖率均达 94%，容许半点的边缘差。再限制整体颜色差异。输出仍要能回到干净的底页。</p>
 <h3>哪种情况更难</h3>
 <p>一组里有 77 个疑似矢量标记页，另一组有 264 个疑似图像页。直接换到出版原稿时，已核实的 261 页都来自图像组。矢量组在真实配对上的结论仍不充分。另看<a href="#backwards">已知底页对照</a>。</p>
 <p class="note">原始笔触、作者、回复和编辑历史已经不在文件里。没有将一份图章算成多个可编辑的高亮。</p>`,
 "原稿与读者公开副本　·　每页一次　·　图章需确认")
}
function reverseInk(){
 const t=recheck05,p=marks05?.counts;
 if(!p||!t?.repeat90mixed||!t?.repeat90reverse)return absent05("backwards","笔迹倒序");
 const v=t.repeat90reverse.validation,d=t.repeat90mixed.validation;
 return sheet("backwards","倒序与危险页","INK ON PAPER   /   02",`
 <h2>给笔迹换一张已知的底页</h2>
 <p class="lede">这次由独立脚本从原副本去掉候选笔迹，取得底页，再反向排列。24 篇中 22 篇能建立对照。依然有 6 个疑似笔迹页缺少足够证据。</p>
 ${line(["倒序放回","可核实","形状对上","再核颜色","写出共","文件失败"],[
 overlayRow("页渡 0.8.6",p["reverse-validation"]),overlayRow("页渡 0.8.8",t.flipagain88.validation),
 overlayRow("页渡 0.9.0",v,true)],"compareStack")}
 <p class="caption">0.8.8 两次文件失败都保留。0.9.0 重新跑完全部 22 对。批量重新测试以冻结程序打开文件，按全部建议输出。另有单篇界面复查。两者不累加。</p>
 <h3>如果有一处正文变了呢？</h3>
 ${line(["人为改变","候选页","给建议","写出"],[["double","原页出现两次"],["gone","删掉整页"],["number","加入数字改动"],["marked","底页增加标记"]].map(([k,n])=>["",n,num(d[k]),bad(d[k+"Offered"]),bad(d[k+"Written"])]),"compareStack")}
 <p>让程序在同一批材料上再遇到不适合直接覆盖的目标。0.9.0 给出 ${num(d.offered)} 个建议，写出 ${num(d.written)} 个。不能把这些样本与上表再相加。</p>
 <p class="note">这些对照能检验错位和误覆盖的风险，仍不足以断言任意手写课本或扫描件都适用。</p>`,"22 份可构造底页的论文　·　同源对照")
}
function wrappedInk(){
 const v=volumes05?.layers;
 if(!v?.forms?.["validation-paper"])return absent05("wrapped","嵌入图层");
 const a=v.primary.pf088["validation-paper"],b=v.forms["validation-paper"],t=b.pf090;
 const rows=[["pf088","页渡 0.8.8"],["pf090","页渡 0.9.0"],...(b.pf096?[["pf096","页渡 0.9.6"]]:[]),["pixel_mask","按像素复制"],["whole_vector","按指定图层复制"]].map(([k,name])=>{
    const z=b[k];return [k===(b.pf096?"pf096":"pf090")?"ferry":"",name,num(z.written||0),num(z.precise2||0),num(z.precise3||0),num(z.both||0),num(z.other||0)];
 });
 return sheet("wrapped","跨来源重新验证","INK ON PAPER   /   03",`
 <h2>另一批论文让原来的检查失效了</h2>
 <p class="lede">换到五个阅读库的留出文件。旧检查在 ${a.documents} 对同版论文中圈出 ${a.proxy} 个疑似有笔迹的页，但能建立独立答案的有 ${a.known} 个。页渡原本写出的 ${a.written} 页不能直接记成功。</p>
 <h3>追加检查嵌套的绘图对象</h3>
 <p>先用另两份检查材料确定规则。只有绘图指令和资源能一起独立去掉，去掉后与干净原稿渲染一致，才用作参考。留出文件里检出 ${b.all.proxies} 页，去掉 ${b.all.empty} 个空层，剩 ${b.all.confirmed} 页。</p>
 ${line(["方式","参考页写出","144 dpi","216 dpi","两档都过","参考外另写"],rows,"dense compareStack")}
 <p class="caption">每档都要通过形状和颜色检查。两种复制对照直接获得正确页或正确图层，显示素材本身能恢复到什么程度，不能当成自动寻找笔迹。逐页确认的图章另有 ${num(t.other)} 个无法用该条件验证。</p>
 <p>0.9.0 在 ${b.all.confirmed} 个可核实页中恢复 ${num(t.both)} 个，未恢复 ${num(b.all.confirmed-t.both)} 个。按像素复制在原分辨率更有优势，放大后可能失去颜色细节。</p>
 <p>${b.pf096?"见过这批文件后，0.9.6 再测为 "+b.pf096.both+" / "+b.all.confirmed+"。逐篇看，两篇多找回 7 页和 1 页，一篇少了 1 页。另有 "+b.pf096.other+" 页仍不能核实。":""}</p>
 <p class="note">这批图层答案是追加的。版本升级后重用相同的文件，不能代表它在新论文上的提升。</p>`,"同一批页面　·　原判据和追加判据并存")
}
function inkLimits(){
 const plain=volumes05?.views?.ordinary?.paper,t=volumes05?.layers?.forms?.["validation-new"];
 if(!t||!plain||!marks05?.tools)return absent05("inklimits","图章边界");
 const rows=["gamma","cloner","fixed","maforn"].map(k=>{
  const a=marks05.tools[k],b=plain[k];
  return ["",note05(k),one05(a.pdf,a.books),num(a.after),one05(b.outputs,b.inputs),num(b.provided)];
 });
 return sheet("inklimits","对照与限制","INK ON PAPER   /   04",`
 <h2>为什么普通迁移工具找不到它们？</h2>
 <p class="lede">这些副本中原有的批注对象数量已经是零。把文件交给常用的批注复制工具，确实能得到 PDF，却没有得到可单独编辑的标记。</p>
 ${line(["常规导出","首批产出 / 文件","标记对象","另批产出 / 文件","标记对象"],rows,"compareStack")}
 <p class="caption">上表测常规的 PDF 批注搬运。程序没有宣称能从正文中分离视觉笔迹，零个对象不能当成工具故障。印刷层重建应优先与<a href="#wrapped">图像和图层复制</a>比较。</p>
 <h3>直接相减会带进什么？</h3>
 <p>取另 ${num(t.all.documents)} 份真实改版文件的候选页。在能比较干净版本的位置，直接做像素差会把印刷改动也算进来。判为多余的变动像素有 ${num(t.all.bleed)} 个。这里用像素说明污染，不用它估计错误批注数。</p>
 <h3>这也是页渡的失败场景</h3>
 <p>其中 ${num(t.all.proxies)} 个疑似含笔迹的页，0.9.0 给出 ${num(t.pf090.offered)} 个建议。${t.pf096?"0.9.6 再测给出 "+num(t.pf096.offered)+" 个。":""}读者得保留旧文件。原论文有明显重写、裁切或重新扫描时，不宜期望能直接拿回笔迹。</p>
 <p class="note">没有单独的图层，也没有对应底稿时，无法仅凭颜色区分作者原图、读者标记与正文改动。</p>`,
 "能导出 PDF 与能提取笔记分别计数")
}

const figureNames=["pf092","pf091","suni","gamma","cloner","align","fixed","maforn","unique","ranges"];
const figuresReady=()=>figureNames.every(k=>zip05?.baseline?.[k]);
const figRow=(k,group,mode,src="baseline")=>zip05?.[src]?.[k]?.["validation-"+group+"-"+mode];
function engineering(){
 if(!figuresReady())return absent05("engineer","工程图");
 const cell=(k,c,z)=>{const p=figRow(k,c,z);return one05(p.complete||0,p.positive)};
 const rows=figureNames.map(k=>[shade05(k),note05(k),...["conventional","native"].flatMap(c=>["reverse","quarter","inset"].map(z=>cell(k,c,z)))]);
 return sheet("engineer","换图纸，不只换页码","DRAWING SHEETS   /   01",`
 <h2>把箭头和尺寸圈放回原位</h2>
 <p class="lede">${sourceLink("https://planex2d.org/docs/_static/exercises/planex2d-exercises.pdf","Sebastian Hirnschall 的制图练习")} 共 53 张图，9 张用于检查，44 张用于验证。左三列为 PyMuPDF 创建的六类标记，右三列换成 SuniPDF 自己生成的四类。</p>
 ${line(["工具","常规倒序","转 90°","缩放","原生倒序","转 90°","缩放"],rows,"dense compareStack")}
 <p class="caption">每格为完整保留 / 目标数。须页、类型、顶点或图形边框、作者、批注正文、样式及外观均符合。每页故意用不同的坐标。几何误差每轴最多 0.5 点，外观允许 1.5 点边缘差。不同列复用了同一批图。</p>
 <p>${sourceLink("https://github.com/lmdanavanem/SuniPDF","SuniPDF")} 0.94.0 命令行取得正确的保留页和必要的控制点，选择全部可用对象。它能很好地处理自家标记，常规输入上却拒绝导入。Cloner 指定页也事先获得保留页。其余方法自动找页。</p>
 <p class="note">常规输入中有的编辑器会被空外观字段绊住。看<a href="#noap">等价副本复试</a>和<a href="#figurerisk">带缺页的结果</a>。执行失败计入分母。</p>`,
 "原图 CC BY-NC-SA 4.0　·　本机评估　·　合成标记")
}
function compatibility(){
 if(!figuresReady()||!["cloner","align","exactmap","ranges","maforn","pf092"].every(k=>zip05.compat[k]))return absent05("noap","空外观字段");
 const rows=["pf092","cloner","align","exactmap","ranges","maforn"].map(k=>{
  const count=t=>["same","reverse","inset","quarter","mixed"].reduce((s,g)=>s+figRow(k,"conventional",g,t).failed,0);
  const result=g=>{
    const v=figRow(k,"conventional",g,"compat");
    return one05(v.geometry||0,v.complete||0);
  };
  return [shade05(k),note05(k),bad(count("baseline")),bad(count("compat")),result("same"),result("reverse"),result("inset"),result("quarter")];
 });
 return sheet("noap","同一张图，两种写法","DRAWING SHEETS   /   02",`
 <h2>拿掉空字段，对手表现会改变吗？</h2>
 <p class="lede">常规标记一半有预制外观，另一半将外观写成 <code>/AP null</code>。部分工具读取时失败。补测仅把这些空字段替换成等长空白，核对对象、页序和画面后，让六种方式重新处理。</p>
 ${line(["方式","原失败","复试失败","原序","倒序","缩放","转 90°"],rows,"dense compareStack")}
 <p class="caption">失败列按验证部分 5 本 × 5 种条件统计。其后四列为复试中<strong>几何正确 / 其中完整保留</strong>，每列总数 528。坐标正确但线宽改变时只加到前一个数。复试不会替换原始成绩。</p>
 <h3>排除执行故障后，还会丢什么？</h3>
 <p>Cloner 按内容在缩放组对上 ${num(figRow("cloner","conventional","inset","compat").geometry||0)} 个位置。其中 ${num(figRow("cloner","conventional","inset","compat").width||0)} 个同时符合预期线宽。页渡的完整保留数为 ${num(figRow("pf092","conventional","inset","compat").complete||0)} 个。</p>
 <p>标记含矩形、椭圆、线、箭头、多边形和折线。每个对象都要核实箭头方向或每个原始顶点。含与不含批注渲染的两个版本，在准备输入时均检查逐像素相同。</p>
 <p class="note">手工提供正确页码可以消除查找页面的工作。画面另有缩放和偏移时，还需要重算图形位置和尺寸。</p>`,
 "复试输入只改空字段　·　同一张图不作新样本")
}
function safeDrawings(){
 if(!figuresReady())return absent05("figurerisk","受改动的图纸");
 const rows=["pf092","gamma","cloner","align","fixed","maforn","unique","suni","ranges"].map(k=>{
   const counts=type=>{
     const a=figRow(k,type,"mixed");
     return [num(a.complete||0),bad(a.otherPage||0),num(a.unpaired||0),num(a.failed||0)];
   };
   const a=counts("conventional"),b=counts("native");
   return [shade05(k),note05(k),...a.slice(0,3),...b.slice(0,3),num(+a[3]+ +b[3])];
 });
 const ex=figRow("pf092","conventional","inset");
 const native=figRow("suni","native","inset");
 return sheet("figurerisk","旧图有两处去向","DRAWING SHEETS   /   03",`
 <h2>给同一张图加一个冲突轮廓</h2>
 <p class="lede">44 张图中保留 11 张、删除 11 张、复制 11 张、再给 11 张加上冲突轮廓。常规标记可恢复 132 个，原生标记可恢复 44 个。其余情况按本试验的约定都应暂停。</p>
 ${line(["方式","常规保留","风险","未配","原生保留","风险","未配","失败本"],rows,"dense compareStack")}
 <p class="caption">“保留”要求完整通过。风险列是落在不应自动选取的页上，未配是落在保留页上却无法配对。失败按两组共 10 对文件计。SuniPDF 和 Cloner 指定页已知保留清单，两者的风险列不能当作自动识别成绩。</p>
 <h3>几何、外观和像素是三件事</h3>
 <p>页渡 0.9.2 在常规缩放组有 ${num(ex.geometry||0)} 个坐标符合，其中 ${num(ex.paint||0)} 个通过外观检查，${num(ex.complete||0)} 个满足全部条件。SuniPDF 在其原生缩放组有 ${one05(native.complete||0,native.positive)} 个满足全部条件。</p>
 <p class="note">坐标比较不拿合成编号代替几何。每个对象最多配对一次。完整条件包含颜色、透明度、线型、线宽和渲染形状，允许抗锯齿差异。</p>`,
 "每组包含 5 本书　·　风险页按事先设定的规则判定")
}

function education(){
 const v=groups.lectures?.results;
 if(!v||!v.pf088)return absent05("coursework","跨学期讲义");
 const a=v.pf088;
 const row=k=>{
   const z=v[k];
   return [shade05(k),note05(k),num(z.exact),bad(z.miss),num(due(z)),num(z.unverified),num(z.fail)];
 };
 return sheet("coursework","一门课的两个学期","LECTURES   /   01",`
 <h2>讲义换了一版</h2>
 <p class="lede">用 ${sourceLink("https://github.com/TUBS-ISF/Course-on-Software-Product-Lines-Slides/tree/46fdcd910cd8fe53c7a0f4efb613e95bfabddc98","TUBS 软件产品线课程")} 2023st 和 2024wt 的 12 对讲义。按等距页位计划 144 个标记，画出 142 个，111 个有独立答案，含 12 个移到别页的选区。</p>
 ${line(["工具","对上","偏差","未能放置","未知中放置","失败"],["pf088","pf083_all","gamma","gamma_plain","align","cloner","maforn","zotero","margin11","hypothesis"].map(row),"dense compareStack")}
 <p class="caption">已核实的分母为 111。未能放置包含失败。余下 31 条放置数另列，不根据是否放置猜测对错。最后三种只测位置。<a href="#compare" data-group="lectures">换看近似命中和其他版本</a>。</p>
 <p>页渡 0.8.8 的界面实际导出 ${num(a.exact+a.miss+a.unverified)} 条，其中 ${num(a.exact)} 条已核实正确，${num(a.unverified)} 条证据不足。Gamma 默认在能核实的部分写对 ${num(v.gamma.exact)} 个，也有 ${bad(v.gamma.miss)} 个偏差。</p>
 <p class="note">真实的两学期讲义，批注为生成的字形、短语和整行。这里不把生成的批注解释为学生的实际阅读习惯。</p>`,
 "TUBS-ISF　·　CC BY-SA 4.0　·　两版都能读到的选区")
}
function wideStudy(){
 const a=field05.printing;
 if(!a)return absent05("wideslides","手写与缩印");
 const observe=(name,key)=>{
   const t=a[key].tools,v=t.pf087,g=t.gamma,c=t.cloner,m=t.map_manual;
   return ["ferry",name,num(v.known),num(v.exact),num(v.strict),num(g.exact),num(c.exact),num(m.position)];
 };
 const changes=[["加封面","stationary"],["大页边距","wider"],["放缩嵌套页","scaled"],["放缩正文","direct"],["印成图片","print"],["混合的保留项","mixed"]];
 const hazard=k=>sumValues(a.mixed.tools[k].placed);
 return sheet("wideslides","笔迹和比例","LECTURES   /   02",`
 <h2>缩印后，手写标记还跟得上吗？</h2>
 <p class="lede">从 ${sourceLink("https://github.com/SoftVarE-Group/Software-Engineering-2021-2022/tree/0219cd080a14ccaee84fd3e616ebb958b88fa30d","SoftVarE 的 11 份讲义")} 各取四页，按序叠加 ${sourceLink("https://doi.org/10.24432/C5731G","UJI 的 11 位书写者")} 留下的 1,364 个真实字符、1,854 笔和 74,592 个采样点。组合方式是模拟的。</p>
 ${line(["变换","保留数","页渡","加外观","Gamma","Cloner","已知映射"],changes.map(x=>observe(...x)),"dense compareStack")}
 <p class="caption">页渡 0.8.7、Gamma 默认和 Cloner 按内容均要求是原生手写对象，页码、采样顺序、作者和正文一致，每个点的误差不超过 0.08 点。加外观还需在新版可见，颜色、线宽、框和外观流符合。已知映射直接使用真实变换，仅作位置参考。</p>
 <h3>在不该自动放的页面上检查</h3>
 ${line(["方式","风险放置","风险中失败","保留项失败","额外对象"],["pf087","gamma","cloner","align"].map(k=>{
    const m=a.mixed.tools[k];
    return [shade05(k),k==="pf087"?"页渡 0.8.7":note05(k),bad(hazard(k)),bad(m.failedNegative),bad(m.unavailable),bad(m.extra)];
 }),"dense compareStack")}
 <p class="note">混合组每份课件各留一页、删一页、复制一页、改一页。图像版按两像素每点重印。${num(a.print.tools.pf087.known-a.print.tools.pf087.exact)} 条未能完整迁移。重复使用相同笔迹，不累加。</p>`,
 "讲义 CC BY-SA 4.0　·　字符 CC BY 4.0　·　每份 124 个批注")
}
function clicks(){
 const tasks=[["另取论文","view88-extension","hold"],["疑似删句","view88-omission","reviews"],["课程讲义","view88-lectures","reviews"],["引文复原","view83-references","reviews"],["中英文手册","view83-shelf","reviews"]];
 if(!tasks.every(([,k])=>panels05[k]))return absent05("button-check","网页对照");
 const rows=tasks.map(([title,k,g])=>{
  const r=panels05[k].groups[g],m=r.load,z=r[k.startsWith("view88")?"pf088":"pf083"];
  return ["",title,one05(z.exact,z.n),bad(z.miss),num(z.unsafe?.unknown||0),num(m.checked),num(m.exact),bad(m.wrong),num(m.unsafe)];
 });
 const t=panels05["view88-extension"].groups.hold.load,y=panels05["view83-repress"].groups;
 return sheet("button-check","真正走一次网页导出","BUTTONS AND FILES",`
 <h2>如果用户直接把对照卡全选了呢？</h2>
 <p class="lede">用浏览器先勾自动迁移，下载文件并回读。再勾完页面实际给出的对照卡，下载另一份文件。下表右边只列第二步带来的变化。</p>
 ${line(["材料","自动对上","偏差","存疑","再选","新增对上","偏差","存疑"],rows,"dense compareStack")}
 <p class="caption">前三组用 0.8.8，后两组用 0.8.3。存疑指放在缺乏足够参考的条目中。自动对上列以该组可核实数为分母。只全选对照卡比全选所有首选的范围窄。没有人为识别对错。</p>
 <h3>正确页上也会划偏</h3>
 <p>另取论文中 ${t.checked} 条对照卡有 ${t.exact} 条新增精确命中。${t.wrong} 条偏差都在正确页，七条多划，一条少划。任何“全选”结果都不纳入自动迁移成绩。</p>
 <h3>换成新一批扫描页</h3>
 <p>0.8.3 在网页中重新导出。纯换序对上 ${one05(y.swap.pf083.exact,360)}，重新栅格化对上 ${one05(y.raster.pf083.exact,360)}。改用另一套渲染器为 ${num(y.pdfium.pf083.exact)}，叠加遮挡为 ${num(y.overlay.pf083.exact)}。混合对照的 ${num(y.mixed.pf083.positive)} 个保留项对上 ${num(y.mixed.pf083.exact)} 个，风险放置 ${bad(y.mixed.pf083.unsafe)} 个。</p>
 <p class="note">所有结果都回到原文件中的具体标记核验。同一标记再次导出不会扩大样本量。核对次数无法直接折算成实际用时。</p>`,
 "程序模拟勾选　·　不代表真人判断")
}

function horizonSummary(){
 const p=panels05.horizon,f=p.flow,r=groups.horizon.results,a=r.pf098,e=r.gamma_plain;
 const picks=[["pf098","页渡自动迁移"],["gamma","Gamma 默认导出"],["gamma_plain","Gamma 无提示"],["pf098_all","页渡接受首选"],["gamma_all","Gamma 接受首选"]];
 return sheet("earlier-summary","上轮论文对照　·　60 篇","PAGEFERRY   /   2026.12",`
 <h1>PDF 换了版，<span class="accent">笔记还对吗<svg viewBox="0 0 248 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q61 1 136 7 T243 8 M38 14 Q116 9 193 14" fill="none" stroke="#d64a26" stroke-width="3.1" stroke-linecap="round"/></svg></span>？</h1>
 <p class="lede">留出 60 篇修订论文，${f.active} 篇可独立核实。将同一组模拟高亮交给各款工具，再读回 PDF。页码与覆盖的字都一致才算对上。</p>
 <div class="leader"><div><strong>${num(a.exact)}</strong><span class="of">/ ${num(a.n)}</span><span class="key">页渡自动写对 ${pct(a.exact,a.n)}　·　偏差 ${bad(a.miss)} 条</span></div>
 <div class="legend"><h3>还有 ${num(a.n-a.exact-a.miss)} 条没有写入</h3><p>Gamma 只保留无提示项时，写对 ${num(e.exact)} 条，偏差 ${bad(e.miss)} 条。下面同时比较各自的导出方式和全部接受首选。</p></div></div>
 ${line(["导出策略","对上","偏差","未写","写入率","写入中对上"],scored83(r,picks).map((row,i)=>[i===0?"ferry":"",...row.slice(1)]),"compareStack")}
 <p class="caption">页渡 0.9.8 需勾选自动迁移。Gamma 0.5.7 无提示按原有标识事后筛选。“接受首选”模拟全部同意。双方复核另测<a href="#check-both">新 40 篇</a>和<a href="#assist">早期样本</a>。另看<a href="#round60">抽样和运行失败</a>。</p>
 <div class="chapters"><div><h3><a href="#lib-cover">读者实际画的笔记</a></h3><p>在一份修订稿中，只看落点，Gamma 对上更多。要求保留作者时，<a href="#audit-two">结论不同</a>。另看<a href="#carbon">印进正文的笔迹</a>。</p></div>
 <div><h3><a href="#manuals">换纸张、修订和删整章</a></h3><p>手册共 28 个书名。跳到<a href="#manual-risk">缺页与重页</a>、<a href="#manual-long">两千多页的书</a>、<a href="#engineer">工程图</a>或<a href="#coursework">大学讲义</a>。</p></div></div>
 <p class="note">同一批材料的不同条件分别记录。没有观察到偏差也不能保证下次全对。看<a href="#trial-new">另取 40 篇</a>和<a href="#which">选用建议</a>。</p>`,
 "项目方自测　·　仅使用公开或合成材料　·　不合并成总分")
}
function horizonTrial(){
 const p=panels05.horizon;
 if(!p)return absent05("round60","留出 60 篇论文");
 const r=groups.horizon.results,f=p.flow,a=r.pf098;
 const list=["pf097","gamma","gamma_plain","zotero","margin11","margin","hypothesis","quote"].map(k=>{
   const b=r[k],t=p.contrasts.pf098[k];
   const span=t?.ci?.length===2?t.ci.map(x=>(x*100).toFixed(1)).join(" 至 "):"—";
   return ["",label05(k),num(b.exact),bad(b.miss),num(b.fail),num(t?.a),num(t?.b),span];
 });
 const v=p.contrasts.pf098.pf097;
 return sheet("round60","留出 60 篇论文","UNSEEN   /   SERIES 05",`
 <h2>换行和页眉改了，能多带走几条？</h2>
 <p class="lede">${sourceLink("https://github.com/chaojiang06/arXivEdits","arXivEdits")} 训练划分按同一顺序续取 60 篇，和前 273 篇不重合。${f.missing} 对文件缺失，${f.received-f.active} 对没有合格选区。${f.active} 对共 ${num(a.n)} 条。页渡 0.9.8 自动对上 ${num(a.exact)} 条，偏差 ${bad(a.miss)} 条，运行失败 ${num(a.fail)} 条。</p>
 ${line(["对照","对上","偏差","失败","仅页渡","仅对照","差值区间"],list,"dense compareStack")}
 <p class="caption">“仅”指只有一方对上。最后一列为 0.9.8 自动写对比例减去该对照的百分点，按整篇重采样 6,000 次取中间 95%。PDF Update、MarginCarry 和 Hypothesis 只建议位置。<a href="#compare" data-group="horizon">逐项查看</a>。</p>
 <h3>新版增减都算</h3>
 <p>两版同时对上 ${num(v.both)} 条，只有新版对上 ${num(v.a)} 条，只有旧版对上 ${num(v.b)} 条。${v.ci[0]<=0&&v.ci[1]>=0?"区间包含零，这组数据不能证明新版更强。":"单轮差值不能外推到其他文种。"}拆词须有完整单词和两侧原文佐证。页眉日期例外只用于能核实同篇的预印本。</p>
 <h3>哪些情况没有测到？</h3>
 <p>上游有机器和人工对齐。只收能在两版均独立核实的正例。原文删掉、多个去处分别看<a href="#manual-risk">整章对照</a>、<a href="#realrisk">读者笔记</a>。</p>`,"先锁版本再计分　·　取不到的论文不替换　·　每份输出单独读回")
}
