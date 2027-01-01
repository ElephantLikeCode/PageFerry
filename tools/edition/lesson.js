// Shared by the two readers. Translate the interface, never a user's PDF.
function langPair(zh,en){return document.documentElement.lang==="en"?en:zh}
function putLabel(id,zh,en){setText(id,langPair(zh,en))}
function refreshPrimer(){
  const a=!!files.A,b=!!files.B&&!readingOnly,any=a||b,ready=a&&(b||readingOnly);
  hide("browse",!!files.A||!!files.B);
  hide("lessonButton",any);
  if(any){
    putLabel("primerKind",readingOnly?"单份摘录":"迁移批注",readingOnly?"Extract notes":"Transfer annotations");
    putLabel("primerDuration",ready?"下一步":"选择文件",ready?"Next":"Choose files");
    if(ready&&readingOnly){
      putLabel("primerTitle","先看看摘出了什么","Review the extracted notes");
      putLabel("primerCopy","打开摘录，按页码检查批注、笔记和回复，再下载 Markdown。","Open the list, check the annotations and replies by page, then save a Markdown file.");
    }else if(ready){
      putLabel("primerTitle","先核对新旧顺序","Check the file order");
      putLabel("primerCopy","上面是带批注的旧版，下面是新版。打开校样后，选「带到新稿」才会把批注写进副本。也可以勾选自动迁移，再检查余下的批注。","Put the annotated original first. Open the proof and choose which marks to keep. You can also opt in to automatic selection, then review the rest.");
    }else if(a){
      putLabel("primerTitle","再选一份新版","Now choose the revision");
      putLabel("primerCopy","请选择同一篇文献修订后的 PDF。只有旧稿？切到「单份摘录」可以把笔记整理成一份文档。","Choose a revised PDF of the same work. If you only have the original, switch to Extract notes to save a reading list.");
    }else{
      putLabel("primerTitle","还需要带批注的旧版","Add the annotated original");
      putLabel("primerCopy","请在第一个位置放入你读过的 PDF，确认它包含要迁移的高亮或笔记。","Use the first row for the PDF containing your highlights or notes.");
    }
  }else if(readingOnly){
    putLabel("primerKind","摘录示例","Sample reading");
    putLabel("primerDuration","1 份 PDF","One PDF");
    putLabel("primerTitle","把笔记整理成文档","Turn notes into a reading list");
    putLabel("primerCopy","用内置样稿看看，摘录里怎样保留页码、原句和批注回复。","See how a sample PDF becomes a list of passages, comments and replies in page order.");
    putLabel("primerAction","试读一份样稿","Try an annotated PDF");
  }else{
    putLabel("primerKind","新手练习","Guided example");
    putLabel("primerDuration","3 步","3 steps");
    putLabel("primerTitle","试着迁移第一条高亮","Move your first highlight");
    putLabel("primerCopy","原文从 18 分钟改成了 12 分钟。附在高亮上的旧笔记，要不要一起改？","The wait changed from 18 to 12 minutes. Should the note on your highlight change too?");
    putLabel("primerAction","跟着示例做一遍","Start the walkthrough");
  }
}
function lessonElement(kind,txt,cls){
  const el=document.createElement(kind);
  if(txt!==undefined)el.textContent=txt;
  if(cls)el.className=cls;
  return el;
}
function showSentence(parent,label,loc,amount,changed){
  const row=lessonElement("div",undefined,"lessonLine");
  row.append(lessonElement("span",label));
  const words=lessonElement("blockquote");
  const content=loc.line,parts=[
    [loc.start,loc.end,"mark"],[amount.i,amount.end,changed?"ins":"b"]
  ].sort((p,q)=>p[0]-q[0]);
  let head=0;
  for(const [i,end,kind] of parts){
    words.append(content.slice(head,i),lessonElement(kind,content.slice(i,end)));
    head=end;
  }
  words.append(content.slice(head));
  row.append(words);
  parent.append(row);
}
async function startLesson(){
  if(project||lessonStarting||abort||files.A||files.B||exporting||$("demo").disabled)return;
  closeModal();
  if(readingOnly)chooseTask(false);
  lessonStarting=true;
  try{await citationDemo(true)}finally{lessonStarting=false}
  const book=project;
  if(!book)return;
  // Use a real, eligible note from this sample. A missing or changed fixture
  // falls back to the normal proof desk, never a fabricated transfer.
  const row=book.rows.find(r=>{
    const f=liveCitation(r,book);
    return f&&/^18\s*(?:分钟|min(?:utes)?)$/u.test(f.old.print)&&/^12\s*(?:分钟|min(?:utes)?)$/u.test(f.fresh.print)&&canReviseCitation(book,r,f);
  });
  if(!row){showProofDesk();return}
  const fact=liveCitation(row,book),original=row.body;
  const updated=original.slice(0,fact.tag.i)+fact.fresh.print+original.slice(fact.tag.end);
  const root=$("primer"),actions=$("lessonActions");
  let ended=false,job=null,version=0,chosenNote=original;
  function add(id,style,zh,en,fn){
    const el=lessonElement("button",langPair(zh,en),style);
    el.type="button";el.id=id;el.onclick=fn;actions.append(el);
    return el;
  }
  function valid(){return !ended&&book===project}
  async function end(){
    if(!valid())return;
    ended=true;version++;
    root.oncancel=root.onclose=$("lessonExit").onclick=null;
    root.close();
    if(job)await job.catch(()=>{});
    if(project===book){
      if(location.hash==="#guide")try{history.replaceState(null,"",location.pathname+location.search)}catch{}
      await backHome();
      $("lessonButton").focus({preventScroll:true});
    }
  }
  function draw(n){
    if(!valid())return;
    const rev=++version;
    actions.replaceChildren();
    setText("lessonCount",n+" / 3");
    setText("lessonState","");
    root.querySelectorAll(".lessonTrack span").forEach((el,i)=>el.classList.toggle("on",i<n));
    const excerpts=$("lessonExamples"),memo=$("lessonMemo");
    excerpts.replaceChildren();memo.replaceChildren();
    if(n<3)showSentence(excerpts,langPair("旧稿","Original"),fact.x,fact.old,false);
    if(n>1)showSentence(excerpts,langPair(n===3?"副本":"新稿",n===3?"Copy":"Revision"),fact.y,fact.fresh,true);
    memo.append(lessonElement("span",n===3?langPair("副本里的笔记","Note in your copy"):langPair("旧稿里附的笔记","Original note")),
                lessonElement("p",n===3?chosenNote:original));
    if(n===1){
      putLabel("lessonHeading","先选一条高亮","Choose a highlight");
      putLabel("lessonCaption","黄色部分是你在旧稿里画的高亮。下方是你附的笔记。我们只练习这一条。","Yellow shows what you highlighted. The note below belongs to that phrase. We’ll move just this one mark.");
      add("lessonNext","primary","选这条，对照新版","Compare this highlight",()=>draw(2));
    }else if(n===2){
      putLabel("lessonHeading","笔记还要写 18 分钟吗？","Keep 18 minutes in the note?");
      putLabel("lessonCaption","高亮的位置没变，但新版把 18 分钟改成了 12 分钟。请选择副本里的笔记写法。","The highlighted words still match. The wait is now 12 minutes. Choose which value to keep in the copy.");
      add("lessonBack","quiet","上一步","Back",()=>draw(1));
      add("lessonKeep","soft","保留 18 分钟","Keep 18 minutes",()=>{chosenNote=original;draw(3)});
      add("lessonUpdate","primary","改成 12 分钟","Use 12 minutes",()=>{chosenNote=updated;draw(3)});
    }else{
      putLabel("lessonHeading","保存带高亮的新稿","Save the highlighted revision");
      if(chosenNote===original)putLabel("lessonCaption","你保留了旧笔记。它引用的是旧稿的 18 分钟，和副本里的 12 分钟不同。","You kept the original note. Its 18 minutes refer to the earlier draft. The revision says 12 minutes.");
      else putLabel("lessonCaption","你只改了副本里的笔记，旧稿保留原样。打开下载的 PDF，点击高亮就能查看笔记。","Only the note in the copy changes. Open the downloaded PDF and select the highlight to read it.");
      const back=add("lessonBack","quiet","上一步","Back",()=>draw(2));
      const save=add("lessonSave","primary","下载练习 PDF","Download practice PDF",()=>{});
      back.disabled=save.disabled=true;
      putLabel("lessonState","正在写入并重新打开副本核对…","Writing and reopening the copy to check it…");
      // Keep the sample and the live ledger separate. The same writer and
      // read-back checks are used as for files opened from disk.
      const selection={...book,rows:book.rows.map(r=>({...r,action:r===row?"keep":"skip",
        body:r===row?chosenNote:r.body,byRule:false}))};
      job=writeCopy(selection,()=>{});
      job.then(bytes=>{
        if(!valid()||version!==rev)return;
        back.disabled=save.disabled=false;
        putLabel("lessonState","已回读核对 1 条高亮和笔记。","Verified one highlight and its note in the saved copy.");
        save.onclick=()=>{
          saveBlob(bytes,"application/pdf",langPair("页渡-第一条高亮.pdf","PageFerry-first-highlight.pdf"));
          putLabel("lessonState","已请求下载。请用支持批注的 PDF 阅读器点击黄色高亮。","Download requested. Select the yellow highlight in a PDF reader that supports annotations.");
          if(!$("lessonDone")){
            back.remove();save.className="soft";
            putLabel("lessonSave","再次下载","Download again");
            add("lessonDone","primary","试试自己的 PDF","Use my own PDFs",end);
          }
        };
      }).catch(e=>{
        if(!valid()||version!==rev)return;
        setText("lessonState",reportError(e));back.disabled=false;save.remove();
      });
    }
    if(!root.open)root.showModal();
    $("lessonHeading").focus({preventScroll:true});
    root.scrollTop=0;
  }
  $("lessonExit").onclick=end;
  root.oncancel=e=>{e.preventDefault();void end()};
  root.onclose=end;
  draw(1);
}
$("primer").addEventListener("keydown",e=>e.stopPropagation());
$("lessonButton").onclick=()=>readingOnly?openExample(false):startLesson();
if(location.hash==="#guide")window.addEventListener("load",startLesson,{once:true});
window.addEventListener("hashchange",()=>{if(location.hash==="#guide")void startLesson()});
refreshPrimer();
