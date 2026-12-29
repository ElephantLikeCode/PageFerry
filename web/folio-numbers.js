// A reading aid. Do not interpret quantities, convert units or change
// acceptance decisions. Show one numeric substitution only when all other
// displayed characters, including signs outside the token, still agree.
function numberSubstitution(a,b){
  if(!a||!b||a===b||a.length>850||b.length>850||a.endsWith("…")||b.endsWith("…"))return null;
  const token=/[+−-]?\p{Nd}+(?:[.,．]\p{Nd}+)*(?:[%％‰])?/gu;
  const l=Array.from(a.matchAll(token)),r=Array.from(b.matchAll(token));
  if(!l.length||l.length!==r.length||l.length>32)return null;
  const changes=l.map((m,i)=>i).filter(i=>l[i][0]!==r[i][0]);
  if(changes.length!==1)return null;
  const i=changes[0],old=l[i][0],next=r[i][0];
  if(Math.max(old.length,next.length)>24||l[i].index!==r[i].index||
     a.slice(0,l[i].index)!==b.slice(0,r[i].index)||
     a.slice(l[i].index+old.length)!==b.slice(r[i].index+next.length))return null;
  return old+" → "+next;
}
function variantNumber(r){
  const t=chosen(r);
  if(!t||r.patch||r.strokes||visualMark(r)||!r.from||r.changedHeading&&!r.manual&&r.chosen===0)return null;
  return numberSubstitution(folioPassage(project.a,r.from,r.frame),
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
