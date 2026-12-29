function excerptChange(r){
  const t=chosen(r);
  if(!t||r.patch||r.strokes||visualMark(r)||!r.from||r.changedHeading&&!r.manual&&r.chosen===0)return null;
  const a=folioPassage(project.a,r.from,r.frame);
  const b=folioPassage(project.b,t,!r.manual&&r.choices[r.chosen]?.frame);
  const number=citation.numberChange(a,b);
  if(number)return {kind:"number",text:"数字有变　"+number};
  const cue=citation.cueChange(a,b);
  return cue?{kind:"cue",text:cue}:null;
}
function markVariantCounts(container){
  numericVariants(container);
  const row=rowAt();
  if(!row)return;
  const value=excerptChange(row);
  const heading=container.querySelector(".deskPage > .readLabel");
  if(value&&heading){
    const label=document.createElement("span");
    label.className=value.kind==="number"?"changedNumber":"changedCue";
    label.textContent=value.text;heading.append(label);
  }
}
