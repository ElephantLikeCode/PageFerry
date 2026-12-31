// Check two independent passages in both books before allowing a reader
// to inspect one proposed occurrence of a repeated compound. The holding
// tables are private to this comparison and never serialized as choices.
const wordBalances=new WeakMap();
const anchorBanks=new WeakMap(),anchorPages=new WeakMap();
function addressForAnchors(book,s){
  const block=plainCompoundWindow(book,s);
  if(!block)return;
  const p=book.pages[s.page],start=p.offsets[s.start];
  const word=block[1];
  if(!/^[A-Za-z]{2,24}[-‐]\n?[A-Za-z]{2,24}$/u.test(word)||word.length<8)return;
  if(uncertainAt(p,{start:Math.max(0,s.start-128),end:Math.min(p.text.length,s.end+128)}))return;
  return [s.page,start,start+word.length];
}
function indexForAnchors(book){
  if(!anchorBanks.has(book)){
    const pages=book.pages;
    const table=pages.every(p=>typeof p.raw==="string"&&!p.dynamic)?
      windowAnchors.anchorBook(pages.map(p=>p.raw)):null;
    anchorBanks.set(book,table);
  }
  return anchorBanks.get(book);
}
// Counter lookups have a separate read budget. Keep the original
// counter and candidate ordering independent of these optional checks.
function counterBook(book){
  let item=anchorPages.get(book);
  if(!item){
    item=Object.create(book);
    item.grid=i=>book.grid(i);
    anchorPages.set(book,item);
  }
  return item;
}
// Enrich a pending choice only after the original matcher has finished.
// Compare the nearest physical heading too. A contradiction here requires
// jumping out to the actual pages, even if the local excerpts are unique.
const titleChecks=new WeakMap();
async function headingPair(a,x,g,b,y,h){
  const l=counterBook(a),r=counterBook(b);
  const em=g[8*x.start+5],en=h[8*y.start+5];
  const u=await sectionOver(l,x,em),v=await sectionOver(r,y,en);
  const conflict=!!(u&&v&&u[0]!==v[0]);
  const chain=!!(u&&v&&!conflict&&Math.abs(em-en)<=.14*em&&u[2]===v[2]&&
    !ownerAt(a,x)&&!ownerAt(b,y)&&oneTitle(l,u[0],titleChecks)&&oneTitle(r,v[0],titleChecks)&&
    await sameParent(l,u,em,r,v,en));
  return {titles:[u,v].map(t=>t?[t[0],t[1]+1]:null),conflict,chain};
}
async function checkPrintRuns(loaded,signal){
  const {a,b,rows}=loaded;
  if(loaded.readOnly||a.count+b.count>1200||a.failed.length||b.failed.length||
    b.signed||b.outputUnavailable)return;
  let left=160;
  for(const r of rows){
    if(r.type!=="Highlight"||r.status!=="review"||r.reason!=="typography"||
       r.risks?.length!==1||r.risks[0]!=="typography"||
       !originalCandidate(r)||r.action||r.choices.length>12||!r.from||
       r.from.end-r.from.start>49||r.from.end-r.from.start<8)continue;
    if(left--<=0)return;
    signal.throwIfAborted();
    if((left+1)%16===0)await nextPaint();
    // An unavailable grid can only remove a hint. Keep the original
    // decisions and propagate cancellation, even halfway through a page.
    try{await examineWordPair(a,r,b,chosen(r))}
    catch{signal.throwIfAborted();wordBalances.delete(r)}
  }
}
async function examineWordPair(a,r,b,y){
  const x=r.from,c=r.choices[0];
  if(!c||!c.exact||c.evidence!=="quote"||!x||!y||r.type!=="Highlight"||
     r.action||r.body?.length>1000||c.readingChoice||
     !(c.context_score>=92)||r.changedHeading||Math.abs(x.page-y.page)>6||
     !wrapSource(a,r,b)||!typeEligible(a,r,b,y)||r.byRule||r.invalidTargets||
     r.readerLocked||r.readerHold||r.choices.length>12||
     r.folioWitness||r.transformedQuad||r.sameQuadKey||r.paper?.role||r.paper?.blocked||
     b.inkStamps.has(y.page)||b.existing.some(t=>t.page===y.page)||
     r.choices.slice(1).some(t=>!(c.context_score-t.context_score>=24)))return;
  const i=addressForAnchors(a,x),j=addressForAnchors(b,y);
  if(!i||!j||j[2]-j[1]===i[2]-i[1])return;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!equalView(p,q)||!reportIndex(a)||!reportIndex(b)||partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y)||wrapAlert(a,r,b,y))return;
  const prev=indexForAnchors(a),next=indexForAnchors(b);
  if(!prev||!next)return;
  const d=windowAnchors.checkAnchors(prev,i,next,j);
  if(d?.length!==3)return;
  const g=await a.grid(x.page),h=await b.grid(y.page);
  if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return;
  const display=citation.sameDisplayTitles(printLayout(p),x.start,printLayout(q),y.start,g,h);
  const shared=sharedOwner(a,x,b,y);
  const counter=!shared&&!ownerAt(a,x)&&!ownerAt(b,y)&&
    await sameExceptLeaves(counterBook(a),x,counterBook(b),y);
  const {titles,conflict,chain}=await headingPair(a,x,g,b,y,h);
  const headings=!conflict&&(display&&(shared||counter)||chain);
  const group=headings&&Math.abs(x.page-y.page)<=3&&c.context_score>=94;
  const [before,after]=d;
  const old=clipText(a,x),fresh=clipText(b,y);
  wordBalances.set(r,{first:c,x:spanKey(x),y:spanKey(y),before,after,old,fresh,
    headings,titles,conflict,chain,group,count:r.choices.length,context:c.context_score,
    alternatives:r.choices.map(t=>[t,spanKey(t.to),t.context_score])});
}
function stableFlanks(r){
  const t=wordBalances.get(r);
  if(!t||t.first!==r.choices[0]||r.choices.length!==t.count||r.type!=="Highlight"||
     r.status!=="review"||r.reason!=="typography"||r.risks.length!==1||
     r.risks[0]!=="typography"||!cutPending(r)||r.readerHold||r.readerLocked||r.byRule||
     r.changedHeading||r.paper?.role||r.paper?.blocked||r.transformedQuad||r.sameQuadKey||
     !t.first.exact||t.first.evidence!=="quote"||t.first.context_score!==t.context||
     t.alternatives.some(([v,key,score],i)=>v!==r.choices[i]||spanKey(v.to)!==key||v.context_score!==score)||
     r.body?.length>1000||t.x!==spanKey(r.from)||t.y!==spanKey(chosen(r)))return;
  const {a,b}=project;
  const x=r.from,y=chosen(r);
  if(!wrapSource(a,r,b)||!typeEligible(a,r,b,y)||!validTarget(b,r,y)||reviewMove(a,x,b,y)||
     wrapAlert(a,r,b,y)||partAt(a,x)||partAt(b,y)||b.inkStamps.has(y.page)||
     b.existing.some(z=>z.page===y.page)||prefixPreview(r)||excerptChange(r)||
     clipText(a,x)!==t.old||clipText(b,y)!==t.fresh)return;
  return t;
}
function wordNote(t){
  const pages=[...new Set(t.alternatives.slice(1).map(([item])=>item.to.page+1))].sort((a,b)=>a-b);
  const places=pages.length&&pages.length<=4&&pages.every(p=>Number.isInteger(p)&&p>0)?
    "另见第 "+pages.join("、")+" 页。":"";
  const rest=t.count>1?"第 1 个候选，共 "+t.count+" 个。"+places:"";
  if(t.conflict)return "两版前方的标题有出入，请单独核对。";
  return rest+"词前、词后各有一段原文，在两版中都只出现一次。"+
    (t.headings?"":"还需核对章节。");
}
function multipleHint(kind){
  switch(kind){
    case "before": return "首个候选的前文有改动，另有其他位置";
    case "after": return "首个候选的后文有改动，另有其他位置";
    case "both": return "首个候选的前后文都有改动，另有其他位置";
    case "selection": return "首个候选的选区有改动，另有其他位置";
    default: return "有多个候选位置";
  }
}
function wordTitle(t,i){
  if(!t)return "";
  const title=t.titles[i];
  const place=title?"前方标题线索 · 第 "+title[1]+" 页":"未辨出前方标题";
  return '<div class="anchorTitle"><span>'+place+'</span>'+
    (title?'<bdi>'+esc(title[0])+'</bdi>':"")+'</div>';
}
function wordSource(t){
  if(!t)return "";
  if(t.conflict)return '<div class="anchorConflict">'+[0,1].map(i=>
    '<p>'+(i?"新":"旧")+' · 第 '+t.titles[i][1]+' 页　<bdi>'+esc(t.titles[i][0])+'</bdi></p>'
  ).join("")+'</div>';
  const proven=t.chain&&t.titles[0]&&t.titles[1];
  return '<p class="slipNote">'+esc(wordNote(t))+'</p>'+
    (proven?'<p class="anchorPlace">前方标题　<bdi>'+esc(t.titles[0][0])+'</bdi></p>':"");
}
function protectedMarks(book){
  // Include every current range. A true collision, even with an earlier
  // user choice or a wider span, rules out both proposed destinations.
  if(!book.rows.some(r=>!r.action&&wordBalances.has(r)))return null;
  const blocked=new Set();
  for(const dest of [false,true]){
    const refs=[],marks=[];
    for(const r of book.rows){
      if(!SUPPORTED.includes(r.type)||r.action==="drop")continue;
      const t=dest?chosen(r):r.from;
      if(!t)continue;
      if(t.pin||t.patch||t.parts||t.tail||!checkSpan(dest?book.b:book.a,t))return null;
      refs.push(r);marks.push([t.page,t.start,t.end]);
    }
    if(!refs.length)continue;
    const flags=chapterReader.overlappingClaims(marks);
    if(flags.length!==refs.length)return null;
    for(const [k,row]of refs.entries())if(flags[k])blocked.add(row);
  }
  return blocked;
}
