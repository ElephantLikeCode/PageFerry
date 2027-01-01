// Keep the full collection available without making the reader pick from it at launch.
function indexSamples(){
  const all=$("otherSamples"), items=new Map();
  putLabel("modalHeading","示例库","Examples");
  for(const link of all.children)items.set(link.dataset.exercise,link);
  function create(id,zh,en,a,b,run){
    const el=lessonElement("button");el.type="button";el.dataset.exercise=id;
    el.append(lessonElement("strong",langPair(zh,en)),lessonElement("span",langPair(a,b)));
    el.onclick=()=>{if(!files.A&&!files.B&&!abort&&!project){closeModal();run()}};
    items.set(id,el);
  }
  create("lesson","新手练习 · 3 步","Your first highlight · 3 steps",
    "只处理一条高亮，选好笔记，下载练习副本。","Choose the note to keep and save your first annotated copy.",startLesson);
  create("citationDemo","核对笔记","Numbers in notes",
    "笔记写的是 18 分钟，新稿里是 12 分钟。试着自己处理三条高亮。","Review three highlights. One note says 18 minutes, but the new draft says 12.",()=>citationDemo(true));
  create("slipsDemo","行末断词","Hyphenation",
    "英文单词断在两行，看看哪些高亮还能保留。","A word breaks across lines. Check the highlight boundaries.",()=>$("slipsDemo").click());
  create("batchDemo","批量核对","Large batch",
    "一次处理 360 条批注，先看自动选入的，再抽查。","Try 360 annotations, then spot-check the automatic selections.",()=>$("batchDemo").click());
  create("extract","单份摘录","Extract notes",
    "用一份样稿把笔记和回复导出为 Markdown。","Save the notes and replies in one PDF as Markdown.",()=>{chooseTask(true);void openExample(false)});
  // Each exercise belongs in one place. A named task is easier to find than a paper title.
  const groups=[
    ["入门","First steps","lesson","citationDemo","reviewerPractice","extract"],
    ["原文改动","Text changes","paperDemo","shoreExample","deskDemo","tideExample","mapExample"],
    ["重复内容","Repeated text","riverPractice","replyDemo","reviewExample","panelsDemo","pierExample","jarExample","letterExample","chapterExample"],
    ["排版与手写","Layout & ink","slipsDemo","passageDemo","formulaDemo","inkDemo","harbourExample"],
    ["多条批注","Groups","pageExample","batchDemo","demo","logbookExample"]
  ];
  // Browsing and closing the library keeps your current task unchanged.
  all.addEventListener("click",event=>{
    const item=event.target.closest("button[data-exercise]");
    if(readingOnly&&item&&item.dataset.exercise!=="extract")chooseTask(false);
  },true);
  const nav=lessonElement("div");nav.id="shelfNav";nav.setAttribute("role","group");
  nav.setAttribute("aria-label",langPair("练习类别","Exercise type"));
  all.before(nav);
  const note=lessonElement("p",langPair("示例均为虚构。选择一项，直接在本机打开。","Examples use fictional documents. Some contain Chinese source material."),"shelfNote");
  nav.before(note);
  function select(index){
    Array.from(nav.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
    all.replaceChildren(...groups[index].slice(2).map(id=>items.get(id)).filter(Boolean));
    $("modalContent").scrollTop=0;
  }
  groups.forEach(([zh,en],i)=>{
    const btn=lessonElement("button",langPair(zh,en));
    btn.type="button";btn.setAttribute("aria-controls","otherSamples");
    btn.onclick=()=>select(i);nav.append(btn);
  });
  select(0);nav.firstChild.focus({preventScroll:true});
}
function openShelf(){
  if(files.A||files.B||project||abort||exporting)return;
  $("moreSamples").click();
}
$("browse").onclick=openShelf;
if(location.hash==="#samples")window.addEventListener("load",openShelf,{once:true});
window.addEventListener("hashchange",()=>{if(location.hash==="#samples")openShelf()});

function showQuickHelp(){
  const zh=[
    ["怎样使用页渡？",""],
    ["1　准备文件","迁移批注需要同一文献的两个版本。先选带高亮的旧版，再选修订版。若只有一个 PDF，切换到「单份摘录」，按页导出笔记和回复。"],
    ["2　核对位置和笔记","先看划了哪段，再看附带的笔记是否仍然成立。虚线框只是候选位置。原句没变，附近的数字也可能变了。提醒只覆盖部分写法，请核实单位和原意。"],
    ["3　决定哪些写进副本","保留原笔记，或先试改再确认。「跳过这条」只把它留在旧稿。副本保留原署名。最后点「另存新稿 PDF」，打开文件抽查高亮。"],
    ["批注很多时","选完两份 PDF 可勾选自动迁移，再抽查已选条目。校样下方若出现「核对匹配项」，可先看高亮、页码和笔记，取消不确定的条目再选入。关闭页面前保存副本或进度。"],
    ["没有读到批注？","请先确认能在阅读器里单独点选批注。若标记已经压成图片，可尝试在两份版式相同的文件上分离笔迹。扫描件和复杂排版请逐页核对。"],
    ["本机处理","文件、笔记和处理进度留在此浏览器。没有云端副本。可在 GitHub 查看源码及离线版。"]
  ];
  const en=[
    ["Using PageFerry",""],
    ["1　Choose the files","Start with the annotated PDF, then choose a revision of the same work. With one PDF, use Extract notes to save notes and replies in page order."],
    ["2　Read the passage and the note","Check the marked words and the note attached to them. A dotted outline is a proposed location. Numbers nearby can change even when the words match. Alerts cover only some formats. Check units and meaning."],
    ["3　Decide what goes in the copy","Keep adds this annotation to the revision. Skip leaves it in the original only. Editing changes the copy and retains the byline. Save the PDF and spot-check the highlights."],
    ["Many annotations?","You can turn on automatic selection after choosing both PDFs. Spot-check the results. If a match review is available, check the passages and deselect any you want to revisit. Save a copy or your progress before leaving."],
    ["Missing annotations?","First see whether your PDF reader lets you select a mark. Flattened ink may be separable if the layout is identical. Check scans and complex layouts page by page."],
    ["Local processing","Your PDFs, notes and review progress stay in the browser. There is no cloud backup. Source code and an offline edition are on GitHub."]
  ];
  const [heading,...copy]=langPair(zh,en);
  const options=[[langPair("第三方许可","Notices"),openNotices,"quiet","helpNotices"]];
  if(!files.A&&!files.B&&!project&&!abort){
    options.push([langPair("跟着示例做一遍","Try the walkthrough"),startLesson,"soft","helpLesson"]);
  }
  options.push([langPair("知道了","Done"),closeModal,"primary"]);
  modal(heading[0],'<div class="guide" id="starterGuide"></div>',options,"howto");
  const section=$("starterGuide");
  for(const [title,content] of copy)section.append(lessonElement("h3",title),lessonElement("p",content));
  if(!files.A&&!files.B&&!project&&!abort){
    const row=lessonElement("p",undefined,"downloadExamples");
    for(const [t,k] of [["旧版样稿","old"],["新版样稿","new"]]){
      const btn=lessonElement("button",langPair("下载"+t,k==="old"?"Original sample PDF":"Revised sample PDF"),"textLink");
      btn.id=k==="old"?"exampleOld":"exampleNew";btn.type="button";
      btn.onclick=()=>{
        const f=practiceFiles()[k==="old"?0:1];
        saveBlob(f,"application/pdf",f.name);
      };
      row.append(btn);
    }
    section.append(row);
  }
}
async function openNotices(){
  try{
    const bytes=await resource("terms");
    const content=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
    $("noticeText").textContent=content;
    $("saveNotice").onclick=()=>saveBlob(bytes,"text/plain;charset=utf-8","PageFerry-LICENSES.txt");
    $("notices").showModal();
    $("noticeText").scrollTop=0;
  }catch(e){toast(reportError(e))}
}
$("notices").addEventListener("keydown",e=>e.stopPropagation());
$("noticeExit").onclick=()=>$("notices").close();
$("licenseLink").onclick=openNotices;
