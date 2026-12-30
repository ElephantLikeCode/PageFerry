// Show the reading supported by both printings. Do not infer a decision
// when the physical paragraph and the extracted text disagree.
function describeBreaks(book,row,list,hits){
  if(!list.some(hit=>hit.flags&4))return;
  const previous=clipText(project.a,row.from);
  const choices=hits.querySelectorAll("[data-quote-hit]");
  for(const [i,{s,flags}]of list.entries()){
    const button=choices[i],text=button?.querySelector("bdi");
    if(!text)continue;
    const p=book.pages[s.page],current=clipText(book,s);
    const first=Math.max(0,s.start-32),end=Math.min(p.text.length,s.end+32);
    let left=describe(p,first,s.start);
    let right=describe(p,s.end,end);
    // Avoid stray letters from a cropped word or a following heading.
    if(first>0&&/^[A-Za-z]/.test(left)){
      const shorter=left.replace(/^[A-Za-z]{1,10}\s+/u,"");
      const raw=p.offsets[first];
      if(/[a-z]/i.test(p.raw[raw-1]||""))left=shorter;
    }
    right=right.split(/(?<=[.!?。！？])\s+/u)[0];
    if(end<p.text.length)right=right.replace(/\s+[a-zA-Z]+$/u,"");
    const marked=document.createElement("mark");
    marked.textContent=quoteClean(current.replace(/([-‐])[ \t]*\r?\n[ \t]*(?=[a-z])/gu,"$1↵"));
    left=quoteClean(left);
    right=quoteClean(right);
    text.replaceChildren(left?left+" ":"",marked,right&&!/^[,.!?:;，。！]/u.test(right)?" "+right:right);
    if(!(flags&4))continue;
    button.dataset.compound="1";
    const words=explainBreaks(previous,current);
    if(words.length!==2)continue;
    const detail=document.createElement("span");
    detail.className="breakReading";
    detail.textContent="保留 "+words[0]+"　拼回 "+words[1];
    text.append(detail);
  }
}
