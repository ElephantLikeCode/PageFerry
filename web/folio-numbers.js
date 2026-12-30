// A reading aid for revised papers. Leave the heading warning and
// selection in place. Even a numbered opening can be a chapter title.
function pageNumberClue(r){
  if(!r.changedHeading||r.changedHeading.length!==2||r.reason!=="heading_change"||
     !originalCandidate(r)||r.status!=="review"||r.batch||r.patch||r.strokes||!r.from)return null;
  const x=r.from,y=chosen(r),[l,h]=r.changedHeading;
  if(x.page===y.page||l!==String(x.page+1)||h!==String(y.page+1)||
     x.parts||x.tail||x.pin||y.parts||y.tail||y.pin)return null;
  function numbered(book,s){
    const page=book.pages[s.page];
    if(!page?.offsets||page.lines[1]>s.start||book.pages.length<3)return false;
    // Three consecutive physical leaves, including this one. First
    // line only. No fuzzy digits, guessed offsets, or Roman numerals.
    const first=Math.min(book.pages.length-3,Math.max(0,s.page-1));
    for(let i=first;i<first+3;i++){
      const p=book.pages[i];
      if(!p?.offsets||p.rotation||p.dynamic||p.lines.length<3||p.lines[0]!==0||
         p.lines[1]!==String(i+1).length||pageLabel(p,0)!==String(i+1)||
         uncertainAt(p,{start:0,end:p.lines[1]}))return false;
    }
    return true;
  }
  return numbered(project.a,x)&&numbered(project.b,y)?
    {kind:"pagination",text:"页首数字　"+l+" → "+h}:null;
}
function numberedExcerpt(book,s,html){
  const page=book.pages[s.page],from=page.offsets[s.start],to=page.offsets[s.end];
  if(page.raw&&s.end-s.start<=90&&!/[\u202a-\u202e\u2066-\u2069]/u.test(
      page.raw.slice(Math.max(0,from-160),to+160))){
    const context=spotExcerpt(book,s,html);
    if(context.includes("<u>"))return context;
  }
  return "… <u>"+html+"</u>";
}
function excerptChange(r){
  const t=chosen(r);
  if(r.changedHeading&&!r.manual&&r.chosen===0)return pageNumberClue(r);
  if(!t||r.patch||r.strokes||visualMark(r)||!r.from)return null;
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
