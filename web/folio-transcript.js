// Both editions must keep the dash. A single distinction in physical
// line breaking cannot overrule an edited sentence or another warning.
const phraseProofs=new WeakMap();
function phraseEligible(book,r){
  const {a,b}=book,x=r.from,y=chosen(r),c=r.choices[0];
  if(!x||!y||!c||y!==c.to||!originalCandidate(r)||r.choices.length!==1||
     !c.exact||c.evidence!=="quote"||c.readingChoice||!(c.context_score>=96)||
     r.type!=="Highlight"||r.action||r.byRule||r.changedHeading||r.patch||
     r.folioWitness||r.sameQuadKey||r.transformedQuad||r.readerLocked||r.readerHold||
     r.invalidTargets||r.frame||c.frame||r.paper?.blocked||r.paper?.role||
     r.replyTo||r.replies?.length||r.components||r.manual||r.brokenEdit||
     x.end-x.start<56||x.end-x.start>268||Math.abs(x.page-y.page)>8||
     plateFor(r)||marginNote(r)||frontWarnings.has(r)||frontReviewFacts.has(r)||
     a.signed||b.signed||a.failed.length||b.failed.length||b.outputUnavailable||
     b.inkStamps.has(y.page)||b.existing.some(u=>u.page===y.page)||
     !wrapSource(a,r,b)||!typeEligible(a,r,b,y)||!separatePlate(book.rows,r,y)||
     !reportIndex(a)||!reportIndex(b)||ownerAt(a,x)||ownerAt(b,y)||
     partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y)||wrapAlert(a,r,b,y)||
     prefixPreview(r)||excerptChange(r))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  return !!(p?.offsets&&q?.offsets&&equalView(p,q)&&!p.dynamic&&!q.dynamic&&
    !p.uncertain.length&&!q.uncertain.length&&!p.rotation&&!q.rotation&&
    p.unit===1&&q.unit===1&&r.quad.length<=64);
}
function phrasePending(r){
  return r.status==="review"&&r.risks?.length===1&&r.risks[0]==="typography"&&r.reason==="typography";
}
// Inspect the physical footer and printed folio in the source AND target.
// Capture at least the first three pages and the page containing the mark.
async function phraseImprint(book,idx){
  const p=book.pages[idx];
  if(!p?.offsets||p.rotation||p.dynamic||p.uncertain?.length||p.view[0]!==0||
     p.view[1]!==0||p.unit!==1||p.lines.length<4)return;
  const grid=await book.grid(idx);
  if(grid.length!==8*p.text.length)return;
  let address;
  for(let i=0;i<Math.min(4,p.lines.length-1);i++){
    const text=pageLabel(p,i);
    const id=text.match(/(?:^|\s)(https:\/\/doi\.org\/10\.[0-9]{4,7}\/[a-zA-Z0-9_/-]{2,60}\.\d{4,9})\.([1-9]\d?)$/u);
    if(!id)continue;
    const l=folioFrontLine(p,grid,i),q=folioFrontLine(p,grid,i+1);
    if(text.length>240||!l.clean||!q.clean||l.base<=0||l.base>.105*p.view[3]||
       l.left<0||l.left>.4*p.view[2]||l.right>p.view[2]||l.size<4||l.size>17||
       Math.abs(l.base-q.base)>.13*l.size||l.right>=q.left||
       pageLabel(p,i+1)!==(idx+1)+" of "+book.count)return;
    if(address&&(text!==address.text||Math.abs(l.left-address.left)>.02||
        Math.abs(l.base-address.base)>.02))return;
    address={key:id[1],version:+id[2],text,left:l.left,base:l.base};
  }
  return address;
}
async function samePhraseBook(book,pending,side,signal){
  if(book.count<4||book.count>500||book.pages.some(p=>!p?.offsets||p.rotation||
     p.dynamic||p.uncertain?.length||p.raw.length>80000)||
     book.pages.reduce((n,p)=>n+p.raw.length,0)>2300000)return;
  const ids=[0,1,2],stamps=new Set();
  let ref;
  for(const i of ids){
    signal.throwIfAborted();
    const t=await phraseImprint(book,i);
    if(!t||ref&&t.text!==ref.text)return;
    stamps.add(i);ref=t;
  }
  for(const r of pending){
    const i=(side?chosen(r):r.from).page;
    if(stamps.has(i))continue;
    signal.throwIfAborted();
    if((await phraseImprint(book,i))?.text===ref.text)stamps.add(i);
  }
  const core=transcript.literalBook(book.pages.map(p=>p.raw)),cache=new Map();
  const seen=book.pages.map(p=>p.text.toLowerCase().replace(/[-‐\u00ad]/gu,"")).join("");
  const at=i=>{
    if(!stamps.has(i))return;
    if(!cache.has(i)){
      const p=book.pages[i];
      cache.set(i,transcript.literalPage(core,i,p.text,p.raw,p.offsets,p.lines));
    }
    return cache.get(i);
  };
  return {ref,at,seen};
}
async function allowLiteralPhrases(book,signal){
  if(book!==project||book.readOnly||book.rows.length>1800)return;
  const {a,b,rows}=book;
  try{
    const pending=rows.filter(phrasePending);
    if(!pending.length||pending.length>64)return;
    const group=pending.filter(r=>phraseEligible(book,r));
    if(!group.length||group.length>32)return;
    const u=await samePhraseBook(a,group,0,signal);if(!u)return;
    const v=await samePhraseBook(b,group,1,signal);
    if(!v||u.ref.key!==v.ref.key||u.ref.version>=v.ref.version)return;
    const passed=[];
    for(const r of group){
      if(project!==book)return;
      signal.throwIfAborted();
      const x=r.from,y=chosen(r),c=r.choices[0];
      const p=u.at(x.page),q=v.at(y.page);if(!p||!q)continue;
      const text=a.pages[x.page].text.slice(x.start,x.end);
      const key=text.toLowerCase().replace(/[-‐\u00ad]/gu,"");
      if(key.length<50||[u,v].some(s=>s.seen.indexOf(key)<0||
          s.seen.indexOf(key)!==s.seen.lastIndexOf(key)))continue;
      const g=await a.grid(x.page),h=await b.grid(y.page);
      if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
         !shapeHits(a,g,x,r.quad))continue;
      capturePhrase(book,r,c,x,y,p,q,u.ref,v.ref);
      if(!transcript.literalPhrase(p,x.start,x.end,q,y.start,y.end,g,h))continue;
      passed.push({r,c,x:spanKey(x),y:spanKey(y)});
    }
    signal.throwIfAborted();
    if(project!==book||passed.some(t=>t.r.choices[0]!==t.c||!phrasePending(t.r)||
      !phraseEligible(book,t.r)||spanKey(t.r.from)!==t.x||spanKey(chosen(t.r))!==t.y))return;
    for(const t of passed){
      const r=t.r;
      phraseProofs.set(r,{book,c:t.c,x:t.x,y:t.y});
      r.status="same";r.reason="aligned";r.risks=[];r.batch=true;
    }
  }catch{signal.throwIfAborted()}
}
function literalStillValid(r){
  const f=phraseProofs.get(r);
  if(!f)return true;
  return !!(project===f.book&&r.status==="same"&&r.choices[0]===f.c&&
      r.from&&chosen(r)&&spanKey(r.from)===f.x&&spanKey(chosen(r))===f.y&&
      phraseEligible(f.book,r));
}

// Reader-only evidence. A different choice or manual target never
// inherits a previous comparison. Text here cannot grant batch permission.
const visibleMargins=new WeakMap();
function capturePhrase(book,r,c,x,y,p,q,u,v){
  const lines=transcript.literalContext(p,x.start,x.end,q,y.start,y.end);
  if(lines.length!==4||lines.some(t=>!t.trim()||t.length>320||
    /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufffd]/u.test(t)))return;
  const old=clipText(book.a,x),next=clipText(book.b,y);
  const join=old.replace(/([a-z][-‐])\s+(?=[a-z])/u,"$1");
  const printed=s=>s.trim().replace(/\s+/gu," ");
  if(printed(join)!==printed(next)||old===join)return;
  const changes=[];
  for(const i of [0,2]){
    if(lines[i]===lines[i+1])continue;
    const tidy=t=>(i===0?t.replace(/^[.!?]\s+/u,""):t).trim();
    const a=tidy(lines[i]),b=tidy(lines[i+1]);
    if(a&&b&&a!==b)changes.push([i===0?"前文":"后文",a,b]);
  }
  visibleMargins.set(r,{book,c,x:spanKey(x),y:spanKey(y),old,next,changes,first:u.version,last:v.version});
}
function phraseCompanion(r){
  const t=visibleMargins.get(r);
  if(!t||!originalCandidate(r)||project!==t.book||t.c!==r.choices[0]||
    !r.from||!chosen(r)||spanKey(r.from)!==t.x||spanKey(chosen(r))!==t.y||
    r.frame||r.patch||r.strokes||r.changedHeading||r.readOnly)return;
  if(!phraseProofs.has(r)&&!phrasePending(r))return;
  return t;
}
function phrasePreview(r,reading){
  const t=reading&&phraseCompanion(r);
  if(!t)return null;
  // Show the actual wrap, not a coloured edit to a letter.
  const old=esc(t.old).replace(/([a-z][-‐])\s+(?=[a-z])/u,
     '$1<span class="keptWrap" title="原稿在此换行" aria-label="原稿换行">↵</span><br>');
  return [old,esc(t.next),[]];
}
function addedWord(a,b){
  // One token may arrive with a verb inflection ("checked" -> "did
  // not check"). Report the token only. Do not infer a reversed claim.
  const tokens=t=>new Set(t.toLowerCase().match(/\p{L}+/gu)||[]);
  const p=tokens(a),q=tokens(b);
  const changed=["not","never","without","no","cannot","neither","nor"].filter(x=>p.has(x)!==q.has(x));
  if(changed.length!==1)return "";
  const word=changed[0];return (p.has(word)?"删去 ":"新增 ")+word;
}
function printNearby(container){
  const r=rowAt(),t=r&&phraseCompanion(r);
  if(!t)return;
  const heading=container.querySelector(".deskPage > .readLabel");
  if(!heading)return;
  // A publisher's running footer can be first in PDF reading order.
  const h=container.querySelector(".folioChange h3");
  if(h&&h.textContent==="页首第 1 行有变化"){
    const line=h.closest(".folioChange"),parts=[...line.querySelectorAll("bdi")];
    if(parts.length===2&&parts.every(d=>d.textContent.includes("doi.org/"))){
      h.textContent="页脚版次标记也有变化";
      if(t.changes.length){
        const section=document.createElement("div");
        section.className="imprintNote";
        section.textContent="页脚标注为第 "+t.first+" 版和第 "+t.last+" 版。";
        line.replaceWith(section);
      }
    }
  }
  if(!t.changes.length)return;
  const make=(name,text)=>{const o=document.createElement(name);if(text!==undefined)o.textContent=text;return o};
  const bundle=make("div");bundle.className="nearProof";
  for(const [side,a,b]of t.changes){
    const title=make("h3",side+"有改动");
    const number=citation.numberChange(a,b),cue=citation.cueChange(a,b)||addedWord(a,b);
    if(number||cue)title.append(make("strong",[number,cue].filter(Boolean).join(" · ")));
    bundle.append(title);
    const [old,next]=highlightDiff(a,b);
    for(const [label,text]of [["旧版",old],["新版",next]]){
      const p=make("p"),bdi=make("bdi");
      // highlightDiff escapes every token before inserting mark tags.
      bdi.innerHTML=text;p.append(make("span",label),bdi);bundle.append(p);
    }
  }
  const message=container.querySelector(".explain p");
  if(message&&!r.action&&!r.byRule)message.textContent="连字符保留了。请先核对高亮旁的改动，再决定是否保留笔记。";
  heading.after(bundle);
}
