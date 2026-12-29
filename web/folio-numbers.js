function variantNumber(r){
  const t=chosen(r);
  if(!t||r.patch||r.strokes||visualMark(r)||!r.from||r.changedHeading&&!r.manual&&r.chosen===0)return null;
  return citation.numberChange(folioPassage(project.a,r.from,r.frame),
    folioPassage(project.b,t,!r.manual&&r.choices[r.chosen]?.frame));
}
function markVariantCounts(container){
  numericVariants(container);
  const row=rowAt();
  if(!row)return;
  const value=variantNumber(row);
  const heading=container.querySelector(".deskPage > .readLabel");
  if(value&&heading){
    const label=document.createElement("span");
    label.className="changedNumber";label.textContent="数字有变　"+value;heading.append(label);
  }
}
