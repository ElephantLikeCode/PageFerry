// A new candidate cannot inherit evidence about an old one.
const originalCandidate=r=>!r.manual&&r.chosen===0&&!!chosen(r);
function folioEvidence(r){
  if(r&&originalCandidate(r)){
    if(r.localCaption)return "另有一页出现相同短句。原页候选的两侧原文更完整，字形排列也一致。";
    if(r.paintGap)return "文字层未收录左侧笔画。两版该处的画面一致，保留原高亮框。";
  }
  if(r?.invalidTargets&&!chosen(r))return r.choices.length?
    "有候选位置无法生成有效的高亮框。请检查其他位置，或在新版另找位置。":
    "候选文字无法生成有效的高亮框。笔记已保留，请在新版另找位置或跳过这条。";
  return r?citation.explanation(r.reason||"",originalCandidate(r),r.folioWitness?.length===2):"";
}
// A display-only window. No mutation of the selection, saved excerpts,
// candidates, warnings or the original PDF's highlight coordinates.
const reviewFrames=new WeakMap();
function contextualRow(r){
  if(!originalCandidate(r)||!["review","changed"].includes(r.status)||
     r.changedHeading||r.type!=="Highlight"||!r.anchored||r.issue||r.patch||
     r.strokes||!r.from||r.frame&&r.choices[0].frame)return r;
  const {a,b}=project,x=r.from,y=chosen(r);
  if(x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return r;
  const prior=reviewFrames.get(r);
  let window=prior?.x===x&&prior?.y===y?prior.window:null;
  if(!window){
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p?.offsets||!q?.offsets||!nearbyDash(p,x)&&!nearbyDash(q,y))return r;
    window=citation.nearbyChange(wrapPage(a,x.page),x.start,x.end,
      wrapPage(b,y.page),y.start,y.end);
    reviewFrames.set(r,{x,y,window});
  }
  if(window.length!==4)return r;
  const [first,last,start,end]=window;
  return {...r,frame:{start:first,end:last},
    choices:[{...r.choices[0],frame:{start,end}},...r.choices.slice(1)]};
}
// Expand purely numeric changes to the whole run of digits, e.g.
// mark 30 and 90 rather than 3 and 9. Never cross the annotation boundary.
// Only the display changes: the PDF geometry and the diff remain untouched.
function numericVariants(container){
  function expand(node){
    if(node.childElementCount)return;
    const prev=node.previousSibling,next=node.nextSibling;
    const first=prev?.nodeType===Node.TEXT_NODE?prev.data:"";
    const last=next?.nodeType===Node.TEXT_NODE?next.data:"";
    const text=first+node.textContent+last,stop=first.length+node.textContent.length;
    const range=citation.numberCover(text,first.length,stop);
    if(!range.length)return;
    const l=first.slice(range[0]),r=text.slice(stop,range[1]);
    if(l){prev.deleteData(prev.length-l.length,l.length);node.prepend(l)}
    if(r){next.deleteData(0,r.length);node.append(r)}
  }
  for(const mark of container.querySelectorAll(".excerpt mark,.indexPassage mark"))expand(mark);
}
const pendingBooks=new WeakMap();
function pendingWord(r){
  const x=r.from,y=chosen(r);
  if(!["scope","surrounding","slot","heading_change"].includes(r.reason)||
     !["review","changed"].includes(r.status)||!x||!y||r.issue||r.strokes||
     !r.anchored||r.type!=="Highlight"||r.patch||x.parts||y.parts||x.tail||
     y.tail||x.pin||y.pin||project.a.count+project.b.count>1200)return [];
  const {a,b}=project,p=a.pages[x.page],q=b.pages[y.page];
  if(!p?.offsets||!q?.offsets||!nearbyDash(p,x)&&!nearbyDash(q,y))return [];
  return citation.pendingBreak(wrapPage(a,x.page,pendingBooks),x.start,x.end,
    wrapPage(b,y.page,pendingBooks),y.start,y.end);
}
function shownBreak(r){
  if(!r||!originalCandidate(r))return [];
  if(r.choices[0].evidence==="retained_hyphen"){
    const x=r.from,y=chosen(r);
    if(!x||!y)return [];
    const a=clipText(project.a,x),b=clipText(project.b,y);
    const part=s=>s.match(/[a-z]{2,24}[-\u2010]\n[a-z]{2,24}/u)?.[0];
    const left=part(a),right=part(b),word=left||right;
    if(!word||!(left?b:a).includes(word.replace("\n","")))return [];
    const printed=word.replace("\n","↵"),straight=word.replace("\n","");
    return left?[printed,straight]:[straight,printed];
  }
  if(!["family_witness","split_witness","wrap_location"].includes(r.choices[0].evidence)&&
     contextualRow(r)===r)return pendingWord(r);
  const {a,b}=project,x=r.from,y=chosen(r);
  if(!x||!y||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return [];
  return citation.wrapExample(wrapPage(a,x.page),x.start,x.end,
    wrapPage(b,y.page),y.start,y.end);
}
// Select a candidate for viewing only. The reader still has to confirm.
// Key both locations to spans, not list indices which a manual edit may
// have invalidated. Never change a previous decision by clicking this.
function pairedCitation(r){
  if(r?.reason!=="parallel_quote"||r.action||r.quotedSpans?.length!==2||
     !chosen(r)||r.choices[r.chosen]?.evidence==="manual")return -1;
  const i=r.quotedSpans.indexOf(spanKey(chosen(r)));
  if(i<0)return -1;
  return r.choices.findIndex(c=>c.to&&c.exact&&c.evidence!=="manual"&&
    spanKey(c.to)===r.quotedSpans[1-i]);
}
// Add a comparable window in the text view only. Do not persist it
// as an edit to the note or as evidence for an automatic decision.
function quotationReading(r){
  const i=pairedCitation(r);
  if(i<0)return contextualRow(r);
  const a=r.from,keys=r.quotedSpans;
  const spans=keys.map(k=>r.choices.find(c=>c.to&&spanKey(c.to)===k)?.to);
  if(!a||!spans[0]||!spans[1])return r;
  const passage=t=>printSpan(project.b.pages[t.page],t);
  const w=citation.quotationWindows(printSpan(project.a.pages[a.page],a),passage(spans[0]),passage(spans[1]));
  if(w.length!==6)return r;
  const k=spanKey(chosen(r))===keys[0]?2:4;
  return {...r,manual:false,frame:{start:w[0],end:w[1]},
    choices:r.choices.map((c,j)=>j===r.chosen?{...c,frame:{start:w[k],end:w[k+1]}}:c)};
}
function showFolioEvidence(container){
  markVariantCounts(container);
  const head=container.querySelector(".deskPage > .readLabel");
  if(!head)return;
  const r=rowAt(),words=shownBreak(r);
  const evidence=r&&originalCandidate(r)&&r.choices[0].evidence;
  const reading=r&&!r.manual&&!r.action&&r.chosen<=0&&r.choices[0]?.readingChoice;
  const other=pairedCitation(r);
  const msg=other>=0?
    "新版有两处引文相同，请核对前后文。":
    r&&originalCandidate(r)&&["retained_hyphen","symbol_boundary","parallel_quote"].includes(r.reason)?folioEvidence(r):
    r&&pageNumberClue(r)?
    "两版各有连续三页的首行数字与页码一致。请核对下划线处的上下文。":
    reading==="original"?
    "第一处保留了原句与两侧文字。请核对章节和批注的指向，其他位置仍可选择。":
    reading==="display"?
    "两处都有相同的公式名。第一处保留旧版编号 "+r.choices[0].number+"，另一处标为 "+r.choices[0].alternate+"。请核对引用的公式。":
    reading==="crop"?
    "两处选区有重叠。第一处的起止文字与原文相符，另一处多选了文字。请核对引号与断行。":
    reading==="extend"?
    "第一处按原文两端补足了选区。另一处较短，请确认要保留哪一段。":
    reading==="gap"?
    "引文两端都能对上，请核对句中的空格、标点和换行。":
    reading==="lines"?
    "两页都有原句。第一处连同附近的换行也与旧版相同，请核对它属于哪段文字。":
    reading==="edge"?
    "第一处保留原选区，另一处会连同行末的连接号一起选中。请按引用范围选择。":
    reading==="flanks"?
    "第一处的划线文字与两侧片段都能对上。其他位置也保留了，请确认笔记属于哪一段。":
    r&&contextualRow(r)!==r?
    "换行之外，附近的文字也有变化。请核对划线前后的改动。":
    evidence==="wrap_location"?
    (r.changedHeading?"已按前后文找到一处候选，附近标题也有改动。请核对原页。":
     "已按前后文找到一处候选。请核对断词和所属段落，再决定是否保留。"):
    evidence==="family_witness"?folioEvidence(r):words.length===2 ?
    (r.changedHeading?"断行位置变了，附近标题也有改动。请核对标题。":
     r.status==="same"?"两版都有完整拼写，已核对选区及前后文。":
     "断行位置变了。请结合前后文确认这处选区。") : folioEvidence(r);
  const grouped=pageReviewLink(r);
  if(!msg&&!grouped)return;
  const p=document.createElement("p");
  p.className="folioNote";p.textContent=msg||(grouped?"请核对下面的页首或标题变化。":"");
  if(grouped)p.append("　",grouped);
  if(other>=0){
    const here=chosen(r).page+1,there=r.choices[other].to.page+1;
    const link=document.createElement("button");
    link.className="otherCitation";link.type="button";
    link.textContent="对照第 "+there+" 页";
    link.onclick=()=>{
      if(rowAt()===r&&pairedCitation(r)===other){
        selectAlternate(other);
        document.querySelector("#focus .otherCitation")?.focus({preventScroll:true});
      }
    };
    p.append("　当前第 "+here+" 页 ",link);
  }else if(words.length===2){
    const line=document.createElement("span");
    line.className="breakReading";
    for(const [i,text] of Array.from(words).entries()){
      const part=document.createElement("bdi");
      part.dir="ltr";
      part.textContent=text;
      const side=document.createElement("span");
      side.append(i?"新版 ":"旧版 ",part);
      line.append(side);
    }
    const key=document.createElement("span");
    key.textContent="↵ 表示换行";
    line.append(key);
    p.append(line);
  }else if(r.folioWitness){
    p.append(document.createElement("br"));
    r.folioWitness.forEach((text,i)=>{
      if(i)p.append(" → ");
      const part=document.createElement("bdi");part.textContent=text;p.append(part);
    });
  }
  head.after(p);
}

function folioPassage(book,t,frame,showBreak=false){
  if(!t||t.pin||t.patch||t.parts)return "";
  const raw=clipText(book,t);
  if(!raw)return "";
  const excerpt=showBreak?citation.printBreaks(raw):raw;
  if(!t.tail&&frame&&frame.start<=t.start&&frame.end>=t.end){
    const p=book.pages[t.page];
    if(frame.end<=p.text.length&&frame.start>=0){
      const left=p.raw.slice(p.offsets[frame.start],p.offsets[t.start]);
      const gap=p.raw.slice(p.offsets[t.start],p.offsets[t.end]).match(/\s*$/u)[0];
      const right=gap+p.raw.slice(p.offsets[t.end],p.offsets[frame.end]);
      return citation.passage(excerpt,left,right);
    }
  }
  return citation.literal(excerpt);
}

function exportConcordance(){
  const {a,b,rows}=project;
  // Pass only the fields the report needs. A skipped citation is
  // represented by its old page number, with no source text or target.
  const data=rows.map(r=>{
    const skip=r.action==="skip",t=skip?null:chosen(r);
    const visual=!!(r.strokes||r.patch||visualMark(r));
    const showBreak=!!t&&!visual&&originalCandidate(r)&&
      ["family_witness","split_witness","wrap_location","retained_hyphen"].includes(r.choices[0].evidence);
    const excerpt=(book,span,frame)=>({
      first:span?.page??-1,last:span?.tail?.page??-1,
      text:skip||visual?"":folioPassage(book,span,frame,showBreak)
    });
    // For an optional MoonBit record field, absence is encoded by omission.
    const original=!!t&&originalCandidate(r);
    return {
      action:r.action||"",by_rule:!!r.byRule,source:excerpt(a,r.from,r.frame),
      target:t?excerpt(b,t,!r.manual&&r.choices[r.chosen]?.frame):undefined,visual,original,
      reason:original?r.reason||"":"",changed:original&&r.changedHeading||[],
      witness:original&&r.folioWitness||[]
    };
  });
  const text=citation.concordance(JSON.stringify(data));
  if(!text)throw Error("未能生成引文对照，请核对条目后重试。");
  saveBlob(text,"text/markdown;charset=utf-8","PageFerry-引文对照.md");
}
