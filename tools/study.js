// Only the published, fictional exercise gets editorial explanations.
// No file name, annotation text or excerpt supplied by a reader selects the exercise.
const studyPapers = new WeakSet(), studyNotes = new WeakMap();
let studyLayout = location.hash==="#margin" ? "margin" : "pair";
async function openReadingStudy(fromButton=false) {
  if (!fromButton && !["#study","#margin"].includes(location.hash)) return;
  if (readingOnly || abort || project || files.A || files.B || $("demo").disabled) return;
  $("demo").disabled=$("paperDemo").disabled=true;
  try {
    const [first,last]=__SHORT_PAPER__.map((src,i)=>new File([from64(src)],i?"潮位观测 · 修订稿.pdf":"潮位观测 · 初稿.pdf",{type:"application/pdf"}));
    studyPapers.add(first);
    await begin(first,last,true);
  } catch(error) {
    formError(reportError(error));
  } finally {
    $("demo").disabled=$("paperDemo").disabled=false;
  }
}
for(const event of ["load","hashchange"])window.addEventListener(event,()=>openReadingStudy());

function editionText(tag,cls,copy){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=copy;
  return el;
}
function readingLayouts(article,heading){
  const control=editionText("div","readingLayouts","");
  control.setAttribute("role","group");
  control.setAttribute("aria-label","对读排版");
  function choose(which){
    studyLayout=which;article.dataset.setting=which;
    for(const el of control.children)el.setAttribute("aria-pressed",String(el.dataset.layout===which));
  }
  for(const [which,copy]of [["pair","并排"],["margin","旁注"]]){
    const el=editionText("button","",copy);
    el.type="button";el.dataset.layout=which;
    const alt=editionText("span","narrowName",which==="pair"?"先看原文":"先读笔记");
    el.replaceChildren(editionText("span","wideName",copy),alt);
    el.title=which==="pair"?"把新旧原句放在一起":"上下对照，在页边读旧笔记";
    el.onclick=()=>choose(which);
    control.append(el);
  }
  choose(studyLayout);
  const line=editionText("div","readingOverline","");
  line.append(editionText("span","", "批注 "+String(rowAt().index+1).padStart(2,"0")+"　/　"+kindTitle(rowAt())),control);
  heading.before(line);
}
function describeReading(row){
  const root=$("focus"),sheet=root.querySelector(".deskPage");
  if(!sheet)return;
  const note=sheet.querySelector(".readerNotes > .note .noteMain");
  const by=note?.querySelector(".noteName");
  if(by&&row.type!=="Drawing"){
    if(!studyNotes.has(row))studyNotes.set(row,row.body);
    const copy=studyNotes.get(row)!==row.body?"已编辑的笔记":row.body?"旧稿笔记":"旧稿标记";
    by.replaceChildren(editionText("span","noteOrigin",copy));
    if(row.author){
      const author=editionText("bdi","",row.author);
      by.append(editionText("small","byline", "批注人 "),author);
    }
    if(!row.body&&row.type==="Highlight") {
      const empty=note.querySelector(".noNote");if(empty)empty.textContent="只有高亮，未附文字。";
    }
  }
  const canTransfer=!project.readOnly&&!project.b.signed&&!project.b.outputUnavailable&&row.status!=="unsupported"&&!row.readerHold&&!row.readerLocked;
  const textual=!!row.from&&!row.strokes&&!row.patch&&!row.onPaper&&!visualMark(row)&&row.type==="Highlight";
  if(!textual)return;
  const where=chosen(row);
  if(canTransfer){
    const keep=$("keep"),skip=$("skip"),info=$("decision").querySelector(":scope > span");
    const name=row.body||row.replies?.length?"高亮和笔记":"高亮";
    if(keep && (row.reason!=="duplicate"||row.manual)){
      keep.lastChild.textContent="带到新版";
      keep.title="选入副本，导出时添加"+name+"。原文件不变。";
    }
    if(skip){skip.lastChild.textContent="不带这条";skip.title="这条只留在旧稿，可撤销。"}
    if(info && where){
      info.textContent=row.action==="keep"?name+"已选入副本，原文件不变。":row.action==="skip"?"这条只留在旧稿。":name+"要带到新版吗？导出时另存副本。";
    }
  }
  const head=sheet.querySelector(".readLabel"),papers=sheet.querySelector(".papers");
  if(!head||!papers||!textOnly||!where||!canTransfer)return;
  const old=papers.querySelector(".old .excerpt"),fresh=papers.querySelector(".new .excerpt");
  if(!old||!fresh)return;
  const isStudy=project.isDemo&&studyPapers.has(project.a.file)&&row.choices[row.chosen]?.evidence!=="manual"&&project.rows.length===2;
  // A manually picked alternative may show just the selected text. Where
  // that exact range is present we can still draw the marker, independently
  // of the changed words inside it. Never infer an omitted suffix or prefix.
  for(const [el,book,span] of [[old,project.a,row.from],[fresh,project.b,where]]){
    if(el.querySelector("u,br,button")||span.tail||span.pin||span.parts||span.patch)continue;
    const quote=clipText(book,span).trim();
    if(quote&&el.textContent.trim()===quote){
      const underline=document.createElement("u");
      underline.append(...el.childNodes);el.append(underline);
      if(isStudy&&row.manual&&row.index===1){
        const page=book.pages[span.page],text=page.raw;
        const off=page.offsets[span.start],end=page.offsets[span.end];
        const left=text.slice(text.lastIndexOf("\n",off-1)+1,off),right=text.slice(end).split("\n")[0];
        if(left.length<80&&right.length<30&&left.startsWith("The difference was ")){
          el.prepend(document.createTextNode(left));el.append(document.createTextNode(right));
        }
      }
    }
  }
  const windows=[old,fresh].every((el,i)=>{
    const selection=el.querySelectorAll("u");
    const simplify=s=>s.replace(/\s+/gu," ").trim();
    return selection.length===1&&simplify(selection[0].textContent)===simplify(clipText(i?project.b:project.a,i?where:row.from));
  });
  sheet.classList.add("editionDesk");
  readingLayouts(sheet,head);
  sheet.style.setProperty("--margin-line",String(Array.from(sheet.children).filter(node=>!node.hidden).indexOf(papers)+1));
  const kind=head.querySelector("h2+span");
  if(kind&&!row.action&&kind.textContent===kindTitle(row))kind.hidden=true;
  if(windows){
    sheet.classList.add("selectedText");
    for(const [el,copy]of [[old,"原高亮"],[fresh,row.action==="keep"?"已选高亮":row.action==="skip"?"未选位置":"高亮预览"]]){
      const top=el.parentElement.querySelector(".paperTop");
      if(top)top.append(editionText("small","positionKey",copy));
    }
    const advice=sheet.querySelector(".explain > p");
    if(advice){
      const revised=advice.textContent
       .replace("下划线是标记范围，底色是改动。","黄色是高亮范围。删除线和下划线标出原文改动。")
       .replace("下划线是原标记，蓝底是新增文字。","黄色是高亮范围，蓝色下划线表示新增文字。")
       .replace("下划线内是选区，旁边的文字仅供核对。","黄色是高亮范围，旁边的文字供核对。");
      if(advice.textContent!==revised)advice.textContent=revised;
    }
  }
  if(!isStudy)return;
  sheet.classList.add("readingExercise");
  if(row.index===0 && !row.manual){
    for(const el of [old,fresh]){
      const m=el.querySelector("mark"),trail=m?.nextSibling;
      if(trail?.nodeType===Node.TEXT_NODE)trail.textContent=trail.textContent.replace(/^ mm\./u,"\u00a0mm.");
    }
  }
  const lead=head.querySelector("h2"),explain=sheet.querySelector(".explain p");
  if(!lead||!explain)return;
  const amount=row.index===0;
  const word=clipText(project.b,where).trim();
  const simple=word==="significant after adjustment";
  if(amount && word==="median error"){
    lead.textContent="高亮没变，数值变了";
    explain.textContent="原来的高亮在 median error（误差中位数）上。变的是后面的测量值。";
  } else if(!amount&&(simple||word==="not significant after adjustment")){
    lead.textContent="从「显著」改为「不显著」";
    explain.textContent="新版在高亮前加了 not，改变了句意。"+(simple?"现在只标原来的短语。":"现在把 not 也标出来了。");
    const buttons=sheet.querySelectorAll(".refine button[data-alt]");
    for(const el of buttons){
      const alt=row.choices[+el.dataset.alt],words=clipText(project.b,alt.to).trim();
      const label=el.querySelector("span");if(!label)continue;
      if(words==="significant after adjustment")label.textContent="只标原短语";
      if(words==="not significant after adjustment")label.textContent="把 not 也标上";
      el.title=words;
    }
    if(buttons.length===2){
      const h=sheet.querySelector(".refine h3");
      if(h)h.prepend(editionText("span","extentTitle","新版高亮范围"));
      if($("seePlaces"))$("seePlaces").textContent="比较范围";
    }
  }
  const desc=sheet.querySelector(".explain");
  if(desc)desc.classList.add("exerciseGuide");
  const summary=$("decision").querySelector(":scope > span");
  if(summary && !row.action)summary.textContent=(row.body?"把这处高亮和笔记带到新版第 ":"把这处高亮带到新版第 ")+(where.page+1)+" 页吗？正文不会改变。";
}
