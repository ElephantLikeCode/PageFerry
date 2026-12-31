// A first-page abstract may have moved below a new editorial box. Keep the
// source locator, risk calculation and alternative ordering intact. This pass
// promotes only exact, isolated scope holds. A separate check can also
// withdraw an automatic choice when the new front shows a concrete change.
const frontBalances=new WeakMap(),frontWarnings=new WeakMap();
const frontMessages=Object.freeze({
  "-1":"前几页印出的文献号不一致，或两稿的编号与版本不相符。请核实这是不是同一篇论文的修订稿。",
  "-2":"摘要里有相同的句子，但论文题名有改动。请确认原笔记仍适用。",
  "-3":"摘要中高亮附近的文字有变化。请连同前后句再读一次，尤其留意数字和否定词。",
  "-4":"新版里又出现了一处相同的文字。请核对笔记写在摘要还是其他段落。"
});
function folioFrontLine(p,grid,line){
  const a=p.lines[line],b=p.lines[line+1]??p.text.length;
  const u=a*8,h=grid[u+5],y=grid[u+1],x=grid[u];
  let clean=b>a&&b-a<=360&&Number.isFinite(h)&&h>0;
  let last=x;
  for(let i=a;i<b&&clean;i++){
    const k=8*i;
    for(let j=0;j<6;j++)if(!(Math.abs(grid[k+j])<100000))clean=false;
    if(Math.abs(grid[k+1]-y)>.16*h||Math.abs(grid[k+3]-y)>.16*h||
      Math.abs(grid[k+4])>.045*h||Math.abs(grid[k+5]-h)>.15*h||
      grid[k+2]<=grid[k]||i>a&&(grid[k]+.24*h<last||grid[k]-last>2.4*h))clean=false;
    last=grid[k+2];
  }
  return {first:p.offsets[a],left:x,base:y,size:h,right:last,clean};
}
async function frontImprint(book){
  if(book.count<4||book.count>500||book.failed.length||
     !book.pages.every(p=>p.offsets&&!p.dynamic&&!p.rotation&&!p.uncertain.length&&p.text.length<=80000))return;
  const base=book.pages[0];
  if(base.lines.length>210||base.lines.length<9||base.raw.length>32000||
     !base.raw.includes("https://doi.org/10.")||!/(?:^|\n)\s*(?:Abstract|ABSTRACT|摘要)\s*\n/u.test(base.raw))return;
  let total=0;
  for(const p of book.pages)if((total+=p.text.length)>2500000)return;
  // Counter verification has its own budget, outside the ordinary matcher.
  const separate={pages:book.pages,grid:i=>book.grid(i)};
  if(!await checkedCounter(separate,0))return;
  const foot=[];let firstLine,firstGrid;
  for(let i=0;i<3;i++){
    const p=book.pages[i];
    if(!equalView(base,p)||p.unit!==1||p.view[0]!==0||p.view[1]!==0||
       !(p.view[2]>240&&p.view[3]>360)||p.lines.length<6)return;
    const g=await book.grid(i);
    if(g.length!==8*p.text.length)return;
    if(!i)firstGrid=g;
    let stamp="",example,lineLabel;
    for(let k=0;k<Math.min(p.lines.length-1,4);k++){
      const title=pageLabel(p,k);
      const id=title.match(/(?:^|\s)(https:\/\/doi\.org\/10\.[0-9]{4,7}\/[a-zA-Z0-9._/-]{5,120})$/u)?.[1];
      if(!id)continue;
      const line=folioFrontLine(p,g,k);
      if(title.length>240||!line.clean||line.left<0||line.left>p.view[2]*.4||
        line.right>p.view[2]||line.base<1||line.base>p.view[3]*.105||
        line.size<4||line.size>17||pageLabel(p,k+1)!==(i+1)+" of "+book.count||
        Math.abs(g[8*p.lines[k+1]+1]-line.base)>.13*line.size||
        line.right>=g[8*p.lines[k+1]])return;
      if(stamp){
        // Some sheets repaint the same footer in the same coordinates.
        // A distinct or slightly shifted second label remains a veto.
        if(i===0||stamp!==id||title!==lineLabel||!example||
           ["base","left","right","size"].some(k=>Math.abs(line[k]-example[k])>.02))return;
        example=null;continue;
      }
      example=line;stamp=id;lineLabel=title;
      if(!i)firstLine=title;
      else if(title!==firstLine&&id===foot[0])return;
    }
    if(!stamp)return;
    foot.push(stamp);
  }
  const rows=Array.from(base.lines,(_,i)=>folioFrontLine(base,firstGrid,i));
  // Include cross-page repetitions when vetoing a passage. A second occurrence
  // in an editor's summary is disqualifying even if it is ranked lower.
  const flat=book.pages.map(p=>p.text).join("");
  return {detail:{raw:base.raw,rows,foot},grid:firstGrid,flat};
}
function coverClaim(book,r){
  const {a,b}=book,x=r.from,c=r.choices[0],y=chosen(r);
  return !!(r.type==="Highlight"&&r.status==="review"&&r.reason==="scope"&&
    r.risks.length===1&&r.risks[0]==="scope"&&r.choices.length===1&&
    c?.exact&&c.evidence==="quote"&&!c.readingChoice&&c.context_score>=94&&
    x?.page===0&&y?.page===0&&x.end-x.start>=20&&x.end-x.start<=245&&
    originalCandidate(r)&&!r.action&&!r.byRule&&!r.changedHeading&&!r.folioWitness&&
    !r.readerLocked&&!r.readerHold&&!r.invalidTargets&&!r.sameQuadKey&&!r.transformedQuad&&
    !r.paper?.role&&!r.paper?.blocked&&!r.frame&&!c.frame&&!b.inkStamps.has(0)&&
    !b.existing.some(t=>t.page===0)&&wrapSource(a,r,b)&&typeEligible(a,r,b,y)&&
    equalView(a.pages[0],b.pages[0])&&reportIndex(a)&&reportIndex(b)&&
    !partAt(a,x)&&!partAt(b,y)&&!reviewMove(a,x,b,y)&&!wrapAlert(a,r,b,y));
}
function articleExclusive(rows,r){
  for(const u of rows){
    if(u===r||!SUPPORTED.includes(u.type))continue;
    for(const next of [false,true]){
      const point=next?chosen(r):r.from;
      const possible=next?[chosen(u),...u.choices.map(c=>c.to)]:[u.from];
      if(!point)return false;
      for(const other of possible){
        if(!other)continue;
        if(!Number.isInteger(other.page)||other.page<0)return false;
        // Claims on later sheets, including parts or tails continuing
        // forwards, cannot cover a word on the first sheet.
        if(other.page>0){
          if(other.tail&&!(other.tail.page>0))return false;
          continue;
        }
        if(other.parts||other.tail||other.page!==point.page)return false;
        if(other.pin||other.patch||!Number.isInteger(other.start)||!Number.isInteger(other.end)||
          other.end<=other.start||other.start<point.end&&other.end>point.start)return false;
      }
    }
  }
  return true;
}
function frontSlice(doc,info,t,key,allowCopy=false){
  const p=doc.pages[0],start=p.offsets[t.start];
  let end=p.offsets[t.end];
  if(!Number.isInteger(start)||!Number.isInteger(end)||end<=start||end>p.raw.length||
     t.start&&p.offsets[t.start-1]===start||end===p.offsets[t.end-1]||
     !doc.core.reversible(info.grid,t.start,t.end))return;
  while(end>start&&/\s/u.test(p.raw[end-1]))end--;
  const q=info.flat.indexOf(key);
  if(p.text.slice(t.start,t.end)!==key||q<0||
     !allowCopy&&(q!==t.start||info.flat.indexOf(key,q+1)>=0)||
     p.raw.slice(start,end)!==clipText(doc,t))return;
  return JSON.stringify({...info.detail,start,end});
}
function frontRecheck(r){
  const x=r.from,y=chosen(r);
  return r.type==="Highlight"&&r.status==="same"&&r.batch&&!r.action&&
    r.choices[0]?.exact&&originalCandidate(r)&&x?.page===0&&y?.page===0&&
    x.end-x.start>=20&&x.end-x.start<=245&&
    [x,y].every(p=>!p.tail&&!p.parts&&!p.patch&&!p.pin);
}
async function measureFront(loaded,signal){
  if(loaded.readOnly||loaded.rows.length>1800||loaded.b.signed||loaded.b.outputUnavailable)return;
  const {a,b}=loaded;
  try{
    const possible=loaded.rows.filter(r=>r.from?.page===0&&(frontRecheck(r)||r.reason==="scope"&&coverClaim(loaded,r)));
    if(!possible.length||possible.length>36)return;
    const left=await frontImprint(a);signal.throwIfAborted();
    if(!left)return;
    const right=await frontImprint(b);signal.throwIfAborted();
    if(!right)return;
    for(const r of possible){
      const recheck=frontRecheck(r);
      if(!recheck&&!articleExclusive(loaded.rows,r))continue;
      const x=r.from,y=chosen(r);
      if(!shapeHits(a,left.grid,x,r.quad))continue;
      const key=a.pages[0].text.slice(x.start,x.end);
      if((key.match(/\p{L}/gu)||[]).length<15)continue;
      const old=frontSlice(a,left,x,key,recheck),fresh=frontSlice(b,right,y,key,recheck);
      if(!old||!fresh)continue;
      const copied=recheck&&left.flat.lastIndexOf(key)===x.start&&left.flat.indexOf(key)===x.start&&
        right.flat.indexOf(key)!==right.flat.lastIndexOf(key);
      const check=frontPageText.compareCovers(old,fresh,Number(copied));
      if(!copied&&check?.length===1&&[-2,-3].includes(check[0])){
        try{noteMargin(r,old,fresh,left,right,key)}catch{marginNotes.delete(r)}
      }
      if(recheck){
        if(check?.length===1&&frontMessages[check[0]]){
          frontWarnings.set(r,frontMessages[check[0]]);
          // An absent manual suggestion must never change the automatic outcome.
          if(check[0]===-2&&!copied){
            try{testTitleItem(loaded,r,left,right,key)}catch{frontReviewFacts.delete(r)}
          }
        }
        continue;
      }
      // The title and the position in the document may have changed
      // together. This can add a question, never an automatic placement.
      if(check?.length===1&&check[0]===-2&&!copied){
        try{
          testTitleItem(loaded,r,left,right,key,true);
          if(frontReviewFacts.has(r))frontWarnings.set(r,frontMessages[-2]);
        }catch{frontReviewFacts.delete(r)}
      }
      if(check?.length===2&&check[0]>=64&&check[1]>=64){
        frontBalances.set(r,{first:r.choices[0],x:spanKey(x),y:spanKey(y),before:check[0],after:check[1]});
      }
    }
  }catch{
    for(const r of loaded.rows){frontBalances.delete(r);frontReviewFacts.delete(r)}
    signal.throwIfAborted();
  }
}
function firstPageStillFits(r){
  if(r.reason!=="abstract_position")return true;
  const fact=frontBalances.get(r);
  return !!(fact&&project&&r.choices.length===1&&fact.first===r.choices[0]&&
    r.chosen===0&&!r.manual&&r.from&&chosen(r)&&fact.x===spanKey(r.from)&&
    fact.y===spanKey(chosen(r))&&articleExclusive(project.rows,r));
}
function allowFrontCopy(book){
  for(const r of book.rows){
    if(frontWarnings.has(r)&&frontRecheck(r)){
      r.reason="surrounding";r.status="review";r.risks=["surrounding"];r.batch=false;
      continue;
    }
    const fact=frontBalances.get(r);
    if(!fact)continue;
    try{
      if(book!==project||!coverClaim(book,r)||fact.first!==r.choices[0]||
        fact.x!==spanKey(r.from)||fact.y!==spanKey(chosen(r))||prefixPreview(r)||excerptChange(r))continue;
      r.reason="abstract_position";r.status="same";r.risks=[];r.batch=true;
    }catch{frontBalances.delete(r)}
  }
}
