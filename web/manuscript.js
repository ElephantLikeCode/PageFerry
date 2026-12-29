// Paired chapter labels. Case may change in a book heading, never in
// the user's selection. The number, heading and text underneath must
// remain identical. No arbitrary case folding of names or variables.
function numberedBookPart(a,x,b,y){
  const p=a.pages[x.page],q=b.pages[y.page];
  const same=headingConflict(a,x,b,y);
  if(!same||x.tail||y.tail||x.pin||y.pin||x.parts||y.parts||
    a.failed.length||b.failed.length||p.uncertain.length||q.uncertain.length)return false;
  const [left,right]=same;
  const part=/^(chapter|section|part|book|appendix|chapitre|capitolo|cap[ií]tulo|kapitel|abschnitt|hoofdstuk|rozdział|se[cç][cç]?[aã]o|cap[ií]tol|luku|kapitola|раздел|глава) ([0-9]{1,4})$/iu;
  if(!part.test(left)||!part.test(right)||left!==pageLabel(p,0)||right!==pageLabel(q,0)||
      left.toLowerCase()!==right.toLowerCase()||!p.lines[3]||!q.lines[3])return false;
  // A numbered chapter should introduce another, unchanged title.
  const sub=pageLabel(p,1);
  if(sub.length<4||sub!==pageLabel(q,1)||!/^.+\p{Letter}/u.test(sub))return false;
  const only=(bk,s)=>{
    let found=0;
    for(const t of bk.pages){
      if(t.lines[1]&&pageLabel(t,0).toLowerCase()===s.toLowerCase())found++;
    }
    return found===1;
  };
  if(!only(a,left)||!only(b,right))return false;
  if(Math.min(x.start,y.start)<Math.max(p.lines[2],q.lines[2]))return false;
  const next=(pg,s)=>pg.lines[3]<=s.start?pageLabel(pg,2):"";
  if(next(p,x)!==next(q,y))return false;
  const lead=pg=>normalizeSpaces(describe(pg,pg.lines[1],pg.lines[1]+54));
  return p.text.length>=p.lines[1]+54&&q.text.length>=q.lines[1]+54&&lead(p)===lead(q);
}
// A printed section may lose its contents link after it wraps, but the
// number and legible caption are still on the paper. Check what actually
// precedes the mark. A missing heading does not inherit an earlier one.
function nearestSection(book,s){
  return ownerIndex(book).findLast(t=>
    t.page===s.page&&t.end<=s.start||t.page<s.page&&s.page-t.page<=1);
}
function interline(a,x,b,y){
  if(!x||!y||x.tail||y.tail||x.pin||y.pin||x.parts||y.parts||
    a.failed.length||b.failed.length||headingConflict(a,x,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page],n=x.end-x.start;
  const show=(pg,l,h)=>normalizeSpaces(describe(pg,l,h));
  if(n<1||n>1024||n!==y.end-y.start||!show(p,x.start,x.end)||
    show(p,x.start,x.end)!==show(q,y.start,y.end))return false;
  let l=0,r=0;
  while(l<x.start&&l<y.start&&l<1024&&p.text[x.start-1-l]===q.text[y.start-1-l])l++;
  while(r+x.end<p.text.length&&r+y.end<q.text.length&&r<1024&&p.text[x.end+r]===q.text[y.end+r])r++;
  if(Math.min(l,r)<20||l+r<100||l+r+n<148)return false;
  const frame=(pg,s)=>{
    // Additional proof must not bypass an edited clause or decimal value.
    const l=show(pg,Math.max(0,s.start-56),s.start).split(/[!?。！？;；]|(?<![0-9])\.(?=\s)/u).at(-1).trim();
    const r=show(pg,s.end,s.end+56).split(/[!?。！？;；]|(?<![0-9])\.(?=\s)/u)[0].trim();
    return l+"\n"+r;
  };
  if(frame(p,x)!==frame(q,y))return false;
  const near=(pg,s,k)=>show(pg,s.start-Math.min(l,k),s.end+Math.min(r,k));
  if(near(p,x,164)!==near(q,y,164))return false;
  // Reverse verification on flanking words only. Independent of
  // selection, page numbers, and every other annotation in this file.
  const before=p.text.slice(x.start-Math.min(l,164),x.start);
  const after=p.text.slice(x.end,x.end+Math.min(r,164));
  if(before===after)return false;
  const unique=(book,key)=>{
    let n=0;
    for(const pg of book.pages){
      const i=pg.text.indexOf(key);
      if(i>=0&&(n++||pg.text.indexOf(key,i+1)>=0))return false;
    }
    return n===1;
  };
  for(const key of [before,after]){
    if((key.match(/\p{L}/gu)||[]).length<10||new Set(key).size<7||
       !unique(a,key)||!unique(b,key))return false;
  }
  for(const [pg,s]of[[p,x],[q,y]]){
    if(uncertainAt(pg,s)||uncertainAt(pg,{start:s.start-before.length,end:s.end+after.length}))return false;
  }
  const one=ownerAt(a,x),two=ownerAt(b,y);
  const u=nearestSection(a,x),w=nearestSection(b,y);
  let paired=false;
  if(one||two){
    if(!u||!w||u.title!==w.title||u.chapter!==w.chapter||u.level!==w.level)return false;
    if(u.key!==w.key&&!(u.linked&&w.linked))return false;
    if(!u.linked&&!w.linked)return false;
    if((!one||!two)&&u.key===w.key){
      const solo=(book,key)=>ownerIndex(book).filter(t=>t.key===key).length===1;
      if(!solo(a,u.key)||!solo(b,w.key))return false;
    }
    paired=true;
  }
  // A vertical margin label may have moved between printings. Suppress
  // this label only if the versioned document identifier on both is
  // unchanged. A missing label, a timestamp alone or a different ID
  // provide no evidence at all.
  const aStamp=marginEdition(p,pageLabel(p,0));
  const bStamp=marginEdition(q,pageLabel(q,0));
  const stamps=!!aStamp&&aStamp===bStamp;
  if((aStamp||bStamp)&&!stamps)return false;
  // Unchanged sections in technical handbooks and actual reflow
  // may both present a different short line immediately above a hit.
  const local=(pg,s)=>{
    const line=pg.lines.findLastIndex(q=>q<=s.start);
    const readings=[];
    for(let i=line;i>=0&&i>=line-36;i--){
      const lo=pg.lines[i],hi=Math.min(s.start,pg.lines[i+1]??s.start);
      if((paired&&(pg===p?u:w).page===s.page&&lo<(pg===p?u:w).end)||lo===hi||lo>=s.start-l)continue;
      const t=show(pg,lo,hi);
      if(!t||t.length>114)continue;
      if(i===0&&stamps)continue;
      if(i===0&&editionHeader(pg===p?a:b,pg,t))continue;
      if(i===0&&s.start-hi>1000&&t.length>64)continue;
      if(/[:|–：]$/u.test(t)||
         /^\p{N}+(?:[.]\p{N}+)+\.?\s+\p{L}/u.test(t)||
         (t.length<42&&!(t.match(/[.;。；!?！？,，\-]$/u))&&(!i||/[.;。；!?！？]$/u.test(pageLabel(pg,i-1))))){
        readings.push(t);
      }
    }
    return readings.join("\n");
  };
  if(local(p,x)!==local(q,y))return false;
  // Do not hide a remote role change behind a long unchanged paragraph.
  if(!paired){
    const title=pg=>pg.lines[1]?pageLabel(pg,0):"";
    const h=title(p),g=title(q);
    if(!stamps&&h!==g&&(h.length<60||g.length<60))return false;
  }
  const beforeLine=(pg,s)=>{
    const idx=pg.lines.findLastIndex(i=>i<=s.start);
    return idx?pg.lines[idx-1]:0;
  };
  if(x.start-l>beforeLine(p,x)||y.start-l>beforeLine(q,y))return false;
  if(near(p,x,l)!==near(q,y,l))return false;
  if(!paired&&l<140)return false;
  return true;
}
// Only candidate locations that the main engine already considers
// verbatim can be re-read this way. Detect every visible label in one
// column, including numbers not adjacent to a particular selection.
const lineColumns=new WeakMap();
function possibleColumns(book){
  if(lineColumns.has(book))return lineColumns.get(book);
  const maps=book.pages.map(p=>{
    const byValue=new Map();
    if(p.rotation!==0||p.text.length>48000||p.lines.length<12)return null;
    for(const [i,lo]of p.lines.entries()){
      const hi=p.lines[i+1]??p.text.length;
      if(hi-lo>5)continue;
      const t=pageLabel(p,i);
      if(!/^[1-9][0-9]{0,4}$/u.test(t))continue;
      const n=Number(t);
      if(byValue.size>500)return null;
      byValue.set(n,byValue.has(n)?null:{i,lo,hi,n});
    }
    let best=null,tied=false;
    for(const step of [1,5,10]){
      for(const item of byValue.values()){
        if(!item||item.n%step)continue;
        const prev=byValue.get(item.n-step);
        if(prev&&prev.i<item.i)continue;
        const v=[item];
        while(v.length<=78){
          const last=v.at(-1);
          const next=byValue.get(last.n+step);
          if(!next||next.i<=last.i)break;
          v.push(next);
        }
        if(v.length<(step===1?18:4)||v.length>78)continue;
        // Sampling every fifth entry of a sequence printed on *each*
        // line must never turn the middle of a table into a margin.
        if(step>1&&v.some((e,i)=>i&&e.i-v[i-1].i<Math.ceil(step*.72)))continue;
        if(step===10&&v.filter(z=>byValue.get(z.n-5)).length>=2)continue;
        if(!best||v.length>best.v.length){best={step,v};tied=false}
        else if(v.length===best.v.length)tied=true;
      }
    }
    return tied?null:best;
  });
  lineColumns.set(book,maps);
  return maps;
}
async function marginBands(book,pages,signal){
  const columns=possibleColumns(book),measured=new Map();
  const masks=columns.map(()=>null);
  const good=async i=>{
    signal?.throwIfAborted();
    if(measured.has(i))return measured.get(i);
    const g=columns[i],pg=book.pages[i];
    if(!g||g.v.some(z=>uncertainAt(pg,{start:z.lo,end:z.hi})))return false;
    const rows=g.v.flatMap(z=>[z.lo,z.hi,z.n]);
    const ok=book.core.lineNumberColumn(await book.grid(i),new Float64Array(pg.view),JSON.stringify(rows));
    measured.set(i,ok);
    return ok;
  };
  const linked=(x,y)=>x&&y&&x.step===y.step&&x.v.at(-1).n+x.step===y.v[0].n;
  for(const i of pages){
    const current=columns[i];
    if(!current)continue;
    const earlier=linked(columns[i-1],current),later=linked(current,columns[i+1]);
    if(!earlier&&!later)continue;
    if(await good(i)&&(earlier&&await good(i-1)||later&&await good(i+1)))masks[i]=current;
  }
  return masks;
}
// A line-number column is a layout hint only. Keep the real character map
// and all document bytes. Build a separate view for a second reading.
function skipNumbers(pg,seq){
  let covered=0;
  const chunks=[],lines=[],g=seq.v;
  const ignore=new Set(g.map(r=>r.i));
  const starts=pg.lines;
  for(const [i,lo]of starts.entries()){
    const hi=starts[i+1]??pg.text.length;
    if(ignore.has(i)){covered+=hi-lo;continue}
    lines.push(lo-covered);
    chunks.push(pg.text.slice(lo,hi));
  }
  return {text:chunks.join(""),lines};
}
function compactSpan(s,v){
  if(!v)return s;
  let drop=0;
  for(const item of v.v){
    if(item.lo>=s.end)break;
    if(item.hi>s.start)return null;
    drop+=item.hi-item.lo;
  }
  return {page:s.page,start:s.start-drop,end:s.end-drop};
}
function shield(book,cols){
  const pages=book.pages.map((pg,i)=>cols[i]?skipNumbers(pg,cols[i]):{text:pg.text,lines:pg.lines});
  return {pages};
}

function nearbyLine(v,s){
  return !!v?.v.some(t=>s.start-66<t.hi&&s.end+66>t.lo);
}
function printedPassage(a,x,b,y,verdict){
  if(!verdict||verdict.status!=="same"||verdict.risks.length||verdict.reason!=="aligned")return false;
  const q=verdict.choices[0];
  if(!q?.exact||q.continuation||q.to.page!==y.page||q.to.start!==y.start||q.to.end!==y.end)return false;
  const p=a.pages[x.page].text,v=b.pages[y.page].text;
  const before=p.slice(Math.max(0,x.start-126),x.start);
  const after=p.slice(x.end,x.end+126);
  let i=0,j=0;
  while(i<before.length&&i<y.start&&before[before.length-1-i]===v[y.start-i-1])i++;
  while(j<after.length&&j+y.end<v.length&&after[j]===v[y.end+j])j++;
  const left=before.slice(before.length-i),right=after.slice(0,j);
  // A short side is only sufficient through a real sentence boundary.
  const stop=/[.!?;。；！？]/u;
  if((i<10&&(!stop.test(left)||j<78))||(j<10&&(!stop.test(right)||i<78)))return false;
  if(i+j<64||x.end-x.start+i+j<86||left===right)return false;
  const witness=left+" "+right;
  if((witness.match(/\p{Letter}/gu)||[]).length<48||new Set(witness).size<12)return false;
  const key=p.slice(x.start-i,x.end+j);
  return [a,b].every(book=>{
    let hits=0;
    for(const page of book.pages){
      const at=page.text.indexOf(key);
      if(at>=0&&(hits++||page.text.indexOf(key,at+1)!==-1))return false;
    }
    return hits===1;
  });
}
// Verify original substrings on both sides, without case folding or
// dropping decimal points, minus signs, currency signs or other glyphs.
function printedFrame(p,x,src,q,y,dst){
  const gather=(pg,s,region)=>{
    const excluded=region?.v||[],flanks=[];
    for(const right of [false,true]){
      let from=right?s.end:s.start,n=0;
      const parts=[];
      while(n<116&&from>=0&&from<=pg.text.length){
        const item=right?excluded.find(t=>t.hi>from):excluded.findLast(t=>t.lo<from);
        const boundary=right?(item?.lo??pg.text.length):(item?.hi??0);
        const length=Math.min(116-n,Math.abs(boundary-from));
        if(length>0){
          parts.push(describe(pg,right?from:from-length,right?from+length:from));
          n+=length;
        }
        if(!item||n===116)break;
        from=right?item.hi:item.lo;
      }
      const body=normalizeSpaces((right?parts:parts.reverse()).join(" "));
      flanks.push(body);
    }
    return flanks;
  };
  const left=gather(p,x,src),right=gather(q,y,dst);
  const witness=(u,v,after)=>{
    const a=after?u:[...u].reverse().join(""),b=after?v:[...v].reverse().join("");
    let n=0;
    while(n<Math.min(a.length,b.length)&&a[n]===b[n])n++;
    const exact=a.slice(0,n);
    if(n<28&&!/[!?。！？;；]|[.](?!\d)/u.test(exact))return 0;
    return Math.min(n,116);
  };
  const l=witness(left[0],right[0],false),r=witness(left[1],right[1],true);
  return l>0&&r>0&&l+r>=84;
}
function earlierLabels(pg,s,column){
  const skip=new Set(column?.v.map(z=>z.i)??[]);
  const labels=[];
  for(const [i,lo]of pg.lines.entries()){
    if(lo>=s.start)break;
    const end=pg.lines[i+1]??pg.text.length;
    if(end>s.start)break;
    if(skip.has(i))continue;
    const line=pageLabel(pg,i);
    if(!line||line.length>96||!/\p{Letter}/u.test(line))continue;
    const prior=i?pageLabel(pg,i-1):'';
    const title=line.length<=42&&(!i||/[.;；!?。！？]$/u.test(prior))&&
      !/[\-,.;，；。!?！？]$/u.test(line);
    if(/[:：–|]$/u.test(line)||/^\d+(?:\.\d+)+\s+\p{L}/u.test(line)||title)labels.push(line);
  }
  return labels.join("\n");
}
// Re-read the marked passage with only a geometrically validated
// column omitted from the search index. Never remove any glyphs from a
// document or from a user's mark. A wider proposal may include a single
// adjacent *target* line number. In that case the second reading must
// point to the identical interval with precisely that number excluded.
async function checkLineNumbers(a,b,rows,outcomes,signal){
  const chosen=new Map();
  if(a.failed.length||b.failed.length||Math.max(a.count,b.count)<2)return chosen;
  const near=[],oldPages=new Set(),newPages=new Set();
  for(const [id,r]of rows.entries()){
    const v=outcomes[id],c=v?.choices?.[0];
    if(r.issue||!r.anchored||!SUPPORTED.includes(r.type)||!c||c.continuation||!v.risks.length)continue;
    const wider=!c.exact&&v.status==="changed"&&v.reason==="slot";
    if(!wider&&(!c.exact||v.status!=="review"))continue;
    if(!v.risks.every(k=>["scope","surrounding","short","weak","many"].includes(k)||wider&&k==="revision"))continue;
    const x=r.from,y=c.to;
    if(!x||x.parts||x.tail||x.pin||!y||y.parts||y.tail||y.pin||!validTarget(b,r,y))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const quote=normalizeSpaces(describe(p,x.start,x.end));
    if(!/\p{Letter}/u.test(quote)||x.end-x.start<3||x.end-x.start>1024||
       headingConflict(a,x,b,y)||ownerAt(a,x)||ownerAt(b,y)||
       uncertainAt(p,{start:Math.max(0,x.start-130),end:Math.min(p.text.length,x.end+130)})||
       uncertainAt(q,{start:Math.max(0,y.start-130),end:Math.min(q.text.length,y.end+130)}))continue;
    near.push({id,x,hit:y,quote,wider});oldPages.add(x.page);newPages.add(y.page);
  }
  if(!near.length)return chosen;
  try{
    const l=await marginBands(a,oldPages,signal);
    const r=await marginBands(b,newPages,signal);
    const todo=[];
    for(const {id,x,hit,quote,wider}of near){
      const src=l[x.page],dst=r[hit.page];
      if(nearbyLine(src,x)===nearbyLine(dst,hit))continue;
      let y=hit;
      if(wider){
        const labels=dst?.v.filter(t=>t.lo===hit.start||t.hi===hit.end);
        if(!labels||labels.length!==1)continue;
        const t=labels[0];
        y=t.lo===hit.start?{...hit,start:t.hi}:{...hit,end:t.lo};
        if(y.end<=y.start||!validTarget(b,rows[id],y))continue;
      }
      const p=a.pages[x.page],q=b.pages[y.page];
      if(quote!==normalizeSpaces(describe(q,y.start,y.end))||
         earlierLabels(p,x,src)!==earlierLabels(q,y,dst)||uncertainAt(q,y))continue;
      const u=compactSpan(x,src),v=compactSpan(y,dst);
      if(u&&v&&printedFrame(p,x,src,q,y,dst))todo.push({id,u,v,y});
    }
    if(!todo.length)return chosen;
    const left=shield(a,l),right=shield(b,r);
    const matches=await dispatchCore(left,right,todo.map(t=>t.u),null,signal);
    for(const [i,t] of todo.entries()){
      if(printedPassage(left,t.u,right,t.v,matches[i]))chosen.set(t.id,t.y);
    }
    return chosen;
  }catch{
    signal?.throwIfAborted();
    return new Map();
  }
}
