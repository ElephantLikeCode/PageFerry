// All print comparisons use two different exports per program. Both
// tasks reuse some PDFs. Never count them as independent articles.
const printData=JSON.parse(document.getElementById("printData").textContent);
const leaves=JSON.parse(document.getElementById("leafData").textContent);
const journalNames={
  leaf:["eLife · 普通高亮","72 篇新论文，3,833 条模拟高亮。每篇只比较两个版本。第一稿到第三稿、第二稿到第三稿、第一稿到第二稿各 24 篇。"],
  leafWords:["eLife · 单独划词","同一批论文，单独划出 669 个碰到换行的词。改动前后用同样的输入。接受全部首选时，有两处要分清原文和回复里的引用。"],
  leafInline:["eLife · 横线移到行内","两版都印有连字符。旧版在横线之后换行，新版把整个词印在一行。"],
  leafWrapped:["eLife · 横线移到行末","两版都印有连字符。旧版的词在一行内，新版从横线之后换行。"],
  leafChanges:["eLife · 改变断法","一版断开而另一版连写，或两版断点不同。只看这一类单词。"],
  leafSame:["eLife · 同处断行","两版在同一处断词。本组占比较大，另可查看其他印法的结果。"]
};
const sections={"?":"未识别","R":"审稿意见","A":"作者回复","T":"给作者的建议",".":"无"};
function sectionRecord(paper,i){
  const set=$("set").value;
  if(!Object.hasOwn(journalNames,set))return;
  const source=leaves.roles[set==="leaf"?"ordinary":"words"][paper.key];
  const n=paper.index[i];
  return {from:source.source[n],to:source.reference[n],first:source.trialAll[n],
    saved:source.trial[n],rank:source.rank[n]};
}
function displaySections(set,rows){
  const show=Object.hasOwn(journalNames,set);
  $("route").hidden=!show;
  if(!show)return;
  let refs=0,moved=0,forced=0,second=0;
  for(const paper of rows)for(const [i,t]of Array.from(paper.kinds).entries()){
    if(t!=="P"&&t!=="J")continue;
    const {from,to,first,saved,rank}=sectionRecord(paper,i);
    if(rank==="2")second++;
    if(from!=="R")continue;
    if(to==="A")refs++;
    if(saved==="A")moved++;
    if(first==="A")forced++;
  }
  $("crossings").textContent="只看目标明确的高亮。按原文找位置，有 "+refs+
    " 条会从审稿意见移进作者回复。回读页渡副本，自动迁移时有 "+moved+
    " 条这样跨区，接受全部首选时有 "+forced+" 条。";
  $("anotherPlace").textContent=(second?"这组有 "+second+" 条的第二个候选与文字参照吻合。":"")+
    "这是评分后按原页标题做的复查。批注是否仍然适用，留给读者判断。下载明细可查看章节。";
}

function paintTotals(suffix){
  let eligible=0,tooClose=0,n=0;
  const seen=[[0,0],[0,0]];
  const methods=["trial"+suffix,"gamma"+suffix];
  for(const [key,row]of Object.entries(leaves.fresh.words)){
    const picture=leaves.viewers[key];
    for(let i=0;i<row.kind.length;i++){
      const labels=["page","viewer"].map(field=>methods.map(name=>picture[field][name][i]));
      if(!methods.every(k=>row[k][i]==="=")){
        assert(labels.flat().every(code=>code==="."));
        continue;
      }
      eligible++;
      if(labels.flat().includes("?")){
        assert(labels.flat().every(code=>code==="?"));
        tooClose++;continue;
      }
      n++;
      labels.forEach((pair,j)=>pair.forEach((code,h)=>{
        assert(code==="+"||code==="-");
        if(code==="+")seen[j][h]++;
      }));
    }
  }
  assert(n===eligible-tooClose&&n>0);
  return {eligible,tooClose,n,seen};
}

function displayPaint(set,mode){
  const area=$("colourProof");
  area.hidden=set!=="leafWords";
  if(area.hidden)return;
  const all=mode==="forced";
  const {eligible,tooClose,n,seen}=paintTotals(all?"All":"");
  const action=all?"两边接受全部首选":"两边默认导出";
  $("comparePaint").textContent=action+"都逐字对齐的 "+eligible+" 条中，排除附近另有标记的 "+
    tooClose+" 条，用两款阅读器打开余下 "+n+" 条。下表是颜色延伸到别的字格的条数。";
  const table=$("paintRows");
  table.replaceChildren();
  for(const [i,title]of ["MuPDF","PDFium"].entries()){
    const tr=make("tr"),header=make("th",title);
    header.scope="row";
    tr.append(header,...seen[i].map(v=>make("td",v+" / "+n)));
    table.append(tr);
  }
  const change=$("otherPaint");
  change.href=all?"#leafWords/gamma":"#leafWords/forced";
  change.textContent=all?"换成两边默认导出":"换成两边接受全部首选";
}
const printSetNames={
  ...journalNames,
  shelf:["arXiv · 普通高亮","登记 48 篇 arXiv 论文，1 篇过大，1 篇有附件。46 篇完成测试，其中 45 篇有位置明确的高亮。"],
  shelfWords:["arXiv · 单独划词","同一批 arXiv 论文中，44 对版本有适用的词。共 835 条，分别检查两款工具导出的 PDF。单词和普通高亮分开编号。"],
  shelfInline:["横线从行末到行内","旧版在连字符后换行，新版在一行里印完整个词。两版都有横线。此处只统计 835 个单词中的这个子集。"],
  shelfWrapped:["横线从行内到行末","旧版把词印在一行，新版在连字符后换行。两版都有横线。与上一项的方向相反。"],
  shelfChanges:["断点移动或改为连写","一版连写，另一版有换行横线，或两版断点不同。只统计新论文中的这部分单词。"],
  shelfSame:["两版都在同处断词","两版都在行末同一个位置断词。这个子集通常比换了断点容易。"],
  sky:["arXiv 先导组 · 普通高亮","48 篇计算语言学与天体物理论文。1 篇的新版已撤回，另 47 对均进入普通高亮测试。此组参与过方法开发。"],
  skyWords:["arXiv 先导组 · 单词","同组 46 对版本有适用的词。包含一例先前两种 PDF 读法给出不同结果的连字。下方有局部对照。"],
  volume:["eLife 复测 · 普通高亮","72 对论文。第一至第二版、第二至第三版、第一至第三版各 24 对。含审稿意见和作者回复。"],
  volumeWords:["eLife 复测 · 单词","同组 71 对版本有适用的词，共 730 条。单词任务单独生成高亮并导出。"],
  venues:["ACL 复测 · 普通高亮","20 对会议论文修订稿。普通高亮取样包含原样文字、换行断词、改写和无法判断的条目。"],
  venueWords:["ACL 复测 · 单词","20 对会议论文中单独划出的 380 个词，含换行位置变化和保留连字符的例子。"]
};
const printNav=new Set(["leaf","shelf","sky","volume","venues"]);
const printPapers=(()=>{
  const last=imprintGroups(printData.shelf);
  const extra={shelf:last.ordinary,shelfWords:last.single,shelfInline:last.inline,
    shelfWrapped:last.wrapped,shelfChanges:last.changedBreak,shelfSame:last.sameBreak};
  const next=imprintGroups(leaves.fresh);
  Object.assign(extra,{leaf:next.ordinary,leafWords:next.single,leafInline:next.inline,
    leafWrapped:next.wrapped,leafChanges:next.changedBreak,leafSame:next.sameBreak});
  for(const [id,name,word] of [["sky","sky","skyWords"],["journal","volume","volumeWords"],
                                ["meetings","venues","venueWords"]]){
    const rows=imprintGroups(printData[id]);
    extra[name]=rows.ordinary;extra[word]=rows.single;
  }
  return extra;
})();

function compareDirections(set){
  const part=$("directions");
  const head=set.startsWith("leaf")?"leaf":"shelf";
  part.hidden=!set.startsWith(head)||set===head;
  if(part.hidden)return;
  const body=$("byDirection");
  body.replaceChildren();
  const cases=[[head+"Inline","移到行内"],[head+"Wrapped","移到行末"],
    [head+"Changes","改变断法"],[head+"Same","同处断行"]];
  const counts=t=>[t.exact,t.other+t.near_only,t.held].map(fmt).join(" / ");
  let n=0;
  for(const [tag,name]of cases){
    const {right:{primary:a},left:{primary:b}}=summary(printPapers[tag],"column","gamma");
    const tr=make("tr"),title=make("th"),link=make("a",name);
    n+=a.count;assert(!a.failed&&!b.failed&&a.count===b.count);
    title.scope="row";link.href="#"+tag+"/gamma";
    if(set===tag)link.setAttribute("aria-current","true");
    title.append(link);
    tr.append(title,make("td",counts(a)),make("td",counts(b)));
    body.append(tr);
  }
  assert(n===(head==="leaf"?669:835));
  $("takeWords").href="#"+head+"Words/forced";
  $("takeWords").textContent="所有 "+n+" 条都接受首选";
  $("reviewWords").href="#"+head+"Words/renew";
}
function displayPrinted(set,mode,totals){
  const study=Object.hasOwn(printSetNames,set);
  const oldSet=!study&&Object.hasOwn(imprints,set);
  const ordinary=printNav.has(set);
  $("logbook").hidden=!oldSet;
  $("ffProof").hidden=set!=="skyWords";
  $("reviewProof").hidden=set!=="breaks"&&(!study||ordinary);
  $("replyProof").hidden=!study||!ordinary;
  $("sheetLinks").hidden=!study;
  const written=$("written");
  written.hidden=!study;
  if(study){
    const [a,b]=methods;
    const rate=(key,t)=>{
      const wrong=t.near_only+t.other,n=t.exact+wrong;
      if(!n)return modeText(key)+"没有写入";
      return modeText(key)+"写入 "+fmt(n)+" 条，其中 "+fmt(wrong)+" 条有偏差（"+frac(wrong,n)+"）";
    };
    written.textContent="只看已写入且位置明确的高亮，"+rate(a,totals.right.primary)+"。"+
      rate(b,totals.left.primary)+"。";
    const alert=$("printCaption");
    alert.textContent=set.startsWith("leaf")?
      "独立测试 · 新版 Margins 对照上一版 Print。两版在抽取这一组论文前已经固定。":
      set.startsWith("shelf")?
      "前一轮独立测试 · Print 对照 Reports。两版在抽取此组前已经固定。":
      "开发复测 · 比较历史版本 Print 和 Reports，样本曾用于研究改动。";
    const links=$("quickCompare");
    links.replaceChildren();
    for(const [id,label]of [["gamma","默认导出"],["renew","页渡两版"],
       ["within","自动与全收"],["forced","两边全收"],["plain","仅无提醒"]]){
      const item=make("a",label);
      item.href="#"+set+"/"+id;
      if(id===mode)item.setAttribute("aria-current","true");
      links.append(item);
    }
  }
  compareDirections(set);
  displaySections(set,visible);
  displayPaint(set,mode);
}
