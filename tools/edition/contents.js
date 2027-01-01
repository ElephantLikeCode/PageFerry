// Only a reply-free highlight in an actual section heading can pass this
// additional check. The ordinary proof reader, undo and save checks still apply.
const headingTransfer=(()=>{
  const verified=new WeakMap();
  const unsafe=/[\u0000-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ue000-\uf8ff\ufeff\ufffd]/u;
  function collect(book,intern){
    if(book.count<8||book.count>650||book.pages.some(p=>!p||!p.offsets||!p.lines||p.rotation||p.dynamic||p.unit!==1)||
       book.pages.reduce((v,p)=>v+p.raw.length,0)>2600000)return;
    const tape=[],lines=[],titles=new Map(),pages=new Map();
    for(const [page,p]of book.pages.entries()){
      for(const [line,start]of p.lines.entries()){
        const end=p.lines[line+1]??p.text.length;
        if(end-start<4||end-start>170||p.offsets[end]-p.offsets[start]>290)continue;
        const raw=describe(p,start,end);
        if(unsafe.test(raw))continue;
        const value=raw.replace(/ +/gu," ");
        const toc=value.match(/^(.+?) *(?:\. *){4,}([1-9]\d{0,3})$/u);
        const title=toc?toc[1].trim():value;
        const named=title.match(/^((?:[1-9][0-9]{0,2}|[A-Z])(?:\.[0-9]{1,3}){1,4})\.? +(.{2,100})$/u);
        if(!named||title.includes("..")||(named[2].match(/\p{Letter}/gu)||[]).length<2)continue;
        const number=named[1],tok=intern("number",number),idx=lines.length;
        if(idx>=4000)return;
        lines.push({page,line,start,end,title,raw,number});
        tape.push(tok,intern("title",title),intern("block",number.split(".")[0]),page+1,toc?+toc[2]:0);
        if(toc){
          pages.set(tok,pages.has(tok)?null:idx);
        }else titles.set(page+" "+line,idx);
      }
    }
    if(lines.length<20)return;
    return {lines,tape:new Int32Array(tape),pages,titles};
  }
  // Numerical navigation can be copied between unrelated books. Remove it
  // and require independent, distinctive prose in the same local sections.
  // This filter can decline a heading. It cannot identify or move a highlight.
  function sections(book,data){
    const chunks=Array(data.lines.length).fill(""),whole=[];
    let slot=null;
    for(const [i,p] of book.pages.entries()){
      const page=[];
      for(const [j,lo]of p.lines.entries()){
        const ix=data.titles.get(i+" "+j);
        if(ix!==undefined){slot=ix;continue}
        if(slot===null)continue;
        const hi=p.lines[j+1]??p.text.length;
        if(hi-lo<6||hi-lo>225||p.offsets[hi]-p.offsets[lo]>490)continue;
        const s=describe(p,lo,hi);
        if(unsafe.test(s)||/\. *\. *\.|\.{2,}|(?:https?:\/\/|\bwww\.)/iu.test(s))continue;
        const words=s.replace(/[^\p{Letter}\p{M}]/gu,"");
        if(words.length<9)continue;
        page.push(words);
        if(i-data.lines[slot].page<3&&chunks[slot].length<1650)chunks[slot]+=words;
      }
      whole.push(page.join(""));
    }
    return {chunks,whole:whole.join("")};
  }
  function related(a,b,old,fresh,target){
    const l=sections(a,old),r=sections(b,fresh),cache=new Map();
    let limit=260;
    function anchor(i){
      if(cache.has(i))return cache.get(i);
      const j=target[i]-1,u=l.chunks[i],v=r.chunks[j];
      if(!u||!v||j<0)return false;
      const steps=Math.min(34,Math.ceil(u.length/12));
      // At most one full-document uniqueness search per matching location,
      // bounded even for a manual full of repeated footers.
      let hits=0;
      for(let t=0;t<steps&&hits<4;t++){
        const pos=t<8?t*9:72+Math.floor((t-8)*Math.max(12,(u.length-95)/26));
        const probe=u.slice(pos,pos+42);
        const han=(probe.match(/\p{Script=Han}/gu)||[]).length;
        const token=han>=14?probe.slice(0,22):probe;
        if(token.length<(han>=14?22:42)||new Set(token).size<10||!v.includes(token))continue;
        if(!limit)break;
        hits++;limit--;
        if(oneCitation(l.whole,token)&&oneCitation(r.whole,token)){
          cache.set(i,true);return true;
        }
      }
      cache.set(i,false);return false;
    }
    const ids=[];
    for(let i=0;i<target.length;i++)if(target[i]>0)ids.push(i);
    const left=new Set(),right=new Set(),chapters=new Set();
    const trials=Math.min(ids.length,48);
    for(let n=0;n<trials;n++){
      const k=ids[Math.floor(n*(ids.length-1)/Math.max(1,trials-1))];
      if(!anchor(k))continue;
      left.add(old.lines[k].page);right.add(fresh.lines[target[k]-1].page);
      chapters.add(old.tape[k*5+2]);
    }
    if(left.size<5||right.size<5||chapters.size<2||cache.size>0&&
       Array.from(cache.values()).filter(Boolean).length*3<trials)return;
    return anchor;
  }
  function matches(a,b){
    const ids=new Map();
    const intern=(kind,value)=>{
      const name=kind+" "+value;
      if(!ids.has(name))ids.set(name,ids.size+1);
      return ids.get(name);
    };
    const old=collect(a,intern),fresh=collect(b,intern);
    if(!old||!fresh)return;
    const target=pairedTitleLines(old.tape,fresh.tape);
    if(!target.some(n=>n>0))return;
    const corroborate=related(a,b,old,fresh,target);
    if(!corroborate)return;
    const fetch=(book,data,x)=>{
      const p=book.pages[x.page],k=p.lines.findLastIndex(z=>z<=x.start);
      const id=data.titles.get(x.page+" "+k),line=data.lines[id];
      if(!line||x.end>line.end||x.start<line.start||x.end<=x.start)return;
      const index=data.lines[data.pages.get(data.tape[id*5])];
      if(!index||index.page>=x.page||index.title!==line.title)return;
      const list=book.pages[index.page];
      if(uncertainAt(p,line)||uncertainAt(list,index))return;
      return {p,id,index,line};
    };
    return (x,y)=>{
      const l=fetch(a,old,x),r=fetch(b,fresh,y);
      if(!l||!r||target[l.id]!==r.id+1||!corroborate(l.id)||l.line.raw!==r.line.raw||
         x.start-l.line.start!==y.start-r.line.start||x.end-l.line.start!==y.end-r.line.start||
         l.p.offsets[x.start]-l.p.offsets[l.line.start]!==r.p.offsets[y.start]-r.p.offsets[r.line.start]||
         l.p.offsets[x.end-1]-l.p.offsets[l.line.start]!==r.p.offsets[y.end-1]-r.p.offsets[r.line.start])return;
      return [l,r];
    };
  }
  function ready(book,r){
    const {a,b,rows}=book,x=r.from,c=r.choices?.[0],y=chosen(r);
    const safe=t=>["short","scope","weak","many"].includes(t);
    if(book!==project||book.isDemo||book.readOnly||!r.preselect||r.type!=="Highlight"||
       r.status!=="review"||r.manual||r.action||r.byRule||!x||!y||c?.to!==y||!c.exact||
       !originalCandidate(r)||c.evidence!=="quote"||c.readingChoice||!safe(r.reason)||
       !r.risks?.length||!r.risks.every(safe)||r.readerLocked||r.readerHold||r.folioWitness||
       r.transformedQuad||r.sameQuadKey||r.invalidTargets||r.replies?.length||r.paper?.blocked||
       r.paper?.role||r.body?.length>2000||r.quad?.length>32||rows[r.index]!==r||
       a.signed||a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||b.existing.some(u=>u.page===y.page)||
       plateFor(r)||marginNote(r)||wordBalances.has(r)||frontReviewFacts.has(r)||frontWarnings.has(r)||
       contactProofs.has(r)||contactDisputes.has(r)||passageProofs.has(r)||enclosureChecks.has(r)||
       liveCitation(r)||citationBlocked.has(r)||prefixPreview(r)||excerptChange(r)||
       !typeEligible(a,r,b,y)||!separatePlate(rows,r,y)||!verifiedIssueLine(book,r)||
       !reportIndex(a)||!reportIndex(b)||partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y))return false;
    const p=a.pages[x.page],q=b.pages[y.page],s=clipText(a,x);
    if(!p?.offsets||!q?.offsets||!equalView(p,q)||s!==clipText(b,y)||!/\p{Letter}/u.test(s)||
       (s.length<3&&!/\p{Script=Han}/u.test(s))||unsafe.test(s))return false;
    if(editionMemo.refersToLayout(r.body))return false;
    const l=proofWindow(a,x),h=proofWindow(b,y);
    return !!(l&&h&&!sentenceEvidence.refers(l,h,r.body||""));
  }
  async function check(book,signal){
    if(project!==book||book.rows.length>1000||book.a.count<8||book.b.count<8)return;
    try{
      const picks=book.rows.filter(r=>ready(book,r));
      if(!picks.length||picks.length>140)return;
      const {a,b}=book,resolve=matches(a,b);
      if(!resolve)return;
      const approved=[];
      for(const r of picks){
        signal.throwIfAborted();
        if(project!==book)return;
        const x=r.from,y=chosen(r),where=resolve(x,y);
        if(!where)continue;
        const [l,t]=where,g=await a.grid(x.page),h=await b.grid(y.page);
        const left=folioFrontLine(l.p,g,l.line.line),right=folioFrontLine(t.p,h,t.line.line);
        if(!left.clean||!right.clean||left.size<6||right.size<6||left.size>40||right.size>40||
           Math.abs(Math.log(left.size/right.size))>.18)continue;
        if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||!shapeHits(a,g,x,r.quad))continue;
        const shape=quadFrom(b,y,h);
        if(!safeQuad(shape)||!shapeHits(b,h,y,shape))continue;
        approved.push([r,{book,c:r.choices[0],x:spanKey(x),y:spanKey(y),body:r.body}]);
      }
      signal.throwIfAborted();
      if(project===book)for(const [r,t]of approved)verified.set(r,t);
    }catch(error){signal.throwIfAborted()}
  }
  function live(book,r){
    const t=verified.get(r);
    return !!(t&&t.book===book&&r.choices[0]===t.c&&spanKey(r.from)===t.x&&
      spanKey(chosen(r))===t.y&&r.body===t.body&&ready(book,r));
  }
  return {check,live,has:r=>verified.has(r)};
})();
