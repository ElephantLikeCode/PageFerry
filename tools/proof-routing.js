// Proof and close reading use one project and the same undo history. Never
// recognise the fictional study by an uploaded file's name or its words.
let openProofDesk=null;
function hasProof(book){
  return !!(book?.a?.doc && book.b?.doc && book.rows?.length);
}
function showProofDesk(){
  if(!hasProof(project)||$("leafWindow")||$("modal").open||abort||exporting)return;
  closeSide();
  if(isLeaf(project))paperLeaf();
  else openProofDesk=makePersonalSheet(project);
}
function readWithLayout(layout,index=active){
  if(!project)return;
  studyLayout=layout;
  if(!project.rows[index]||!matchesMode(project.rows[index])){resetSearch();mode="all"}
  setView("text");
  navigate(index);
  $("focus").querySelector('[data-layout="'+layout+'"]')?.focus({preventScroll:true});
}
function linkProofButton(control){
  if(!hasProof(project)||control.querySelector("#leafReopen"))return;
  const button=editionText("button","","校样");
  button.id="leafReopen";button.type="button";button.dataset.layout="leaf";
  button.title="按页查看并选择批注";button.setAttribute("aria-pressed","false");
  button.onclick=showProofDesk;
  control.prepend(button);
}
// Comparisons involving drawings, multiple possible targets, or an empty
// destination still need a route back to the proof.
function proofAfterPaint(){
  if(!project)return;
  const page=$("focus").querySelector(".deskPage"),heading=page?.querySelector(".readLabel");
  if(heading&&hasProof(project)&&!page.querySelector(".readingLayouts")){
    readingLayouts(page,heading);
    if(textOnly&&!rowAt().strokes&&!visualMark(rowAt())&&page.querySelector(".papers")&&page.querySelector(".readerNotes")){
      page.classList.add("editionDesk");
      page.style.setProperty("--margin-line",String(Array.from(page.children).filter(e=>!e.hidden).indexOf(page.querySelector(".papers"))+1));
    }else{
      page.classList.add("visualDesk");
      if(!textOnly&&!rowAt().strokes&&!visualMark(rowAt())){
        for(const el of page.querySelectorAll("[data-layout]:not(#leafReopen)")){
          el.setAttribute("aria-pressed","false");
          el.onclick=()=>readWithLayout(el.dataset.layout);
        }
      }
    }
  }
  openProofDesk?.sync();
}
function closeProofSheet(){
  openProofDesk?.close();
  if($("leafWindow")?.open)$("leafWindow").close();
}
function demoProofTabs(root,exit){
  const nav=root.querySelector(".leafTop nav"),other=root.querySelector("#leafClose");
  const own=root.querySelector("#leafOwn");
  nav.setAttribute("aria-label","核对方式");
  const proof=editionText("button","","校样"),margin=editionText("button","","旁注");
  other.textContent="并排";other.title="并排读新旧原句";
  margin.title="在原句旁读旧笔记";proof.title="在真实 PDF 上核对批注";
  for(const [button,name] of [[proof,"leaf"],[other,"pair"],[margin,"margin"]]){
    button.type="button";button.dataset.proofView=name;
    button.setAttribute("aria-pressed",String(button===proof));
    button.onclick=()=>{if(name!=="leaf"){exit();readWithLayout(name)}};
  }
  nav.replaceChildren(proof,other,margin,own);
}
// Safely offer a wider option only for an addition at exactly the same
// selected end. The two choices must have the same terminal PDF position.
function proofExtent(book,r){
  if(r.type!=="Highlight"||r.choices.length!==2||r.readerLocked||r.readerHold||r.strokes||r.patch||r.reason==="duplicate"||!r.from)return;
  const plain=s=>s&&!s.tail&&!s.parts&&!s.pin&&!s.patch&&Number.isInteger(s.start)&&Number.isInteger(s.end);
  if(!plain(r.from)||r.choices.some(c=>c.evidence==="manual"||!plain(c.to)))return;
  const [wide,shorter]=[0,1].sort((x,y)=>r.choices[x].to.start-r.choices[y].to.start);
  const a=r.choices[shorter].to,b=r.choices[wide].to;
  if(a.page!==b.page||a.end!==b.end||b.start>=a.start)return;
  const stem=simplify(clipText(book.b,a)),long=simplify(clipText(book.b,b));
  if(!stem||stem!==simplify(clipText(book.a,r.from))||!long.endsWith(stem))return;
  const cue=long.slice(0,long.length-stem.length).trim();
  if(!/^(?:not|never|no|without|未|不|并非|并不|没有|无法|不能)$/iu.test(cue))return;
  if(long!==cue+" "+stem&&(!/^[^a-z]/iu.test(cue)||long!==cue+stem))return;
  return {wide,shorter,cue};
}
// Compose plain text nodes only. A headline, a PDF title and a user's note
// are never evaluated as markup. Show a whole line only if its marked text
// agrees with the exact range, including the side of any printed number.
function proofLine(book,range){
  if(!range)return;
  const word=clipText(book,range).trim();
  if(!word)return;
  const fallback={word,left:"",right:""};
  if(range.pin||range.tail||range.parts||range.patch||/[\r\n]/u.test(word))return fallback;
  const page=book.pages[range.page],lo=page?.offsets?.[range.start],hi=page?.offsets?.[range.end];
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo>=hi)return fallback;
  const raw=page.raw,mid=raw.slice(lo,hi);
  if(mid.trim()!==word||/[\r\n]/u.test(mid))return fallback;
  const left=raw.slice(raw.lastIndexOf("\n",lo-1)+1,lo).trimStart()+mid.match(/^\s*/u)[0];
  const next=raw.indexOf("\n",hi);
  const right=mid.match(/\s*$/u)[0]+raw.slice(hi,next<0?raw.length:next).trimEnd();
  return left.length+right.length<=140?{left,word,right}:fallback;
}
function proofWords(book,r,span,extent){
  const old=proofLine(book.a,r.from),after=proofLine(book.b,span);
  const amount=old&&after&&printedQuantities.pair(old.left+old.word+old.right,after.left+after.word+after.right);
  const position=(line,t,start)=>{
    if(start+t.length<=line.left.length)return "before";
    if(start>=line.left.length+line.word.length)return "after";
    if(start>=line.left.length&&start+t.length<=line.left.length+line.word.length)return "inside";
    return "";
  };
  const result={old,after};
  if(r.type!=="Highlight"||!old||!after||r.readerHold||r.readerLocked||r.reason==="duplicate"||r.strokes||r.patch||visualMark(r)||publicationAlerts.has(r)||contactDisputes.has(r))return result;
  if(extent){
    result.title="新稿多了 "+extent.cue;
    result.change="这个词可能改变句意。可以把它一起标黄，或只标原短语。";
  }else if(amount){
    const start=amount.pre.length,where=position(old,amount.before,start);
    if(!where||where!==position(after,amount.after,start))return result;
    const inside=where==="inside";
    if(!inside&&old.word!==after.word)return result;
    const kind=amount.unit?(amount.value?"数字和单位":"单位"):"数字";
    result.title=inside?"高亮里的"+kind+"变了":kind+"变了，高亮没变";
    result.num={start,end:start+amount.before.length};
    const tail=inside?"笔记会附在改过的文字上。":"改动在高亮"+(where==="after"?"后":"前")+"面，没有标黄。";
    result.change="新稿改为 "+amount.printedAfter+"。"+tail;result.value=amount.printedAfter;
  }
  return result;
}
function proofQuote(line,kind,number){
  const box=editionText("div","leafQuote","");
  box.dir="auto";
  const {left,word,right}=line,source=left+word+right;
  const end=left.length+word.length;
  const limit=source.length>380?374:source.length;
  const cuts=[...new Set([0,left.length,end,number?.start,number?.end,limit].filter(x=>Number.isInteger(x)&&x<=limit))].sort((x,y)=>x-y);
  for(let j=1;j<cuts.length;j++){
    const from=cuts[j-1],to=cuts[j],marked=from>=left.length&&to<=end;
    let piece=document.createTextNode(source.slice(from,to));
    if(number&&from>=number.start&&to<=number.end){
      const deletion=editionText("s","","");deletion.append(piece);piece=deletion;
    }
    if(marked){
      const mark=editionText(kind==="Highlight"?"mark":"span","proofSelection","");
      mark.dataset.kind=kind;mark.append(piece);piece=mark;
    }
    box.append(piece);
  }
  if(limit<source.length)box.append("…");
  return box;
}
