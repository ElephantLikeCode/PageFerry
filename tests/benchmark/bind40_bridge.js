// Supplementary reflow experiment. No edits to the search index, candidate
// ordering, annotations, xref code or quarantine rules. Test the layout of
// the preceding printed line when that line itself is what triggered a flag.
const bridgeIndexes=new WeakMap();
function bridgeOnce(doc,text){
  if(!bridgeIndexes.has(doc)){
    const raw=doc.pages.map(p=>printedWord(p.raw)).join("\f");
    bridgeIndexes.set(doc,raw);
  }
  const stream=bridgeIndexes.get(doc),i=stream.indexOf(text);
  return i!==-1&&stream.indexOf(text,i+1)===-1;
}
function bridgeWindow(pg,s){
  const i=pg.lines.findLastIndex(t=>t<=s.start);
  if(i<1||s.start<18||pg.text.length-s.end<18)return null;
  const start=Math.max(0,s.start-420),end=Math.min(pg.text.length,s.end+420);
  return {p:pg,s,i,left:printedWord(describe(pg,start,s.start)),
    right:printedWord(describe(pg,s.end,end)),
    last:printedWord(describe(pg,pg.lines[i-1],s.start))};
}
function outerRole(book,z,length){
  // Do not allow a matching quotation to jump between sections, role
  // labels, table titles or numbered clauses. The matching span must
  // include the former label in full, not only its common suffix.
  const {p,s,i}=z;
  const out=[],stop=Math.max(0,i-32);
  for(let j=i-1;j>=stop;j--){
    const a=p.lines[j],b=p.lines[j+1];
    if(b-a>260)continue;
    const t=pageLabel(p,j);
    if(!t)continue;
    const left=normalizeSpaces(describe(p,a,s.start));
    const named=/[:|：–—]$/u.test(t)||/^(?:[\dIVX]+(?:\.\d+){0,3}\.?\s+\p{L}|(?:Figure|Table|Chapter|Part|Section|Appendix)\s+\S)/iu.test(t)||/^[A-Z ]{4,}$/u.test(t);
    const short=t.length<=56&&!/[,，.。;；!?！？\-]$/u.test(t)&&
      (j===0||/[.。;；!?！？]$/u.test(pageLabel(p,j-1))||t.length<=24);
    if(!named&&!short)continue;
    // Compare the nearest named heading. Ignore body text that happens
    // to begin a column; it isn't corroborated by either printed page.
    if(!named&&!(j>0&&t.length<=30&&/^\p{Lu}[\p{L}'’ \-&]*$/u.test(t)&&
       /[.;。]$/u.test(pageLabel(p,j-1))))continue;
    if(left.length<=length&&j>0&&!named)continue;
    if(j===0&&editionHeader(book,p,t))continue;
    out.push(t);
    if(out.length>=1)break;
  }
  return out;
}
function matchingBanks(a,u,b,v,change){
  const match=(a,b)=>{
    let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
    return a.slice(0,i);
  };
  const rev=w=>Array.from(w).reverse().join("");
  const left=rev(match(rev(u.left),rev(v.left))),right=match(u.right,v.right);
  const l=left.length,r=right.length;
  if(Math.min(l,r)<13||l+r<104)return false;
  if(!change&&(l<Math.max(u.last.length,v.last.length)||l<34||
     u.last.length<20||v.last.length<20||!/[a-zA-Z]{3}/u.test(u.last)))return false;
  const ok=t=>(t.match(/\p{L}/gu)||[]).length>=9&&new Set(t).size>=7;
  if(!ok(left)||!ok(right))return false;
  const prefix=left.slice(-72),suffix=right.slice(0,72);
  if(!bridgeOnce(a,prefix)||!bridgeOnce(b,prefix)||!bridgeOnce(a,suffix)||!bridgeOnce(b,suffix))return false;
  const e=outerRole(a,u,l),f=outerRole(b,v,l);
  if(e.length&&f.length&&!identicalArray(e,f))return false;
  if(e.length!==f.length&&l+r<180)return false;
  const p=ownerAt(a,u.s),q=ownerAt(b,v.s);
  if((p||q)&&(!p||!q||p.key!==q.key||p.chapter!==q.chapter||p.level!==q.level))return false;
  return true;
}
async function printedNeighbor(book,z){
  const {p,s,i}=z;
  const l=p.lines[i-1],m=p.lines[i],r=p.lines[i+1]??p.text.length;
  if(m-l<20||r-m<12||s.start>=r||uncertainAt(p,{start:l,end:r}))return false;
  const g=await book.grid(s.page);
  // No column transitions, large vertical gaps, sideways glyphs, unusually
  // short paragraphs or caption/body font changes at the contested label.
  const em=g[8*m+5],step=g[8*l+1]-g[8*m+1];
  if(!(em>=1&&em<=82&&step>=.84*em&&step<=1.76*em&&
     Math.abs(g[8*l]-g[8*m])<=2.8*em&&g[8*m-6]-g[8*l]>=12*em))return false;
  for(const t of [l,m-1,m,s.start]){
    const k=t*8;
    if(!(Math.abs(g[k+4])<.01*em&&Math.abs(g[k+5]-em)<.07*em&&
       g[k+2]>g[k]&&Math.abs(g[k+3]-g[k+1])<=.01*em&&
       Math.abs(g[k+1]-g[(t<m?l:m)*8+1])<.15*em))return false;
  }
  return true;
}
async function reflowBridge(a,row,b){
  const c=row.choices[0],x=row.from,y=c?.to;
  if(!x||!y||x.tail||y.tail||x.pin||y.pin||x.parts||y.parts||
      row.paper?.blocked||row.paper?.role||row.issue||!row.anchored||row.patch||row.strokes||row.replyTo||row.brokenEdit||
      !SUPPORTED.includes(row.type)||row.choices.length!==1||row.risks.length!==1||
      a.failed.length||b.failed.length||a.count+b.count>640||a.signed||b.signed||
      !validTarget(b,row,y)||x.end-x.start<12||x.end-x.start>520)return "";
  const exact=row.status==="review"&&c.exact&&row.risks[0]==="scope"&&row.reason==="scope";
  const wrap=row.status==="changed"&&!c.exact&&row.risks[0]==="revision"&&
    ["slot","sentence","similar"].includes(row.reason)&&c.text_score>=95&&x.end-x.start>=42;
  if(!exact&&!wrap)return "";
  const p=a.pages[x.page],q=b.pages[y.page],u=bridgeWindow(p,x),v=bridgeWindow(q,y);
  if(!u||!v||p.rotation||q.rotation||p.dynamic||q.dynamic||headingConflict(a,x,b,y)||
     uncertainAt(p,{start:x.start-20,end:x.end+20})||
     uncertainAt(q,{start:y.start-20,end:y.end+20}))return "";
  const edges=(p,s)=>[s.start,s.end].map(k=>{
    const off=p.offsets[k];
    return [/\s/u.test(p.raw[off-1]),/[\p{Letter}\p{Number}_]/u.test(p.raw[off-1]),/[\p{Letter}\p{Number}_]/u.test(p.raw[off])].join("");
  });
  if(!identicalArray(edges(p,x),edges(q,y)))return "";
  const old=clipText(a,x),next=clipText(b,y);
  if(wrap&&(!/[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(old+"\f"+next)||
     printedWord(old)!==printedWord(next)||normalizeSpaces(old)===normalizeSpaces(next)))return "";
  if(exact&&normalizeSpaces(old)!==normalizeSpaces(next))return "";
  const label=printedWord(old);
  if(!/\p{L}.{8,}\p{L}/u.test(label)||!matchingBanks(a,u,b,v,wrap)||
     !bridgeOnce(a,label)||!bridgeOnce(b,label))return "";
  if(exact){
    if(!await printedNeighbor(a,u)||!await printedNeighbor(b,v))return "";
    return "paragraph_line";
  }
  const left=spellingRecord(a),right=spellingRecord(b);
  const joint={check(l,r){
    if(left.check(l,r)&&right.check(l,r))return true;
    // Only a non-productive mid-word cut with at least two independent
    // continuous printed spellings. One may be in the intact selection.
    if(l.length<3||r.length<3||l.length+r.length<9||c.context_score<70||
       /^(?:up|out|sub|mis|dis|in|pre|auto|micro|macro|multi|hyper|ultra|extra|inter|cross|meta|post|super|non|over|under|anti|pro|intra)$/u.test(l))return false;
    const compound=new RegExp("(?<![\\p{L}\\p{M}\\p{N}])"+l+"[-\\u2010\\u2011\\u2212]"+r+"(?![\\p{L}\\p{M}\\p{N}])","iu");
    const word=new RegExp("(?<![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])"+l+r+"(?![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])","gu");
    let n=0;
    for(const page of [...a.pages,...b.pages]){
      if(compound.test(page.raw))return false;
      if(n<2)n+=(page.raw.match(word)||[]).length;
    }
    return n>=2;
  }};
  if(!await checkWordLines(a,x,joint,joint)||!await checkWordLines(b,y,joint,joint))return "";
  return "paragraph_break";
}
// Both editions may have the same body after a different short heading.
// Follow the matching paragraph back up to 32 printed lines, even when it
// wraps differently. Require evidence _before_ the label for a one-sided
// insertion. Never treat two unrelated first lines as an inserted label.
function roleBoundary(a,x,b,y){
  if(!x||!y||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return null;
  const before=a.pages[x.page],after=b.pages[y.page];
  if(before.raw===after.raw&&x.start===y.start)return null;
  const floor=(p,s)=>Math.max(0,p.lines.findLastIndex(t=>t<=s.start)-32);
  const cut=(p,s)=>Math.max(p.lines[floor(p,s)],s.start-1800);
  // Keep whitespace edges, case and punctuation for comparing actual labels.
  const clean=t=>normalizeSpaces(t.normalize("NFKC"));
  const fence=(page,s)=>{
    const i=page.lines.findLastIndex(t=>t<=s.start);
    const start=cut(page,s);
    const list=[];
    for(let j=i-1;j>=floor(page,s)&&page.lines[j]>=start;j--){
      const u=page.lines[j],v=page.lines[j+1];
      if(v-u<2||v-u>60)continue;
      const text=clean(describe(page,u,v));
      if(!text||text.length>72||!/[\p{L}]/u.test(text)||/[.!。！？?,;，；]$/u.test(text))continue;
      const tail=clean(describe(page,v,s.start));
      if(tail.length<20)continue;
      const compact=text.replace(/^(?:\d+(?:\.\d+)*[.]?|[A-Z][.)]) +/u,"");
      const hard=/(?:[:：|]|—\s*)$/u.test(text)||compact!==text;
      const name=/^[\p{Lu}\p{Lo}][\p{L}\p{M}'’\- /&()0-9]{1,43}$/u.test(compact)&&
         compact.split(" ").length<=5&&(!/\p{Script=Han}/u.test(text)||text.length<=15);
      if(!hard&&!name)continue;
      const intro=clean(describe(page,Math.max(start,u-145),u));
      list.push({text,tail,hard,intro,j});
    }
    return {list,full:clean(describe(page,start,s.start))};
  };
  const u=fence(before,x),v=fence(after,y);
  const roleHead=(t,r)=>!!(t.hard&&r.hard||(t.intro&&r.intro&&
      t.intro.slice(-28)===r.intro.slice(-28)&&t.intro.length>=26));
  for(const l of u.list){
    const r=v.list.find(z=>z.tail===l.tail);
    if(!r||l.text===r.text)continue;
    if(roleHead(l,r))return [l.text,r.text];
  }
  const missing=(source,dest)=>{
    for(const z of source.list){
      if(!z.j||z.intro.length<40||!/\p{L}/u.test(z.intro.slice(-18)))continue;
      const joint=clean(z.intro.slice(-64)+" "+z.tail);
      if(dest.full.endsWith(joint))return z.text;
    }
    return "";
  };
  const left=missing(u,v),right=missing(v,u);
  if(left||right)return [left||"（无此行）",right||"（无此行）"];
  return null;
}
