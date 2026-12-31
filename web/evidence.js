// Display only. Counts, comparison cells and paired differences are
// computed from the anonymous packet by the compiled MoonBit study.
const $ = id => document.getElementById(id);
const packet=JSON.parse($("records").textContent);
const imprints={...printPapers,...imprintGroups(JSON.parse($("imprints").textContent))};
const size=group=>packet.papers.filter(p=>p.set===group).length;
const fresh=size("external")+size("late"),more=size("referees")+size("findings");
const retest=397+size("journal")+fresh,priorCount=retest+more,conference=size("proceedings"),exposed=priorCount+conference;
const elife=size("reports"),acl=size("editions"),recent=elife+acl,total=exposed+recent;
const newest=packet.latest;
const extraStudies=readerGroups(archivePapers("overall"),newest,packet.revision,packet.splits);
const missing=Object.keys(packet.revision.arms.fw.missing).length;
const sets={
  ...printSetNames,
  ordinary:["普通批注 · 早期 72 对","上一次独立测试在 72 篇 eLife 论文上，分别取第一至第三版、第二至第三版和第一至第二版各 24 对。选区由程序生成，和单词任务分开统计。"],
  single:["单独划词 · 800 条","同批 72 篇论文中，71 篇有合适的单词。只划词本身，不向两边扩选。各类印法分层取样。下列四组都来自这 800 条。"],
  inline:["单词 · 横线移到行内","旧版的连字符在行末，新版移到行内。两版都印有横线。只划这个词，少圈一个字形也算偏差。"],
  wrapped:["单词 · 横线移到行末","旧版写在一行，新版在连字符后换行。两版都印有横线。和上一组的换行方向相反。"],
  changedBreak:["单词 · 断点或拼法改变","一版有换行横线，另一版连写，或两版换行位置不同。和两版都保留同一处横线的情形分开。"],
  sameBreak:["单词 · 两版在同处断行","两版都在同一个行末横线后换行。这些词的迁移通常比换了断点容易。"],
  current:["历史总览 · "+extraStudies.current.length.toLocaleString("en-US")+" 对","连字符与页码调整前的记录。每篇论文只选一对版本。包含开发中研究过的论文，和部分历史样本有重叠。"],
  currentWords:["总览中的换行断词","这里仅列需要拼合行末断词才能确定目标的条目。对照方式可切换为「页渡自动写入与接受全部首选」。选区对齐也要核对原批注的意思。"],
  insideWords:["断词 · 选区内的连字符","选区本身的字符有差异，去掉行末连字符后才能对齐。两端的标点、大写和数字仍可能改变原意。"],
  contextWords:["断词 · 选区文字相同","两版划线的文字相同。拼合换行处才找到唯一位置，有时是因为附近断词，有时是另一段相同原句的印法不同。"],
  workshops:["小型会议与研讨会 · 27 对","从 2023 至 2025 年的 11 个 ACL 文集中取全部合格的第一、二版。锁定阅读器后测试。"],
  annual:["2026 年修订 · "+extraStudies.annual.length+" 对","从 ACL Anthology 的五个文集中预选 72 对。"+missing+" 对因文件大小限制没有进入测试，未补抽。"],
  later:["第一稿到第四稿 · 19 对","在 eLife 中排除已测论文后，取符合大小限制的全部 19 对。修订次数多，明确目标占比较小。"],
  distance:["跨版复验 · 48 对","在 48 篇 eLife 论文中，从第一稿直接迁到第三稿。用同一批模拟高亮比较两款工具。锁定阅读器后才运行。"],
  distanceWords:["跨版中的两处断词","这批论文只有两条明确目标需要拼合换行的单词。样本太小，不能据此估计一般表现。"],
  repair:["修正字形后重测 · "+recent+" 对","复测原来 "+recent+" 对论文。新版只改变一条结果，fi 和 ff 等相连的字母可能共用一个字形。修复参考了这次失误。"],
  extension:["前版复验 · "+recent+" 对","先固定算法，再用 "+elife+" 对 eLife 和 "+acl+" 对 ACL 论文测试。"+(158-recent?158-recent+" 对未能配对，未补样。":"")],
  extensionWords:["前版复验中的断词","高亮里有单词在行末断开。必须拼合断词才能确定新版中的位置。"],
  reports:["eLife · "+elife+" 对","新抽取的 "+elife+" 篇 eLife 论文，各取两个版本。部分文章含作者回复，可能重复正文。"],
  reportWords:["eLife 中的断词","只看新一批 eLife 中必须拼合行末断词的高亮。"],
  editions:["ACL · "+acl+" 对","选自 ACL Anthology 另 12 个文集的勘误配对。两版差异可能很小。"],
  editionWords:["ACL 中的断词","只看 12 个新文集中必须拼合行末断词的高亮。"],
  exposed:["此前 "+exposed+" 对论文","开发与回归样本。部分失误已用于调整断词、相似段落和公式字形的判定。"],
  exposedWords:["此前 "+exposed+" 对中的断词","这些材料曾用于分析错例，请分开看新论文。"],
  proceedings:["上次复验 · "+conference+" 对","ACL Anthology 的 8 个会议目录，原清单 98 对。"+
    (conference===98?"全部通过文件校验。":(98-conference)+" 对未通过文件校验，未补换。")+"两款工具读取同一批高亮，使用同一套标准核对导出的副本。"],
  conferenceWords:["上次复验中的断词","只看这批论文中需要拼合换行断词的高亮。全收模拟接受每条首选，未检查笔记是否仍适用。"],
  prior:["前 "+priorCount+" 对论文","本轮参考过这批论文里的问题。可以切换到段落调整前后，单独看新增与回退。"],
  priorWords:["前 "+priorCount+" 对中的断词","断词开发与回归样本，包含早期失误。请另看新论文中的断词。"],
  follow:["此前复验 · "+more+" 对","锁定上一轮自动写入规则后，另取 72 对带评审材料的 eLife 论文和 91 对 Findings 论文。"+
    (more===163?"两组均完整取得。":(163-more)+" 对没能纳入，未补换。")+"两款工具使用相同文件。上轮首选调整参考过这组 eLife 结果。该次排序另用 Findings 复验。"],
  referees:["复验 · eLife "+size("referees")+" 对","在原定顺序中接着取 72 对，检查同一句话出现在评审意见和作者回复中的情况。"],
  findingWords:["上轮排序复验中的断词","来自 Findings。先锁定首选位置的调整，再生成模拟高亮和参照。请区分自动写入和模拟接受全部首选。"],
  retestWords:["开发与回归中的 418 条断词","取自前 550 对论文，含用于开发的难例。未见样本另列在新论文中。"],
  allWords:["总览中的断词","汇总所有论文中必须拼合换行断词才能核定目标的高亮。含开发样本。"],
  findings:["上轮排序 · Findings "+size("findings")+" 对","ACL Anthology 的 2023 和 2025 年 Findings 目录中，包含两次不同修订记录且未撤回的论文共 91 篇。逐份核对原始文件校验值。"],
  followWords:["自动规则复验中的断词","只有合并行末断词后才能确定位置的高亮。左右文字或所属章节有差异时，即使找到了原句也可能留待核对。"],
  retest:["开发与回归 · "+retest+" 对","前 550 对包含用来研究断词、重复引文和数学符号的样本，不能代替独立复验。"],
  blind:["上轮复验 · "+fresh+" 对","先固定上轮阅读器，再检查两组论文。本轮参考过这些结果。按原定顺序选取 48 对 eLife 论文和 82 对 arXiv 预印本，"+(130-fresh)+" 对未能取得，未补换。"],
  external:["上轮 · eLife "+size("external")+" 对","这组论文附有公开评审材料。评审意见可能在作者回复中再出现，同一句话有时能对应两页。"],
  late:["上轮 · arXiv "+size("late")+" 对","在 arXivEdits 数据中继续按顺序选取 82 对预印本，保留下载失败的记录。对比初稿和第二版。"],
  freshWords:["上轮复验中的换行断词","仅统计上轮复验中必须拼合行末断词才能确定位置的高亮。两版都有的固定连字符另做测试。"],
  overall:["前版总览 · "+total+" 对论文","汇总 "+(103+size("findings")+conference+acl)+" 对 ACL 论文、"+(294+size("late"))+" 对 arXiv 预印本和 "+(size("journal")+size("external")+size("referees")+elife)+" 对 eLife 论文。含开发样本。其他分组与总览有交集，不能重复计数。"],
  journal:["开发样本 · eLife 24 对","根据这组论文里一处重复的审稿意见，增加了两处候选间的对照。其余两批 eLife 论文与这批没有重复。"],
  combined:["前 397 对论文","103 对 ACL 论文和 294 对预印本。可对照申报时的阅读器。包括开发时见过的论文。"],
  next:["公式修复复验 · 63 对","上轮固定阅读器后选取 64 对预印本，1 对下载失败。其余 63 对曾用于开发本轮修复。"],
  spelling:["前 397 对中的换行断词","去除换行造成的连字符后才能对应的高亮。正文里的固定连字符单独检查。"],
  ink:["公式与连字符 · 1,259 条","在用过的 334 对论文中重新划线，272 对有符合条件的位置。刻意多选大符号、刻度和带连字符的词。这批只用来找问题，不计入总览。"],
  raised:["公式末尾 · 275 条","选区结尾是起笔位置偏高的数学符号。有些字体会把求和号的中心标在实际笔画上方。"],
  kept:["有连字符的词 · 948 条","两版都带连字符，一版在行内，另一版在行末。需要区分 power-law 和因换行产生的连字符。"],
  scale:["图表刻度等 · 24 条","文字的排版高度远小于字形的实际高度。样本很少，不能据此推算图表的普遍表现。"],
  inside:["行内大符号 · 12 条","划线延伸到数学符号后方。这组仅有少数能确定目标的例子。"],
  independent:["断词复验 · 95 对预印本","锁定自动迁移规则后，分两次选取各 48 对论文，1 对下载失败。这里检验断词更新。后续调整首选位置时已经见过这批结果。"],
  breaks:["原来待核对的九处断词","从原来的 32 对论文中挑出申报时没自动写入的九条。另两条断词当时已写准。本组用于查错，不能用它估计一般论文的表现。"],
  complete:["前 270 对新论文","共 167 对预印本和 103 对学术会议论文。包含开发用例，未计入申报时的样本、重复取样和人工反例。"],
  transfer:["边界复验 · 64 对预印本","沿用原框的早期更新在这批没有改变高亮框。这批暴露的一处公式漏选用于开发后续修复。"],
  expanded:["汇总 · 334 对新论文","汇总前 270 对和边界复验的 64 对。包含开发用例。各分组与这里有交集，不能重复相加。"],
  joined:["需合并断词 · 276 条","只有将行末断开的词连起来才找到唯一参照的条目。取自 334 对新论文，含已看过的开发样本。和申报时的九处断词无重复。"],
  ends:["新版含行末连字符","目标高亮中至少有一个印在行末的连字符。可能是换行产生的，也可能原来就有。按批注计数，和下方分组有交集。"],
  retained:["两版都保留连字符","两版均完整选中相同的字母、连字符和后续字母，至少一版在一行内完整印出。本组含排版换行的子集。"],
  relocated:["连字符位置跨行变化","两版选中相同的带连字符词段，一版在行内，另一版在连字符后换行。只检验选区，不判断词义。样本很小。"],
  incoming:["新版在原有连字符处换行","旧版在同一行印出的带连字符词段，新版在该连字符处换行。这几条都包含在上一组里。"],
  older:["较早论文 · 57 对","锁定首选排序后，另取 2020 至 2023 年的 5 对 CCL 及 52 对 ACL、EMNLP 论文。包含中英文，会议名称不能用来判定论文语言。"],
  further:["第二次复验 · 48 对","继续按预设顺序选取 48 对预印本，逐页建立索引。曾尝试用更长的段落放宽自动迁移条件，在本组没有增加写准的条数。"],
  replication:["第一次复验 · 47 对","锁定断词更新后再处理 48 对预选论文。1 对下载失败，没有替换。其余 47 对中有 21 对需要逐页重建文字索引。"],
  new:["首批新论文 · 165 对","包含 46 对 ACL 论文和三批各 32、40、47 对预印本。前 118 对已用于开发，最后 47 对独立检验了断词更新。"],
  acl:["ACL 论文 · 46 对","本轮首次加入的修订论文。含 7 对逐页重建索引和 1 对放宽文件大小限制后取得的论文。"],
  preprint:["预印本 · 32 对","按预设顺序选取 arXivEdits 中的论文，比较第 1 和第 2 版。含 15 对逐页重建索引的论文。"],
  held:["中期复验 · 40 对预印本","断词初版在这组上没有多写准。看过结果后，才增加页码和坐标检查，因此这组仅对断词初版独立。"],
  fifth:["申报时的样本 · 32 对","原有样本中有 11 条与换行断词有关。后续开发使用了这些例子。"],
  edges:["专测断词附近 · 76 对","复用前两批中的 76 对论文，专挑断词周边划线。另 2 对没有合适位置。本组不计入新增论文数。"],
  checks:["断词与页码检查 · 79 例","人工构造的 22 例可以写入，另 57 例应暂停。案例含数字变动、重复段落、不同章节和页码中断。"],
  history:["更早的测试 · 83 对","旧版漏掉了两条高亮中的不可见排版控制符。选择调整高亮边界前后，可检查原记录与修复结果。"],
  priorChecks:["早期检查 · 87 例","包括一条有争议的旧样例和修正版。两者保留原编号和各自的预期，不能视作完全独立。"]
};
const modes={
  renew:["column","priorWord"],renewAll:["columnAll","priorWordAll"],
  gamma:["column","gamma"],base:["column","base"],forced:["columnAll","gammaAll"],
  placement:["column","margin"],selection:["columnAll","marginAll"],
  paragraph:["margin","pages"],adjustment:["marginAll","pagesAll"],
  change:["column","peer"],accepted:["proofAll","peerAll"],choices:["pagesAll","proofAll"],
  edition:["peer","anchor"],published:["column","lift"],
  update:["anchor","lift"],amendment:["anchor","draft"],archive:["lift","base"],
  within:["column","columnAll"],plain:["column","gammaPlain"],earlier:["reader","base"],priorAll:["columnAll","baseAll"],
  order:["rankAll","finalAll"],geometry:["lift","rank"]
};
const names={priorWord:"调整前 · 自动",priorWordAll:"调整前 · 全收",base:"页渡 · 申报时",lift:"公式修复前",rank:"边界调整前",gamma:"Gamma · 默认",finalAll:"排序前 · 全收",
  column:"页渡 · 自动",columnAll:"页渡 · 全收",margin:"上版 · 自动",marginAll:"上版 · 全收",
  pages:"段落调整前 · 自动",pagesAll:"段落调整前 · 全收",
  proof:"上一轮排序前 · 自动",proofAll:"上一轮排序前 · 全收",peer:"审稿版 · 自动",peerAll:"审稿版 · 全收",
  anchor:"符号初版",anchorAll:"符号初版 · 全收",draft:"符号试验版",
  rankAll:"排序后 · 全收",liftAll:"公式修复前 · 全收",baseAll:"申报时 · 全收",gammaAll:"Gamma · 全收",gammaPlain:"Gamma · 无提醒",reader:"页渡 · 断词初版"};
const edits={F:"共用字形已补齐",R:"栏宽未通过",S:"核对行末与拼写",Q:"按连续原文定位",A:"核对相邻文字和字形",M:"其他调整"};
const marginReasons={D:"两侧段落一致",B:"选区下沿",M:"其他范围调整"};
const reposition={G:"找回缺失范围",C:"收回多选文字",E:"补齐缺失文字",O:"原句与两侧相符",D:"正文公式编号"};
const changesSince={T:"从编号标题核对到原句",A:"公式末尾符号",I:"找回整段引文",L:"按原换行重排",M:"其他变化"};
const upgrades={S:"符号边界",Q:"重复引文",N:"核对页首编号",M:"其他变化"};
const effects={W:"断词前后文",H:"保留连字符",I:"核对字形",R:"留给读者核对",M:"其他边界变化"};
const gammaAlerts={P:"无提醒",R:"近似",C:"另有建议",L:"未找到"};
const marks={P:"原样文字",J:"换行断词",E:"文字改写",U:"目标未知",V:"应暂停"};
const label={h:"仅少行末连字符¹",H:"仅少行末连字符","~":"有偏差¹",x:"有偏差","+":"已写，未定","=":"逐字对齐",".":"未写入","#":"导出失败","?":"已写，未定","!":"越过保护",
  P:"少覆盖¹",E:"多覆盖¹",S:"位置偏移¹",p:"少覆盖",e:"多覆盖",s:"位置偏移",d:"位置分离",
  w:"不同页",b:"空选区",i:"坐标无效",r:"写入多次"};
const words={
  "fd04/0021":["infor-↵mation","informa-↵tion","断开的位置变了，附近标题也有改动。"],
  "fd04/0028":["enhance-↵ment","enhancement","另一版有完整词，两版有相同词干和另一种词形，前后各 144 个字符也吻合。"],
  "fd15/0016":["opportu-↵nities","opportunities","前文少了 For example，需核对举例的范围。"],
  "fd15/0019":["political","po-↵litical","后文有 than 和 over 等变化，需核对上下文。"],
  "fd16/0007":["fea-↵tures","features"],
  "fd19/0026":["gen-↵erated","generated"],
  "fd27/0025":["estimation","estima-↵tion"],
  "fd28/0029":["assessed","as-↵sessed"],
  "fd28/0032":["processing","process-↵ing"]
};
const assert=condition=>{if(!condition)throw Error("Inconsistent evidence")};
const fmt=n=>n.toLocaleString("en-US"),frac=(n,t)=>t?(100*n/t).toFixed(2)+"%":"—";
const serial=i=>String(i+1).padStart(4,"0");
const make=(tag,s,cls)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(s!=null)el.textContent=s;
  return el;
};
const modeText=s=>names[s].replace(" · "," ");
let api,visible=[],methods=[],paperList=[];
function subset(set){
  if(Object.hasOwn(imprints,set))return imprints[set];
  if(Object.hasOwn(extraStudies,set))return extraStudies[set];
  if(set==="distance")return newest.papers.map(p=>readerPaper(p));
  if(set==="repair")return subset("extension").map(p=>readerPaper(p,newest.changes));
  if(set==="distanceWords")return hyphenPapers(subset("distance"),"joined");
  if(Object.hasOwn(inkArms,set))return inkPapers(subset("ink"),set);
  if(set==="extensionWords")return hyphenPapers(subset("extension"),"joined");
  if(set==="exposedWords")return hyphenPapers(subset("exposed"),"joined");
  if(set==="editionWords")return hyphenPapers(subset("editions"),"joined");
  if(set==="reportWords")return hyphenPapers(subset("reports"),"joined");
  if(set==="conferenceWords")return hyphenPapers(subset("proceedings"),"joined");
  if(set==="priorWords")return hyphenPapers(subset("prior"),"joined");
  if(set==="findingWords")return hyphenPapers(subset("findings"),"joined");
  if(set==="retestWords")return hyphenPapers(subset("retest"),"joined");
  if(set==="allWords")return hyphenPapers(subset("overall"),"joined");
  if(set==="followWords")return hyphenPapers(subset("follow"),"joined");
  if(set==="freshWords")return hyphenPapers(subset("blind"),"joined");
  if(set==="spelling")return hyphenPapers(subset("combined"),"joined");
  if(Object.hasOwn(hyphenArms,set))return hyphenPapers(subset("expanded"),set);
  if(set==="breaks"){
    return packet.papers.filter(p=>p.set==="fifth").flatMap(p=>{
      const index=Array.from(p.kinds,(_,i)=>i).filter(i=>p.kinds[i]==="J"&&p.base[i]===".");
      if(!index.length)return [];
      const item={key:p.key,index};
      for(const [k,t]of Object.entries(p))if(k==="kinds"||Object.hasOwn(names,k))item[k]=index.map(i=>t[i]).join("");
      return [item];
    });
  }
  return archivePapers(set);
}
function archivePapers(set){
  const groups={new:["acl","preprint","held","replication"],checks:["breakChecks","topChecks"],
    independent:["replication","further"],complete:["acl","preprint","held","replication","further","older"]};
  groups.expanded=[...groups.complete,"transfer"];
  groups.combined=[...groups.expanded,"next"];
  groups.blind=["external","late"];
  groups.retest=[...groups.combined,"journal",...groups.blind];
  groups.follow=["referees","findings"];
  groups.prior=[...groups.retest,...groups.follow];
  groups.extension=["reports","editions"];
  groups.exposed=[...groups.prior,"proceedings"];
  groups.overall=[...groups.exposed,...groups.extension];
  return packet.papers.filter(p=>(groups[set]??[set]).includes(p.set));
}
const opinion={other:"另有落点",same:"支持原参照",insufficient:"信息不足",shared:"位置难辨",close:"两处接近"};
function perspective(p,i){
  if(p.form)return {type:imprintFlags[p.form[i]]};
  if(p.imprint||p.kinds[i]!=="J")return;
  const table=packet.splits.entries[p.key]??packet.eleven.entries[p.key];
  const q=table?.find(([n])=>n===(p.index?.[i]??i)+1);
  if(q)return {type:q[1]==="inside"?"选区断词":"选文相同",remark:opinion[q[2]]};
}
function rowsOf(p){
  return Array.from(p.kinds,(k,i)=>({
    number:serial(p.index?.[i]??i),kind:k,a:p[methods[0]][i],b:p[methods[1]][i],
    endDash:!!p.endDash?.includes(i+1),moved:p.moved?.find(([n])=>n===i+1)?.[1],paint:p.paint?.includes(i+1),
    latest:p.columnChanges?.find(([n])=>n===i+1)?.[1],
    revised:p.marginChanges?.find(([n])=>n===i+1)?.[1],
    adjusted:p.reordered?.find(([n])=>n===i+1)?.[1],
    change:p.proofChanges?.find(([n])=>n===i+1)?.[1],
    shared:(p.together?.findIndex(list=>list.includes(i+1))??-1)+1,
    effect:p.effect?.find(([n])=>n===i+1)?.[1],upgrade:p.upgrades?.find(([n])=>n===i+1)?.[1]
  }));
}
function summary(rows,a,b){
  const book=api.newComparison();
  for(const p of rows)assert(api.comparePaper(book,p.key,p.kinds,p[b],p[a],p.witness?.[b]??"-",p.witness?.[a]??"-"));
  return JSON.parse(api.comparisonReport(book));
}
function renderBars(m,s){
  const {primary:t}=s,el=$("numbers"),title=make("div",null,"stats");
  title.append(make("strong",names[m]),make("span",frac(t.exact,t.count),"score"),
    make("span",fmt(t.exact)+" / "+fmt(t.count)+" 条","ratio"));
  const bar=make("div",null,"bar"),captions=make("div",null,"counts");
  bar.setAttribute("aria-hidden","true");
  const values=[["good",t.exact,"逐字对齐"],["off",t.near_only+t.other,"有偏差"],
    ["held",t.held,"未写入"],["failed",t.failed,"导出失败"]];
  for(const [cls,n,word] of values){
    if(cls==="failed"&&!n)continue;
    const stripe=make("i",null,cls);
    stripe.style.width=(100*n/t.count)+"%";
    bar.append(stripe);
    const select=n>0&&cls!=="good";
    const count=make(select?"button":"span",null,cls);
    count.append(make("b",fmt(n)),word);
    if(select){
      count.type="button";
      count.setAttribute("aria-label","逐项查看"+modeText(m)+"的 "+fmt(n)+" 条"+word+"结果");
      count.dataset.method=m;
      count.onclick=checked(()=>{
        const i=methods.indexOf(m);
        assert(i!==-1);
        inspect={i,cls,word,n};
        $("diff").checked=false;
        refreshPapers();
        $("paper").focus({preventScroll:true});
        $("paperTitle").scrollIntoView({block:"start"});
      });
    }
    captions.append(count);
  }
  el.append(title,bar,captions);
}
function extras(data){
  const {right:r,left:l,joint:j}=data;
  const el=$("extras");el.replaceChildren();
  const guards=r.veto.count;
  $("other").hidden=!guards&&!r.unknown.count&&!r.editorial.count;
  $("otherTitle").textContent=guards?"应当暂停的样例":"另看改写和无法判定的位置";
  if(guards){
    el.append(make("p","这 "+guards+" 个样例都有理由暂停。即使能找到完全相同的文字，也应留给读者核对。"));
  }else if(r.unknown.count||r.editorial.count){
    el.append(make("p","这两类不计入上面的对齐率。文字改写后，即使位置相同，原有笔记也可能不再适用。没有可靠目标的高亮只统计写入量。"));
  }
  for(const [i,s,w]of [[0,r,j.right_witness],[1,l,j.left_witness]]){
    const p=make("p");p.append(make("b",modeText(methods[i])+"　"));
    if(guards){
      p.append("暂停 "+s.veto.held+" 例，写入 "+s.veto.bypassed+" 例。",
        s.veto.failed?"另有 "+s.veto.failed+" 例导出失败。":"");
    }else{
      const count=s.editorial.count-s.editorial.failed-s.editorial.held;
      if(s.editorial.count)p.append("改写处写入 "+fmt(count)+" / "+fmt(s.editorial.count)+" 条。");
      if(s.unknown.count)p.append("目标未知处写入 "+fmt(s.unknown.placed_unknown)+" / "+fmt(s.unknown.count)+" 条。");
      if(s.unknown.count&&w.untested===0)p.append("其中 "+fmt(w.agreed)+" 条有另一套文字索引支持，"+
        fmt(w.conflicts)+" 条与其冲突，"+fmt(w.unresolved)+" 条仍无结论。");
      const missing=s.unknown.failed+s.editorial.failed;
      if(missing)p.append("这两类中 "+missing+" 条导出失败。");
    }
    el.append(p);
  }
  if(r.unknown.count&&(!j.right_witness.untested||!j.left_witness.untested)){
    el.append(make("p","另一套索引只提供位置线索。同名段落、页眉和公式可能产生歧义，旁证不能替代人工判断。"));
  }
}
function showWords(){
  const wrap=$("wordList");wrap.replaceChildren();
  for(const p of visible){
    for(const [i,v]of rowsOf(p).entries()){
      const ref=p.key+"/"+v.number,[a,b,cue]=words[ref];
      const line=make("div",null,"word"),pair=make("span");
      for(const text of [a,b]){
        const [first,last]=text.split("-↵");pair.append(first);
        if(last)pair.append(make("em","-↵"),last);
        if(text===a)pair.append("　→　");
      }
      pair.lang="en";
      const ok=p.column[i]==="=";
      const type=perspective(p,i).type;
      line.append(make("code",ref),pair,make("b",type+"　"+(ok?"自动写准":"仍待核对"),ok?"":"warn"));
      if(cue)line.append(make("small",cue));
      wrap.append(line);
    }
  }
  assert(wrap.childElementCount===9);
}
let inspect;
function include(p,i){
  if(!inspect)return !$("diff").checked||p[methods[0]][i]!==p[methods[1]][i];
  if(!"PJ".includes(p.kinds[i]))return false;
  const v=p[methods[inspect.i]][i];
  return inspect.cls==="held"?v===".":inspect.cls==="failed"?v==="#":v!=="="&&v!=="."&&v!=="#";
}
function showNotes(){
  const paper=paperList.find(p=>p.key===$("paper").value),tbody=$("notes").tBodies[0];
  tbody.replaceChildren();$("empty").hidden=!!paper;$("notes").hidden=!paper;
  $("paper").disabled=!paper;
  $("papersNote").textContent=(paperList.length+" 个编号可选。¹ 表示同页字符重合 F1 达到 0.90，仍有偏差。下载包含整组记录。");
  if(!paper)return;
  for(const [i,{number,kind,a,b,endDash,moved,paint,effect,upgrade,change,shared,adjusted,revised,latest}] of rowsOf(paper).entries()){
    if(!include(paper,i))continue;
    const extra=perspective(paper,i),alert=gammaAlerts[paper.alerts?.[i]];
    const tr=make("tr");
    const type=extra?extra.type+(extra.remark==="另有落点"?"（参照有分歧）":""):marks[kind];
    const origin=sectionRecord(paper,i);
    const crossing=origin?.from==="R"&&origin.to==="A"&&"PJ".includes(kind);
    tr.append(make("td",number),make("td",type+(crossing?"（文字参照在回复里）":"")));
    for(const [i,x] of [a,b].entries()){
      const good=x==="="&&kind!=="E",problem=!"=.?+".includes(x);
      const text=methods[i]==="gamma"&&alert&&alert!=="无提醒"?label[x]+"（"+alert+"）":
        methods[i]==="gamma"&&endDash&&!paper.imprint?label[x]+"（仅行末连字符）":
        /^column/.test(methods[i])&&latest?label[x]+"（"+edits[latest]+"）":
        /^(?:column|margin)/.test(methods[i])&&revised?label[x]+"（"+marginReasons[revised]+"）":
        ["columnAll","marginAll","pagesAll"].includes(methods[i])&&adjusted?label[x]+"（"+reposition[adjusted]+"）":
        /^(?:pages|proof|margin|column)/.test(methods[i])&&change?label[x]+"（"+changesSince[change]+"）":
        methods[i]==="column"&&shared?label[x]+"（同页核对 "+shared+"）":
        ["rankAll","liftAll","anchorAll","peerAll","proofAll","pagesAll","marginAll","columnAll"].includes(methods[i])&&moved?label[x]+"（原第 "+moved+" 处）":
        methods[i]==="peer"&&upgrade?label[x]+"（"+upgrades[upgrade]+"）":
        methods[i]==="anchor"&&effect?label[x]+"（"+effects[effect]+"）":
        methods[i]==="lift"&&paint?label[x]+"（沿用原框）":label[x];
      tr.append(make("td",text,good?"okay":problem?"flag":""));
    }
    tbody.append(tr);
  }
}
function refreshPapers(){
  const prev=$("paper").value;
  $("limited").hidden=!inspect;
  $("diff").closest("label").hidden=!!inspect;
  if(inspect){
    let total=0;
    paperList=visible.filter(p=>{
      const before=total;
      for(let i=0;i<p.kinds.length;i++)if(include(p,i))total++;
      return total>before;
    });
    assert(total===inspect.n);
    $("showing").textContent=modeText(methods[inspect.i])+"，"+inspect.word+"的 "+fmt(total)+" 条";
  }else paperList=visible.filter(p=>!$("diff").checked||p[methods[0]]!==p[methods[1]]);
  $("paper").replaceChildren(...paperList.map(p=>new Option(p.key+"  ·  "+p.kinds.length+" 条",p.key)));
  if(paperList.some(p=>p.key===prev))$("paper").value=prev;
  showNotes();
}
function download(){
  const lines=[["编号","批注","类型",...methods.map(modeText),"Gamma 默认仅少行末连字符","页渡新首选的原序号","页渡沿用原框","符号初版变化","复用论文编号","上轮变化","断词与公式变化","同页核对组","上版首选调整","段落与下沿调整","断词与落点调整","断词细分","保留连字符的独立复查"]];
  const recent=visible[0]?.imprint;
  if(recent)lines[0].push("Gamma 初始提示");
  if(Object.hasOwn(journalNames,$("set").value))lines[0].push("旧稿所在区","对照目标区","页渡自动所在区","页渡全收所在区","对照位置在候选中的序号");
  for(const p of visible)for(const [i,x] of rowsOf(p).entries()){
    const extra=perspective(p,i);
    lines.push([p.key,x.number,marks[x.kind],label[x.a],label[x.b],
    x.endDash?"是":"",x.moved??"",x.paint?"是":"",effects[x.effect]??"",p.parent??"",upgrades[x.upgrade]??"",changesSince[x.change]??"",x.shared||"",reposition[x.adjusted]??"",marginReasons[x.revised]??"",edits[x.latest]??"",
      extra?.type??"",extra?.remark??""]);
    if(recent)lines.at(-1).push(gammaAlerts[p.alerts[i]]);
    const info=sectionRecord(p,i);
    if(info)lines.at(-1).push(...[info.from,info.to,info.saved,info.first].map(t=>sections[t]),
      info.rank==="."?"":info.rank==="0"?"未命中":info.rank);
  }
  const csv=lines.map(r=>r.join(",")).join("\r\n");
  const file=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
  const link=make("a");link.href=file;link.download="PageFerry-"+$("set").value+"-"+$("mode").value+".csv";
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(file),60000);
}
// These are groups that could be opened for a shared decision. None
// of the notes counts as accepted merely because a group was offered.
function reviewInfo(papers,methods){
  const groups=papers.filter(p=>p.together?.length);
  const show=groups.length&&methods.some(m=>/^column/.test(m));
  $("jointReview").hidden=!show;
  if(!show)return;
  let count=0,n=0,known=0,exact=0;
  for(const p of groups){
    count+=p.together.length;
    for(const i of p.together.flat()){
      n++;
      assert(p.column[i-1]===".");
      if("PJ".includes(p.kinds[i-1])){
        known++;
        if(p.columnAll[i-1]==="=")exact++;
      }
    }
  }
  $("jointIntro").textContent=fmt(n)+" 条待核对的批注可分 "+fmt(count)+" 组查看";
  $("jointResults").textContent="这 "+groups.length+" 对论文里，同页批注可以一起看、分别勾选。"+
    (known?"模拟接受首选位置后，"+known+" 条有明确目标的批注中 "+exact+" 条逐字对齐。":"")+
    (n>known?"另有 "+(n-known)+" 条没有明确目标。":"")+"这些条目都没有自动写入。";
}
function render(){
  inspect=undefined;
  const [requested,method]=location.hash.slice(1).split("/");
  const source=requested==="source";
  $("generalControls").hidden=$("about").hidden=source;
  $("sourceStudy").hidden=true;
  if(source){
    $("results").hidden=true;
    for(const link of document.querySelectorAll("nav a")){
      if(link.hash==="#source")link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
    }
    return sourceView(method);
  }
  const set=Object.hasOwn(sets,requested)?requested:"leaf";
  const latest=Object.hasOwn(imprints,set);
  $("set").value=set;visible=subset(set);assert(visible.length>0);
  const topic=Object.hasOwn(printSetNames,set)?printNav.has(set)?"leaf":"leafWords":set;
  for(const link of document.querySelectorAll("nav a")){
    if(link.hash==="#"+topic)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  }
  for(const option of $("mode").options){
    option.hidden=option.disabled=!visible.every(p=>modes[option.value].every(k=>typeof p[k]==="string"));
  }
  const permitted=Array.from($("mode").options).filter(o=>!o.disabled).map(o=>o.value);
  const renew=["leafWords","shelfWords","skyWords","venueWords","volumeWords","single","inline","wrapped","changedBreak","sameBreak"];
  const natural=renew.includes(set)?"renew":["breaks","fifth","checks","history","priorChecks","combined"].includes(set)?"base":
    set==="ink"||Object.hasOwn(inkArms,set)?"published":
    set==="next"||set==="journal"?"edition":
    set==="exposedWords"||set==="conferenceWords"||set==="allWords"||set==="priorWords"?"within":
    set==="retestWords"||set==="findingWords"?"choices":
    set==="freshWords"?"accepted":
    set==="held"?"earlier":set==="independent"?"base":set==="transfer"?"geometry":"gamma";
  const mode=permitted.includes(method)?method:natural;
  $("mode").value=mode;methods=modes[mode];const [a,b]=methods;
  $("about").textContent=sets[set][1];
  const data=summary(visible,a,b);
  const {right:r,left:l,joint:j}=data;
  const n=r.primary.count,d=r.difference;
  assert(n>0&&n===l.primary.count);
  $("resultTitle").textContent=r.veto.count?"可以写入的样例":"有明确目标的高亮";
  $("scope").textContent=fmt(n)+" 条，来自 "+j.papers_with_target+(r.veto.count?" 个样例。":" 对论文。")+
    (r.joined.count?"其中 "+fmt(r.joined.count)+" 条涉及换行断词。":"");
  $("numbers").replaceChildren();
  renderBars(a,r);renderBars(b,l);
  $("papersCount").hidden=!!r.veto.count||j.papers_with_target<2||set==="breaks";
  $("papersCount").textContent="按论文看，"+modeText(a)+"有 "+j.right_complete+" 对的明确目标全部对齐，"+
    j.right_off+" 对出现偏差。"+modeText(b)+"分别为 "+j.left_complete+" 对和 "+j.left_off+" 对。只漏写、没有偏差的论文不计入这两项。";
  const failed=r.primary.failed+l.primary.failed;
  $("failureKey").hidden=!failed;
  const near=r.primary.near_only+l.primary.near_only;
  $("detail").textContent="逐字对齐要求页码、覆盖字符及其顺序完全一致。";
  $("passage").hidden=!near;
  if(near){
    const proximity=(m,t)=>{
      const covered=t.exact+t.near_only;
      return modeText(m)+" "+fmt(covered)+" 条（"+frac(covered,t.count)+"）";
    };
    $("proximity").textContent=proximity(a,r.primary)+"，"+proximity(b,l.primary)+"。";
  }
  const omitted=visible.reduce((n,p)=>n+(p.endDash?.length??0),0);
  const changes=visible.reduce((n,p)=>n+(p.moved?.length??0),0);
  const paint=visible.reduce((n,p)=>n+(p.paint?.length??0),0);
  const adjusted=visible.reduce((n,p)=>n+(p.reordered?.length??0),0);
  const position=mode==="placement"||mode==="selection";
  const current=mode==="paragraph"||mode==="adjustment";
  const revised=visible.reduce((n,p)=>n+(p.marginChanges?.length??0),0);
  const revision=mode==="renew"||mode==="renewAll";
  $("boundary").hidden=!revision&&!position&&!current&&mode!=="choices"&&(mode!=="gamma"||!omitted)&&mode!=="order"&&mode!=="geometry";
  $("boundary").textContent=revision?
    "逐篇比较有明确位置的高亮，"+d.ahead+" 篇写准得更多，"+d.behind+" 篇更少，"+d.tied+" 篇相同。没有明确目标的论文不参与这项比较。":
    position?
    "先按栏宽核对断行，再按连续原文和字形核对落点。同一批高亮中，"+d.ahead+" 对论文的逐字对齐数增加，"+d.behind+" 对减少，"+d.tied+" 对不变。":
    current?
    "段落核对和高亮下沿调整共影响 "+revised+" 条记录，含目标不明和仅首选结果改变的条目。":
    mode==="choices"?
    "本组有 "+adjusted+" 条高亮新增或调整了首选位置，含无法判定的条目。所有原有选项都保留，自动写入没有改变。":
    mode==="geometry"?
    "本组有 "+paint+" 条高亮沿用了原框。位置和是否写入的决定保持不变。重新打开副本后，明确目标中有 "+(d.gained+d.lost)+" 条的逐字对齐结果改变。":
    mode==="order"?
    "本组有 "+changes+" 条待核对的高亮换了首选位置，含无法判定的条目。原候选仍然保留，自动写入没有变化。":
    "Gamma 的 "+fmt(l.primary.near_only+l.primary.other)+" 条偏差中，"+fmt(omitted)+" 条只少了一个行末连字符。定位原段落时，这类结果通常仍有用。";
  $("paired").textContent=mode==="base"||mode==="archive"?
    "与申报时相比，多写准 "+fmt(d.gained)+" 条，原先写准而现在未对齐的有 "+fmt(d.lost)+" 条。":
    ["renew","renewAll","geometry","order","update","amendment","edition","published","change","accepted","choices","paragraph","adjustment","placement","selection"].includes(mode)?
    "调整后有 "+fmt(d.gained)+" 条新对齐，"+fmt(d.lost)+" 条失去对齐。":
    "仅 "+modeText(a)+" 对齐 "+fmt(d.gained)+" 条，仅 "+modeText(b)+" 对齐 "+fmt(d.lost)+" 条。";
  const warnings=[];
  if(["current","currentWords","insideWords","contextWords"].includes(set))warnings.push("总览包含开发用例。查看在未见论文上的表现，可选 2026 年修订、第一稿到第三稿或第一稿到第四稿。");
  if((mode==="choices"||methods.includes("pagesAll"))&&["referees","follow","followWords","retestWords","allWords","overall"].includes(set))warnings.push("本组含调整首选时见过的样例。新排序另用 Findings 验证。");
  if(position&&!["reports","editions","extension","extensionWords","reportWords","editionWords"].includes(set))warnings.push("含分析过的样例。对比前版请选前版复验。");
  if(mode==="plain")warnings.push("无提醒项根据 Gamma 的提示标记筛选，并非另一份独立导出的 PDF。");
  if(methods.some(m=>m.endsWith("All")))warnings.push("“全收”是模拟接受所有首选位置后导出的结果。实际使用时，仍需核对改写和重复段落。");
  if(failed)warnings.push("有 "+failed+" 条明确目标所在的整份全收副本导出失败，原记录保留。自动副本单独补测。");
  $("warning").textContent=warnings.join(" ");$("warning").hidden=!warnings.length;
  extras(data);
  const contested=visible.flatMap(p=>Array.from(p.kinds,(_,i)=>
    perspective(p,i)?.remark==="另有落点"?p.key+"/"+serial(p.index?.[i]??i):"").filter(Boolean));
  $("otherPlace").hidden=!contested.length;
  $("otherCases").textContent=contested.join("、")+" 有另一处也吻合。保留连字符的独立复查与原参照选了不同位置。表中仍按原参照计分。";
  displayPrinted(set,mode,data);
  $("slipExample").hidden=latest||set==="breaks"||!r.joined.count||!!contested.length;
  $("example").hidden=!!contested.length||!["reports","blind","external","journal","overall","referees","follow","retest","current","later"].includes(set);
  reviewInfo(visible,methods);
  const assist=["distance","repair"].includes(set);
  $("humanReview").hidden=!assist;
  if(assist){
    const take=newest.assisted.filter(([k])=>visible.some(p=>p.key===k));
    const tally=action=>take.filter(([,,kind])=>kind===action).length;
    $("humanIntro").textContent="如果全选首选位置，仍有 "+take.length+" 条需要改。";
    $("humanScope").textContent="已知目标后，在手机和电脑布局中分别重做。"+
      [["second","改选第二处"],["query","重新查找旧选区"],["band","手动核对同页范围"]].
        filter(([k])=>tally(k)).map(([k,t])=>tally(k)+" 条"+t).join("，")+
      "。导出后均逐字对齐。这只检验手动操作，未计入上方成绩。";
  }
  $("breakSection").hidden=set!=="breaks";
  if(set==="breaks")showWords();
  $("toolA").textContent=names[a];$("toolB").textContent=names[b];
  $("diff").checked=["renew","renewAll","order","geometry","edition","change","accepted","choices","paragraph","adjustment","placement","selection"].includes(mode)&&visible.some(p=>p[a]!==p[b]);refreshPapers();
  $("results").hidden=false;
}
function checked(fn){
  return ()=>{try{fn()}catch(error){$("results").hidden=$("sourceStudy").hidden=true;$("error").hidden=false;throw error}};
}
async function start(){
  if(location.protocol==="file:"){
    for(const link of document.querySelectorAll("header a"))link.href="PageFerry-Folio.html";
    $("sourceTry").href="PageFerry-Folio.html#chapters";
    $("humanReview").querySelector("a").href="PageFerry-Folio.html#reply";
    $("example").querySelector("a").href="PageFerry-Folio.html#reply";
    $("jointReview").querySelector("a").href="PageFerry-Folio.html#together";
    $("otherPlace").querySelector("a").href="PageFerry-Folio.html#panels";
    $("reviewProof").querySelector("a").href="PageFerry-Folio.html#proofs";
    $("replyProof").querySelector("a").href="PageFerry-Folio.html#letters";
    $("logbook").querySelector("a").href="PageFerry-Folio.html#logbook";
    $("slipExample").querySelector("a").href="PageFerry-Folio.html#slips";
  }
  const code=Uint8Array.from(atob("%%MOONBIT%%"),c=>c.charCodeAt(0));
  const module=await new Response(new Blob([code]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  const href=URL.createObjectURL(new Blob([module],{type:"text/javascript"}));
  try{api=await import(href)}finally{URL.revokeObjectURL(href)}
  const group=name=>{const row=make("optgroup");row.label=name;return row};
  const independent=group("本轮 · eLife 独立测试"),arxiv=group("上一轮 · arXiv 独立测试"),study=group("开发复测");
  const recent=group("前一次独立测试"),archive=group("历史复验与反例");
  for(const [id,[title]]of Object.entries(sets)){
    const options=id.startsWith("leaf")?independent:id.startsWith("shelf")?arxiv:Object.hasOwn(printSetNames,id)?study:
      Object.hasOwn(imprints,id)?recent:archive;
    options.append(new Option(title,id));
  }
  $("set").append(independent,arxiv,study,recent,archive);
  $("set").onchange=()=>{location.hash=$("set").value};
  $("mode").onchange=()=>{location.hash=$("set").value+"/"+$("mode").value};
  $("paper").onchange=checked(showNotes);
  $("resetRows").onclick=checked(()=>{
    inspect=undefined;
    refreshPapers();
    $("paper").focus();
  });
  $("diff").onchange=checked(refreshPapers);
  $("save").onclick=download;
  window.addEventListener("hashchange",checked(render));
  render();
}
start().catch(error=>{$("results").hidden=$("sourceStudy").hidden=true;$("error").hidden=false;console.error(error)});
