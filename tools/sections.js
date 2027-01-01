// Supplement the structural outline, never replace it. Re-read each
// heading from the page, require explicit numbers in both sections.
function numberedOwner(book,z){
  const direct=originalOwner(book,z);
  if(direct)return direct;
  const role=partAt(book,z),reply=role==="reply";
  if(!reply&&role!=="report")return 0;
  const idx=reportIndex(book),p=book.pages[z.page],line=p.lines.findLastIndex(n=>n<=z.start);
  if(!idx||line<0)return 0;
  const path=JSON.parse(citation.reviewLabels(idx,z.page,line));
  if(!Array.isArray(path)||!path.length||path.length>3)return 0;
  const clean=s=>s.replace(/\s+/gu,"").replace(/[：:]$/u,"").toLowerCase();
  const labels=[];
  let last=-1,previous=-1;
  for(const [n,k,title]of path){
    const leaf=book.pages[n],start=leaf?.lines?.[k],end=leaf?.lines?.[k+1]??leaf?.text?.length;
    if(!leaf||leaf.rotation||leaf.dynamic||!Number.isInteger(start)||!Number.isInteger(end)||end-start>100||
       n>z.page||z.page-n>8||n===z.page&&k>=line||n<last||n===last&&k<=previous)return 0;
    const printed=clean(describe(leaf,start,end));
    if(!printed||printed!==clean(title))return 0;
    labels.push(printed);last=n;previous=k;
  }
  if(labels.length===1&&last===z.page&&labels[0]===(reply?"作者回复":"公开评审意见")){
    // Recognise only a complete, explicitly headed, single-page block.
    // Do not infer the owner of the next page by carrying the last number.
    const numbers=[],positions=[];
    for(let k=previous+1;k<p.lines.length;k++){
      const label=clean(describe(p,p.lines[k],p.lines[k+1]??p.text.length));
      if(/^(?:作者回复|公开评审意见|评审意见|审稿意见|修改说明|参考文献|编者按|编辑意见)$/u.test(label))return 0;
      if(!/^(?:审稿人|评审人|审稿专家|审稿意见|回应审稿人)/u.test(label))continue;
      const result=label.match(/^(?:审稿人|评审人)#?([1-9][0-9]?)(?:意见|（公开评审）|\(公开评审\))$/u);
      if(!result)return 0;
      numbers.push(Number(result[1]));positions.push(k);
    }
    const finish=p.lines.findLastIndex(n=>n<z.end);
    return sectionOwner(reply,localOwner(numbers,positions,line,finish),0);
  }
  if(!reply||labels[0]!=="authorresponse"||labels.length<2)return 0;
  const match=labels.at(-1).match(/^reviewer#([1-9][0-9]?)(?:\(publicreviews?\))?$/u);
  if(!match)return 0;
  let previousAdvice=0;
  if(labels.length===3){
    const prior=labels[1].match(/^reviewer#([1-9][0-9]?)\(recommendationsfortheauthors\)$/u);
    if(!prior)return 0;
    previousAdvice=Number(prior[1]);
  }
  return sectionOwner(true,Number(match[1]),previousAdvice);
}

// A local heading that no longer identifies the same review must
// not inherit an automatic choice solely because its neighbours agree.
// Apply only to explicit Chinese review sheets. Do not unlock any row.
function checkReviewNames(book){
  if(!book||book.isDemo||!book.a?.pages)return;
  const pages=new Set();
  for(const [i,p]of book.a.pages.entries()){
    if(p?.raw&&/公\s*开\s*评\s*审\s*意\s*见/u.test(p.raw)&&
       /(?:审稿人|评审人)\s*#?\s*[1-9]/u.test(p.raw.replace(/\s+/gu,"")))pages.add(i);
  }
  if(!pages.size)return;
  for(const r of book.rows){
    if(!pages.has(r.from?.page)||r.type!=="Highlight"||r.status==="unsupported"||
       r.readerHold||!r.choices?.length||r.from.parts||r.from.tail||r.from.patch||r.from.pin)continue;
    let conflict=false;
    try{
      if(partAt(book.a,r.from)!=="report")continue;
      const by=numberedOwner(book.a,r.from),at=chosen(r);
      conflict=!(by>0&&at&&numberedOwner(book.b,at)===by);
    }catch{conflict=true}
    if(!conflict)continue;
    r.batch=false;
    if(r.status==="same"){r.status="review";r.reason="review_context"}
    if(r.status==="review"&&r.risks&&!r.risks.includes("review_context")){
      r.risks=[...r.risks,"review_context"];
    }
  }
}
