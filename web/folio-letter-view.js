// Titles come from the PDF. Assign them only via textContent. A reader can
// look at the printed evidence without accepting or editing the annotation.
// If two proposals quote the same words, the nearest headings may both
// read "Reviewer #1". Identify the enclosing part of the publication.
// This supplies captions only. It never selects, accepts or reorders a row.
function partAt(book,x){
  if(!x||x.pin||x.parts||x.patch||x.tail||!Number.isInteger(x.start))return "";
  const p=book.pages[x.page];
  if(!p?.lines)return "";
  const line=p.lines.findLastIndex(z=>z<=x.start);
  const index=reportIndex(book);
  if(!index||line<0)return "";
  const part=citation.reviewSection(index,x.page,line);
  if(part==="report"&&((typeof echoTrail==="function"&&echoTrail(book,x,line).length)||
     (typeof plateTrail==="function"&&plateTrail(book,x,line).length)))return "possible";
  return part;
}
const reportNames={report:"审稿意见",reply:"作者回复",advice:"给作者的建议",possible:"可能的引文"};
function differentQuotations(row){
  if(!row||row.choices.length<2||row.choices.length>12||
      row.type!=="Highlight"&&!lineKind(row))return;
  const roles=row.choices.map(c=>c.exact&&c.evidence!=="manual"?partAt(project.b,c.to):"");
  if((roles.includes("reply")||roles.includes("possible"))&&(roles.includes("report")||roles.includes("advice")))return roles;
}
function otherLetter(head,row){
  if(!originalCandidate(row)||!row.byRule)return false;
  const roles=differentQuotations(row);
  if(!roles?.[0])return false;
  const quoted=x=>x==="reply"||x==="possible";
  const found=roles.findIndex(x=>x&&quoted(x)!==quoted(roles[0]));
  if(found<1)return false;
  const left=chosen(row),right=row.choices[found].to;
  const info=reviewMove(project.b,left,project.b,right);
  if(!info?.before.length||!info.after.length)return false;
  const note=document.createElement("p");
  note.className="folioNote";
  note.append("新版第 "+(left.page+1)+" 页"+(roles[0]==="possible"?"是":"属于")+reportNames[roles[0]]+
    "，第 "+(right.page+1)+" 页的"+reportNames[roles[found]]+"里也找到了这段文字。 ");
  const link=document.createElement("button");
  link.className="otherCitation";link.type="button";
  link.textContent="对照新版两处标题";
  link.onclick=()=>{
    if(rowAt()!==row||chosen(row)!==left||row.choices[found]?.to!==right)return;
    const records=[left,right].map((pos,i)=>{
      const chain=i?info.after:info.before;
      return {doc:project.b,pos,label:i?"另一处":"已迁移",part:letterStart(info,chain),chain};
    });
    void compareLetterHeads(row,records);
  };
  note.append(link);head.after(note);return true;
}
function letterCue(row){
  if(!row||!chosen(row))return;
  const selected=row.choices[row.chosen];
  if(!(row.reason==="review_context"&&originalCandidate(row))&&
     !(selected?.exact&&selected.evidence!=="manual"&&differentQuotations(row)))return;
  return reviewMove(project.a,row.from,project.b,chosen(row));
}
function letterQuestion(row){
  const info=letterCue(row);
  switch(info?.change){
    case "entered_reply":return "这段话到了作者回复里";
    case "left_reply":return "原来在作者回复里";
    case "changed_reviewer":return "审稿人的编号变了";
    case "changed_advice":return "给作者的建议换了位置";
    case "repeated_reply":return "这条意见在回复后又出现了";
    case "repeated_report":return "旧版的这段话可能是引文";
    default:return "请核对引文出处";
  }
}
function letterHintFor(row){
  switch(letterCue(row)?.change){
    case "entered_reply":return "请确认笔记指的是原文，还是回复里的引文。";
    case "left_reply":return "旧版这里属于作者回复。请确认笔记在新版是否仍适用。";
    case "changed_reviewer":return "也可能只改了编号。请核对这条意见对应的审稿人。";
    case "changed_advice":return "对照两个小节，确认意见的对象有没有变。";
    case "repeated_reply":return "同一位审稿人的标题出现了两次，中间隔着作者回复和参考文献。请看两个位置再选。";
    case "repeated_report":return "旧版中，同一位审稿人的标题在参考文献之后又出现了一次。请核对笔记指的是哪一次。";
    default:return "核对这段话所属的章节，再决定是否迁移。";
  }
}
function letterStart(info,chain){
  if(["repeated_reply","repeated_report"].includes(info.change)&&chain.length===5)return chain[1];
  return chain[0];
}
function bookHeadings(row,info){
  return [[project.a,row.from,"旧版",info.before],[project.b,chosen(row),"新版",info.after]]
    .map(([doc,pos,label,chain])=>{
      const part=info.change==="changed_reviewer"?chain.at(-1):
         info.change==="changed_advice"?chain.find(x=>/recommendations|给作者的建议/i.test(x[2]))||chain.at(-1):
         letterStart(info,chain);
      return {doc,pos,label,part,chain};
    });
}
function inlineHeadings(head,row,info){
  const note=document.createElement("div");
  note.className="letterSource";
  for(const {label,part}of bookHeadings(row,info)){
    const span=document.createElement("span"),where=document.createElement("bdi");
    if(part){
      const [page,,literal]=part;
      where.textContent=literal;
      span.append(label+"第 "+(page+1)+" 页　",where);
    }else span.textContent=label+"未识别到对应标题";
    note.append(span);
  }
  const button=document.createElement("button");
  button.type="button";button.className="textLink";
  button.textContent="对照标题原页";
  button.onclick=()=>{if(rowAt()===row&&letterCue(row))void compareLetterHeads(row)};
  note.append(button);head.after(note);
  besideTitle(head.parentElement,row);
}
async function compareLetterHeads(row,pair){
  const info=pair?null:letterCue(row);
  if(!pair&&!info)return;
  const active=project;
  const parts=pair||bookHeadings(row,info);
  modal("对照原页标题",'<div class="letterSheets"></div>',[["回到批注",closeModal,"soft"]],"letterDialog");
  const here=modalToken;
  const target=$("modalContent").querySelector(".letterSheets");
  for(const {label,pos,doc,part,chain}of parts){
    const column=document.createElement("section"),description=document.createElement("h3");
    const route=document.createElement("p");
    description.textContent=label+(pair?"":label==="新版"?"候选":"批注")+"在第 "+(pos.page+1)+" 页";
    column.append(description,route);
    target.append(column);
    if(!part){
      route.textContent="没有识别到对应标题。可回到批注，查看标记所在的整页。";
      continue;
    }
    let selected=part,serial=0;
    const jumps=[];
    const note=(where,entry)=>{
      const [p,,t]=entry;
      const word=document.createElement("bdi");
      word.textContent=t;
      where.append("第 "+(p+1)+" 页 ",word);
    };
    if(chain.length>1){
      route.className="letterRoute";
      route.setAttribute("role","group");
      route.setAttribute("aria-label",label+"，点标题查看所在页");
      for(const entry of chain){
        const button=document.createElement("button");
        button.type="button";
        button.setAttribute("aria-pressed",String(entry===selected));
        note(button,entry);
        button.onclick=()=>{
          if(entry===selected)return;
          selected=entry;full=false;
          jumps.forEach(([node,item])=>node.setAttribute("aria-pressed",String(item===selected)));
          void show();
        };
        jumps.push([button,entry]);route.append(button);
      }
    }else note(route,part);
    const toggle=document.createElement("button"),frame=document.createElement("div");
    const progress=document.createElement("p");
    progress.setAttribute("role","status");
    progress.textContent="正在读取标题…";
    frame.className="letterPage";
    toggle.type="button";toggle.className="textLink";toggle.disabled=true;
    column.append(frame,progress,toggle);
    let full=false;
    const show=async()=>{
      const [page,line,literal]=selected,ticket=++serial;
      frame.replaceChildren();
      progress.hidden=false;progress.textContent="正在读取标题…";
      toggle.disabled=true;toggle.hidden=false;
      toggle.textContent=full?"放大标题":"看第 "+(page+1)+" 页全页";
      const canvas=document.createElement("canvas");
      canvas.setAttribute("role","img");
      canvas.setAttribute("aria-label",label+"第 "+(page+1)+" 页，"+literal);
      const ok=()=>ticket===serial&&active===project&&here===modalToken&&target.isConnected&&$("modal").open;
      try{
        const p=doc.pages[page],start=p.lines[line],end=p.lines[line+1]??p.text.length;
        if(normalizeSpaces(describe(p,start,end))!==literal)throw Error("标题已改变");
        const quad=await destination(doc,{page,start,end});
        if(!ok())return;
        frame.replaceChildren(canvas);
        await renderPage(doc,page,quad,canvas,full,true);
        if(!ok())return;
        progress.hidden=true;
        toggle.textContent=full?"放大标题":"看第 "+(page+1)+" 页全页";
        toggle.disabled=false;
      }catch{
        if(!ok())return;
        frame.replaceChildren();
        progress.hidden=false;
        progress.textContent="未能显示标题，请直接查看第 "+(page+1)+" 页。";
        toggle.hidden=true;
      }
    };
    toggle.onclick=()=>{if(!toggle.disabled){full=!full;void show()}};
    void show();
  }
}
function captionProof(row){
  if(row?.wholePassage&&row.status==="same"&&originalCandidate(row))
    return "两版都能找到这个词的完整拼写。断行处的字形和两侧各 64 个字符也已核对。";
  if(row?.wholeWord&&row.status==="review"&&!row.changedHeading&&originalCandidate(row))
    return "按上下文找回了整个单词。新旧两版能互相定位，请核对后决定是否保留。";
  if(!row?.printedFigure||row.status!=="same"||!originalCandidate(row))return "";
  const n=row.printedFigure;
  const figure=n>2000?"图 S"+(n-2000):n>1000?"补充图 "+(n-1000):"图 "+n;
  const token=row.reason==="retained_hyphen"?"换行位置变了，词里的连字符保留。":
    row.reason==="split_witness"?"行末的断词在另一版连成了一个词。":"";
  return token+"两版都在"+figure+" 的图注里，从图注开头到选区逐字核对过。";
}
