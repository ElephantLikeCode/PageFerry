// Render evidence after the reader has completed. Inspect only cached
// observations of the selected pages. Never fetch a new grid, infer a
// label from page numbers alone, or change the decision here.
function counterEvidence(row){
  if(!row||row.status!=="same"||!originalCandidate(row)||
     !["paragraph_proof","retained_hyphen"].includes(row.reason))return "";
  const {a,b}=project,x=row.from,y=chosen(row);
  if(!x||!y||x.parts||y.parts||x.pin||y.pin||x.tail||y.tail)return "";
  const observed=(book,i)=>{
    const cache=counterObservations.get(book);
    if(!cache||book.pages.length<4)return;
    const first=Math.max(0,Math.min(i-1,book.pages.length-3));
    const triple=[0,1,2].map(d=>cache.get(first+d));
    return triple.every(Boolean)?citation.counterRun(i,...triple):null;
  };
  const left=observed(a,x.page),right=observed(b,y.page);
  if(!left||!right||!citation.onlyCounterChanged(left,nearSection(a,x),right,nearSection(b,y)))return "";
  const l=(x.page+1)+" of "+a.pages.length,r=(y.page+1)+" of "+b.pages.length;
  if(l===r)return "";
  const text=row.reason==="retained_hyphen"?"单词换了行，连字符仍在。":"选区和两侧文字相符。";
  return text+"两版各核对了连续三页，"+l+" 和 "+r+" 都印在右下角。";
}

// A text extractor can put a footer ahead of the real title. In a
// review, preserve the counter pair but put the other change first.
// Both values are generated from the active candidate's page indices.
// These display hints have no effect on confidence or on the saved PDF.
function compareFrontLines(from,to,slots){
  const left=(from.page+1)+" of "+project.a.pages.length;
  const right=(to.page+1)+" of "+project.b.pages.length;
  const best=items=>items.sort((a,b)=>b.weight-a.weight||a.k-b.k)[0].html;
  const body=slots.filter(x=>!x.counter);
  if(!body.length||body.length===slots.length)return best(slots);
  const caption='<div class="frontCounter">同页另有　<bdi>'+esc(left)+' → '+esc(right)+'</bdi></div>';
  const section=best(body);
  return section.replace(/<\/section>$/u,()=>caption+"</section>");
}

function shortFrontTitle(a,b){
  return [a,b].every(t=>t.length>=3&&t.length<=48&&/^[\p{Lu}\p{Lt}\p{Lo}]/u.test(t)&&
    !/[.,;!?，。；！？-]$/u.test(t)&&!/[\r\n\u202a-\u202e\u2066-\u2069]/u.test(t));
}

// The note can explain why the heading matters. Keep one editable copy
// in DOM reading order. A long note or a discussion stays in its thread.
function besideTitle(container,row){
  const heading=container.querySelector(".frontCounter")?.closest(".folioChange");
  if(!heading||!row.body||row.body.length>88||/[\r\n]/u.test(row.body)||
     row.replies?.length||row.manual||row.strokes||row.readerLocked)return;
  const note=container.querySelector(".readerNotes > section.note");
  if(!note||!note.querySelector(".noteMain p"))return;
  note.classList.add("underTitle");
  heading.after(note);
}
