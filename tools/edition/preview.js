// This view lists the same rows the user could previously approve together.
// Keep tentative checkboxes out of the live review until the user confirms.
function batchLabel(count,filtered=false){
  return (filtered?langPair("核对筛选结果","Filtered matches"):
    langPair("核对匹配项",count===1?"Review match":"Review matches"))+" · "+count;
}
function previewBatch(){
  const book=project;
  if(!book)return;
  const rows=visibleBatch();
  if(!rows.length)return;
  const pick=langPair,boxes=[];
  const heading=pick("核对这 "+rows.length+" 条批注",rows.length===1?"Review this match":"Review "+rows.length+" matches");
  const buttonText=n=>pick("选入 "+n+" 条","Keep "+n);
  const text=(tag,cls,value)=>editionText(tag,cls,value);
  const shortened=(value,len)=>{
    const clean=simplify(value||"");
    if(clean.length<=len)return clean;
    const part=clean.slice(0,len).replace(/[\ud800-\udbff]$/u,"");
    return part+"…";
  };
  function apply(){
    if(project!==book||!$("modal").open||!$("matchPreview")?.isConnected)return;
    const selected=boxes.filter(v=>v.box.checked);
    if(!selected.length)return;
    const valid=new Set(visibleBatch());
    if(selected.some(({row,target,body})=>!valid.has(row)||chosen(row)!==target||row.body!==body)){
      closeModal();
      toast(pick("批注状态已变化，请重新核对。","The selection changed. Review the matches again."));
      return;
    }
    closeModal();closeSide();applyRows(selected.map(v=>v.row),r=>r.action="keep");
  }
  modal(heading,'<div id="matchPreview"></div>',
    [[pick("返回","Back"),closeModal,"soft","matchBack"],
     [buttonText(rows.length),apply,"primary","applyBatch"]],"matchPreview");
  const parent=$("matchPreview"),submit=$("applyBatch");
  const intro=rows.length===1?
    pick("这一条的原文和位置都能对应。请看看笔记还适不适用。","One match passed the checks. See whether the note still applies."):
    pick("先核对新稿里的位置和笔记。不想一起带走的，可以取消勾选。","Review the matches in the revision. Clear any you want to decide on later.");
  const grouped=rows.some(row=>row.strokes||row.pens);
  parent.append(text("p","matchIntro",grouped?
    pick("手写和图形按页成组显示。取消勾选可留到稍后核对。","Ink and drawings are grouped by page. Clear any you want to check later."):intro));
  const list=text("div","matchList","");
  parent.append(list);
  let master=null;
  const tally=()=>{
    let n=0;
    for(const {box}of boxes)if(box.checked)n++;
    if(master){
      master.indeterminate=n>0&&n<rows.length;
      master.checked=n===rows.length;
    }
    submit.disabled=n===0;submit.textContent=buttonText(n);
  };
  if(rows.length>3){
    const all=text("label","matchAll", "");
    master=document.createElement("input");
    master.type="checkbox";master.checked=true;
    master.onchange=()=>{for(const {box} of boxes)box.checked=master.checked;tally()};
    all.append(master,text("span","",pick("全选","Select all")));
    list.before(all);
  }
  for(const row of rows){
    const target=chosen(row),body=row.body;
    const label=text("label","matchEntry","");
    const box=document.createElement("input");
    box.type="checkbox";box.checked=true;
    const description=text("span","matchDetails","");
    const id=pick("批注 ","No. ")+(row.index+1);
    const from=row.from??row;
    const pages=Number.isInteger(from.page)&&Number.isInteger(target?.page)?
      pick("旧稿 "+rangePages(from)+" 页 → 新稿 "+rangePages(target)+" 页",
           "Original p. "+rangePages(from)+" → Revision p. "+rangePages(target)):"";
    const kind=row.pens?sheetLabel(row):kindTitle(row);
    const meta=text("span","matchLine","");
    meta.append(text("span","",id+" · "+kind));
    if(pages)meta.append(text("span","",pages));
    description.append(meta);
    const quote=target&&!row.pens&&!row.strokes?shortened(clipText(book.b,target),160):"";
    if(quote){
      const line=text("span","matchQuote","");
      line.append(text(row.type==="Highlight"?"mark":"bdi","",quote));
      line.dir="auto";description.append(line);
    }
    const memo=shortened(body,440),by=shortened(row.author,48);
    if(memo||by){
      const note=text("span","matchMemo","");
      const tag=text("span","matchBy",memo?pick("笔记","Note"):pick("署名","By"));
      if(by)tag.append(" · ",text("bdi","",by));
      note.append(tag);
      if(memo)note.append(text("bdi","",memo));
      description.append(note);
    }
    label.append(box,description);list.append(label);boxes.push({box,row,target,body});
  }
  list.addEventListener("change",tally);
  parent.append(text("p","matchHint",
    pick("仅选入勾选的批注。其他条目保持原状，选入后也可以撤销。",
         "Only checked items will be selected. You can undo the selection.")));
  submit.setAttribute("aria-live","polite");
  $("modalContent").scrollTop=0;
}
