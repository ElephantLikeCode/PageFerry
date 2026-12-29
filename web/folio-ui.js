// A new candidate cannot inherit evidence about an old one.
const originalCandidate=r=>!r.manual&&r.chosen===0&&!!chosen(r);
function folioEvidence(r){
  return r?citation.explanation(r.reason||"",originalCandidate(r),r.folioWitness?.length===2):"";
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
function showFolioEvidence(container){
  markVariantCounts(container);
  const head=container.querySelector(".deskPage > .readLabel");
  if(!head)return;
  const r=rowAt(),msg=folioEvidence(r);
  if(!msg)return;
  const p=document.createElement("p");
  p.className="folioNote";p.textContent=msg;
  if(r.folioWitness){
    p.append(document.createElement("br"));
    r.folioWitness.forEach((text,i)=>{
      if(i)p.append(" → ");
      const part=document.createElement("bdi");part.textContent=text;p.append(part);
    });
  }
  head.after(p);
}

function folioPassage(book,t,frame){
  if(!t||t.pin||t.patch||t.parts)return "";
  const raw=clipText(book,t);
  if(!raw)return "";
  if(!t.tail&&frame&&frame.start<=t.start&&frame.end>=t.end){
    const p=book.pages[t.page];
    if(frame.end<=p.text.length&&frame.start>=0){
      const left=p.raw.slice(p.offsets[frame.start],p.offsets[t.start]);
      const gap=p.raw.slice(p.offsets[t.start],p.offsets[t.end]).match(/\s*$/u)[0];
      const right=gap+p.raw.slice(p.offsets[t.end],p.offsets[frame.end]);
      return citation.passage(raw,left,right);
    }
  }
  return citation.literal(raw);
}

function exportConcordance(){
  const {a,b,rows}=project;
  // Pass only the fields the report needs. A skipped citation is
  // represented by its old page number, with no source text or target.
  const data=rows.map(r=>{
    const skip=r.action==="skip",t=skip?null:chosen(r);
    const visual=!!(r.strokes||r.patch||visualMark(r));
    const excerpt=(book,span,frame)=>({
      first:span?.page??-1,last:span?.tail?.page??-1,
      text:skip||visual?"":folioPassage(book,span,frame)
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
