// All print comparisons use two different exports per program. Both
// tasks reuse some PDFs. Never count them as independent articles.
const printData=JSON.parse(document.getElementById("printData").textContent);
const printSetNames={
  shelf:["新论文 · 普通高亮","登记 48 篇 arXiv 论文，1 篇过大，1 篇有附件。46 篇完成测试，其中 45 篇有位置明确的高亮。"],
  shelfWords:["新论文 · 单独划词","同一批 arXiv 论文中，44 对版本有适用的词。共 835 条，分别检查两款工具导出的 PDF。单词和普通高亮分开编号。"],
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
const printNav=new Set(["shelf","sky","volume","venues"]);
const printPapers=(()=>{
  const last=imprintGroups(printData.shelf);
  const extra={shelf:last.ordinary,shelfWords:last.single,shelfInline:last.inline,
    shelfWrapped:last.wrapped,shelfChanges:last.changedBreak,shelfSame:last.sameBreak};
  for(const [id,name,word] of [["sky","sky","skyWords"],["journal","volume","volumeWords"],
                                ["meetings","venues","venueWords"]]){
    const rows=imprintGroups(printData[id]);
    extra[name]=rows.ordinary;extra[word]=rows.single;
  }
  return extra;
})();

function compareDirections(set){
  const part=$("directions");
  part.hidden=!set.startsWith("shelf")||set==="shelf";
  if(part.hidden)return;
  const body=$("byDirection");
  body.replaceChildren();
  const cases=[["shelfInline","移到行内"],["shelfWrapped","移到行末"],
    ["shelfChanges","改变断法"],["shelfSame","同处断行"]];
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
  assert(n===835);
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
    alert.textContent=set.startsWith("shelf")?
      "独立测试 · 先固定迁移规则，再测试这批论文。":
      "开发复测 · 这批论文用于研究新版，另有独立测试。";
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
}
