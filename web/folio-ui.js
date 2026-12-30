// A new candidate cannot inherit evidence about an old one.
const originalCandidate=r=>!r.manual&&r.chosen===0&&!!chosen(r);
function folioEvidence(r){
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
     contextualRow(r)===r)return [];
  const {a,b}=project,x=r.from,y=chosen(r);
  if(!x||!y||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return [];
  return citation.wrapExample(wrapPage(a,x.page),x.start,x.end,
    wrapPage(b,y.page),y.start,y.end);
}
function showFolioEvidence(container){
  markVariantCounts(container);
  const head=container.querySelector(".deskPage > .readLabel");
  if(!head)return;
  const r=rowAt(),words=shownBreak(r);
  const evidence=r&&originalCandidate(r)&&r.choices[0].evidence;
  const reading=r&&!r.manual&&!r.action&&r.chosen<=0&&r.choices[0]?.readingChoice;
  const msg=r&&originalCandidate(r)&&["retained_hyphen","symbol_boundary"].includes(r.reason)?folioEvidence(r):
    r&&pageNumberClue(r)?
    "两版各有连续三页的首行数字与页码一致。请核对下划线处的上下文。":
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
  if(!msg)return;
  const p=document.createElement("p");
  p.className="folioNote";p.textContent=msg;
  if(words.length===2){
    const line=document.createElement("span");
    line.className="breakReading";
    for(const [i,text] of Array.from(words).entries()){
      const part=document.createElement("bdi");
      part.dir="ltr";
      part.textContent=text;
      line.append(i?"　新版 ":"旧版 ",part);
    }
    line.append("　↵ 表示换行");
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
