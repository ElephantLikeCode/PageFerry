// Read-only cues sit outside matchBooks. Never restore them from an
// imported review file or carry them across a change of destination.
const marginNotes=new WeakMap();
function noteMargin(r,old,fresh,left,right,key) {
  const x=r.from,y=chosen(r);
  if(!x||!y||left.flat.indexOf(key)!==x.start||left.flat.lastIndexOf(key)!==x.start||
    right.flat.indexOf(key)!==y.start||right.flat.lastIndexOf(key)!==y.start)return;
  const result=frontPageText.readEdits(old,fresh);
  if(!result)return;
  const d=JSON.parse(result);
  if(!d.quote||(!d.earlier&&!d.later))return;
  marginNotes.set(r,{d,c:r.choices[0],x:spanKey(x),y:spanKey(y)});
}
// A local rewrite may already have been held by the ordinary matcher.
// Inspect such cases independently so a display-only feature cannot
// consume the title group's capacity or alter an existing decision.
async function journalNotes(loaded,signal){
  const {a,b,rows}=loaded;
  if(loaded.readOnly||rows.length>1800||b.signed||b.outputUnavailable)return;
  try{
    const pending=rows.filter(r=>{
      const x=r.from,c=r.choices[0],y=chosen(r);
      return r.type==="Highlight"&&r.status==="review"&&r.risks?.length===1&&
        ["surrounding","scope"].includes(r.reason)&&!marginNotes.has(r)&&
        x?.page===0&&y?.page===0&&x.end-x.start>=20&&x.end-x.start<=245&&
        c?.exact&&c.evidence==="quote"&&r.choices.length===1&&
        originalCandidate(r)&&!r.manual&&!r.changedHeading&&!r.invalidTargets&&
        !r.readerLocked&&!r.readerHold&&!r.paper?.role&&!r.paper?.blocked&&
        !y.parts&&!y.tail&&!y.pin&&!y.patch&&wrapSource(a,r,b)&&
        !reviewMove(a,x,b,y)&&!partAt(a,x)&&!partAt(b,y);
    });
    if(!pending.length||pending.length>36)return;
    const left=await frontImprint(a);signal.throwIfAborted();
    if(!left)return;
    const right=await frontImprint(b);signal.throwIfAborted();
    if(!right)return;
    for(const r of pending){
      const x=r.from,y=chosen(r);
      if(!articleExclusive(rows,r)||!shapeHits(a,left.grid,x,r.quad))continue;
      const key=a.pages[0].text.slice(x.start,x.end);
      const old=frontSlice(a,left,x,key),fresh=frontSlice(b,right,y,key);
      if(old&&fresh)noteMargin(r,old,fresh,left,right,key);
    }
  }catch{signal.throwIfAborted()}
}
function marginNote(r){
  const m=r&&marginNotes.get(r);
  if(!m||!r.from||r.manual||r.choices.length!==1||r.choices[0]!==m.c||
    !originalCandidate(r)||spanKey(r.from)!==m.x||spanKey(chosen(r))!==m.y||
    r.status!=="review"||!["scope","surrounding"].includes(r.reason))return;
  return m.d;
}
function readingSummary(r){
  const p=plateFor(r)?.note,m=marginNote(r);
  if(p)return plateLabel(p.number)+"　"+p.before+" → "+p.after;
  if(!m)return "";
  const pair=m.earlier||m.later;
  const word=s=>Array.from(s.trim()).slice(0,60).join("")+(Array.from(s.trim()).length>60?"…":"");
  const old=word(pair.original.marked),fresh=word(pair.revised.marked);
  const where=m.earlier?"高亮前　":"高亮后　";
  return where+(old&&fresh?old+" → "+fresh:old?"删去 "+old:fresh?"加入 "+fresh:"空格有变");
}
function readingLink(r){
  const plate=plateFor(r),item=marginNote(r);
  if(!plate&&!item)return;
  const button=document.createElement("button");
  button.type="button";
  button.id="readComparison";
  button.className="otherCitation";
  button.setAttribute("aria-haspopup","dialog");
  button.textContent=plate?"对照两版图注":"看改动的词";
  button.onclick=()=>{
    if(rowAt()===r&&plateFor(r)===plate&&marginNote(r)===item){
      showComparison(r,plate?.note,item);
    }
  };
  return button;
}
function visitComparison(r){
  if(!project||project.rows[r.index]!==r||(!plateFor(r)&&!marginNote(r)))return;
  if($("modal").open)closeModal();
  resetSearch();mode="all";setView("text");navigate(r.index);
  const link=$("readComparison");
  if(link)link.focus({preventScroll:true});
  showComparison(r,plateFor(r)?.note,marginNote(r));
}
function showComparison(r,plate,item){
  const a=r.from,b=chosen(r);
  const name=plate?plateLabel(plate.number)+" 的图注":"摘要中的改动";
  const tag=(type,text)=>{
    const node=document.createElement(type);
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const pair=(caption,left,right)=>{
    const section=tag("section"),cols=tag("div");
    cols.className="editionColumns";
    section.append(tag("h3",caption),cols);
    for(const [n,part] of [left,right].entries()){
      const col=tag("div"),line=tag("p");
      const label=(n?"修订稿":"旧稿")+" · 第 "+((n?b:a).page+1)+" 页";
      col.append(tag("small",label),line);
      line.dir="auto";
      if(typeof part==="string"){
        line.textContent=part;
      }else{
        const change=tag("mark",part.marked.trim()?part.marked:"〔此处无字〕");
        if(!part.marked.trim())change.className="absent";
        const lead=caption==="高亮之后"?part.lead.replace(/^[.。?!？！]\s+/u,""):part.lead;
        line.append(lead,change,part.tail);
      }
      cols.append(col);
    }
    $("readingPairs").append(section);
  };
  const buttons=[["回到原页",closeModal,"primary","editionBack"]];
  const group=project.rows.filter(u=>!!plateFor(u)||!!marginNote(u));
  const pos=group.indexOf(r);
  if(pos>=0&&group.length>1){
    const next=group[(pos+1)%group.length];
    buttons.unshift([marginNote(next)?"看摘要改写":"看"+plateLabel(plateFor(next).note.number),()=>visitComparison(next),"soft","nextReading"]);
  }
  modal(name+(pos>=0&&group.length>1?"　"+(pos+1)+" / "+group.length:""),
    '<div id="readingPairs"></div><p id="readingLimit"></p>',
    buttons,"editionDialog");
  const quote=(label,s)=>{
    const block=tag("section"),p=tag("p",s);
    p.dir="auto";p.className="readingQuote";
    block.append(tag("h3",label),p);$("readingPairs").append(block);
  };
  if(plate){
    pair("词在页面上的写法",plate.before,plate.after);
    const lead=frontPageText.readDiff(plate.old_lead,plate.new_lead);
    if(lead){
      const d=JSON.parse(lead);
      pair("图注前文有改动",d.original,d.revised);
    }
    pair("选区原文",clipText(project.a,a),clipText(project.b,b));
    const suffix=!plate.close&&plate.old_tail&&plate.new_tail&&
      !plate.old_tail.startsWith(plate.new_tail)&&!plate.new_tail.startsWith(plate.old_tail)&&
      frontPageText.readDiff(plate.old_tail,plate.new_tail);
    if(suffix){
      const d=JSON.parse(suffix);
      pair("图注后文需要核对",d.original,d.revised);
    }
    setText("readingLimit","↵ 表示换行。"+(lead||suffix?"选区外的文字已合并断词，仅标出部分差别。":"")+
      "图号和文字只能定位图注。图像、分组和数据含义仍需看原图。");
  }else{
    for(const [key,headline]of [["earlier","高亮之前"],["later","高亮之后"],["title","题名也有改动"]]){
      const d=item[key];
      if(d)pair(headline,d.original,d.revised);
    }
    quote("两版高亮中的文字",item.quote);
    setText("readingLimit","每段只标出一处改写，省略号表示节选。核对上下文后再决定是否保留原来的批注。");
  }
}
