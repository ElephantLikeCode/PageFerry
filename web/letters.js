// Narrow proofs for changes in glyph encoding. Do not use a general
// compatibility normalizer for words, dates, operators, units or symbols.
// The original strings, geometries, visibility checks and conflicts remain.
let typeModule;
async function typeChecks(){
  return typeModule??=(async()=>{
    const url=jsURL(await resource("letters"));
    try{return await import(url)}finally{URL.revokeObjectURL(url)}
  })();
}
const hasTypeForm=t=>/[\uFB00-\uFB04]/u.test(t);
const normalType=(api,l,r)=>l===r||api.typeLigatures(l,r);
const typeBudget=new WeakMap();
function uniqueType(book,frag){
  if(frag.length<42||frag.length>2048)return false;
  let q=typeBudget.get(book);
  if(!q){
    q={left:72000000,units:book.pages.reduce((n,p)=>n+p.text.length,0),results:new Map()};
    typeBudget.set(book,q);
  }
  if(q.results.has(frag))return q.results.get(frag);
  if(q.results.size>=700||q.left<q.units)return false;
  q.left-=q.units;
  let hits=0;
  for(const p of book.pages){
    const i=p.text.indexOf(frag);
    if(i>=0&&(++hits>1||p.text.indexOf(frag,i+1)>=0))break;
  }
  q.results.set(frag,hits===1);
  return hits===1;
}
function typeEligible(a,row,b,s){
  const x=row.from;
  if(!x||!s||!row.anchored||row.issue||row.brokenEdit||row.patch||row.strokes||
     row.replyTo||row.components||!SUPPORTED.includes(row.type)||
     x.tail||x.pin||x.parts||s.tail||s.pin||s.parts||
     a.failed.length||b.failed.length||b.signed||b.outputUnavailable||!safeQuad(row.quad)||
     !validTarget(b,row,s)||a.count+b.count>1700)return false;
  const p=a.pages[x.page],q=b.pages[s.page];
  return !p.dynamic&&!q.dynamic&&!p.rotation&&!q.rotation&&
    !uncertainAt(p,x)&&!uncertainAt(q,s)&&
    x.end-x.start===s.end-s.start&&x.end-x.start<=1600&&
    p.text.slice(x.start,x.end)===q.text.slice(s.start,s.end);
}
function typeContext(api,a,x,b,y){
  const p=a.pages[x.page],q=b.pages[y.page];
  const width=40;
  if(x.end-x.start<28||Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<width)return false;
  const window=(page,s)=>page.text.slice(s.start-width,s.end+width);
  const line=window(p,x);
  if(window(q,y)!==line||new Set(line).size<13||
     !uniqueType(a,line)||!uniqueType(b,line))return false;
  for(const dir of [-1,1]){
    const around=(pg,v)=>{
      const u=dir===-1?v.start-width:v.end;
      return normalizeSpaces(describe(pg,u,u+width));
    };
    const l=around(p,x),r=around(q,y);
    if(!normalType(api,l,r)||(l.match(/[a-zA-Z]/gu)||[]).length<14)return false;
  }
  return true;
}
// NFKC also erases changes in fractions and unit signs. We explicitly
// compare all five f-ligatures only, including the first three printed
// lines in case the first mismatch had concealed a second heading edit.
async function typeHeading(a,row,b,y,pair){
  const x=row.from;
  if(!typeEligible(a,row,b,y)||row.choices.length!==1||row.risks.length||
     row.status!=="same"||!row.choices[0].exact||!hasTypeForm(pair.join("")))return false;
  const api=await typeChecks();
  if(!api.typeLigatures(pair[0],pair[1])||!typeContext(api,a,x,b,y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  for(let k=0;k<3;k++){
    if(!p.lines[k+1]||!q.lines[k+1]||p.lines[k+1]>x.start||q.lines[k+1]>y.start||
       !normalType(api,pageLabel(p,k),pageLabel(q,k)))return false;
  }
  return normalType(api,normalizeSpaces(clipText(a,x)),normalizeSpaces(clipText(b,y)));
}
async function typeWords(a,row,b,y){
  if(row.choices.length!==1||row.risks.length||row.status!=="same"||
     !row.choices[0].exact||!typeEligible(a,row,b,y))return false;
  const x=row.from;
  const left=normalizeSpaces(clipText(a,x)),right=normalizeSpaces(clipText(b,y));
  if(!hasTypeForm(left+right))return false;
  const api=await typeChecks();
  return api.typeLigatures(left,right)&&typeContext(api,a,x,b,y);
}
// Page identity is not inferred from the two numbers. Require the same
// publication, the same complete original page except two instances of
// one number, a raised marker within running prose, and a small matching
// footnote below it. A changed digit inside the selection never qualifies.
async function raisedReference(a,row,b,y,pair){
  const x=row.from;
  if(!typeEligible(a,row,b,y)||row.choices.length!==1||row.risks.length||
     row.status!=="same"||!row.choices[0].exact||x.page!==y.page||x.page===0||
     x.start!==y.start||x.end-x.start<32||clipText(a,x)!==clipText(b,y)||
     a.count>300||b.count>300||a.inkStamps.has(x.page)||b.inkStamps.has(y.page))return false;
  const digit=/^([^\d]{8,100}[.?!])(\d{1,3})( [A-Z][^\d]{4,80})$/u;
  const l=digit.exec(pair[0]),r=digit.exec(pair[1]);
  if(!l||!r||l[1]!==r[1]||l[3]!==r[3]||l[2]===r[2]||l[2].length!==r[2].length||
     l[2][0]==="0"||r[2][0]==="0")return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!equalView(p,q)||p.uncertain.length||q.uncertain.length||
     p.text.length<740||p.text.length>25000||p.text.length!==q.text.length||
     !identicalArray(p.lines,q.lines)||p.raw.length!==q.raw.length||
     pageLabel(p,0)!==pair[0]||pageLabel(q,0)!==pair[1])return false;
  const n=l[2].length;
  const body=(pg,num)=>{
    const seen=[];
    for(const hit of pg.raw.matchAll(/\d+/gu))if(hit[0]===num)seen.push(hit.index);
    if(seen.length!==2)return;
    const [i,j]=seen;
    const start=pg.offsets.indexOf(i),end=pg.offsets.indexOf(j);
    if(start<3||start+n>=pg.lines[1]||end<0||end+n+70>pg.text.length||
       !pg.lines.includes(end)||start+n>x.start||(x.end>end&&x.start<end+n+76))return;
    if(!/\.\d{1,3} [A-Z]/u.test(pageLabel(pg,0))||!/^[A-Z][a-z]{1,}/u.test(pg.raw.slice(j+n).trimStart()))return;
    return {start,end,same:pg.raw.slice(0,i)+"\uFFFD"+pg.raw.slice(i+n,j)+"\uFFFD"+pg.raw.slice(j+n)};
  };
  const m=body(p,l[2]),h=body(q,r[2]);
  if(!m||!h||m.start!==h.start||m.end!==h.end||m.same!==h.same||
     !uniqueType(a,p.text.slice(m.end+n,m.end+n+76))||
     !uniqueType(b,q.text.slice(h.end+n,h.end+n+76)))return false;
  const stamp=await publicationId(a);
  if(!stamp||stamp!==await publicationId(b))return false;
  const check=async(book,pg)=>{
    const g=await book.grid(x.page);
    const bottom=pg.view[1],height=pg.view[3]-bottom;
    if(g[8*m.end+1]-bottom>.32*height||g[8*m.start+1]-bottom<.67*height)return false;
    // The footnote can finish the left column in extraction order.
    // In that case require the whole selection to lie in the right column.
    const mid=(pg.view[0]+pg.view[2])/2;
    const otherColumn=x.start>m.end;
    if(otherColumn&&g[8*m.end]>=mid)return false;
    for(let i=x.start;i<x.end;i++){
      const k=i*8;
      if(!Number.isFinite(g[k]+g[k+1])||g[k+1]<=g[8*m.end+1]+18||
         (otherColumn&&g[k]<mid))return false;
    }
    for(const at of [m.start,m.end]){
      const line=8*(at+n),font=g[line+5];
      if(font<6||font>25||Math.abs(g[line+4])>.01)return false;
      for(let j=at;j<at+n;j++){
        const t=j*8;
        if(Math.abs(g[t+4])>.01||g[t+5]<.45*font||g[t+5]>.86*font||
           g[t+1]-g[line+1]<.16*font||g[t+1]-g[line+1]>.68*font)return false;
      }
    }
    return true;
  };
  return await check(a,p)&&await check(b,q);
}
// A nearby, partially changed phrase can outrank the right occurrence of
// a repeated word. Reorder an existing exact choice only for manual review.
// Keep the original proposed edit on the list and never drop its risk.
async function rankByProse(a,row,b){
  if(row.reason!=="reused"||row.status!=="changed"||!row.from||row.choices.length<2||
     row.choices[0].exact||row.from.end-row.from.start<5||row.from.end-row.from.start>120||
     !row.risks.includes("scope")||!row.risks.includes("revision")||
     row.risks.some(v=>!["scope","revision"].includes(v)))return;
  const x=row.from,p=a.pages[x.page];
  const pieces=(pg,s)=>{
    const clean=t=>normalizeSpaces(t.replace(/([a-z]{2})[-\u2010]\n([a-z]{2})/gu,"$1$2"));
    return [clean(describe(pg,s.start-135,s.start)),clean(describe(pg,s.end,s.end+135))];
  };
  const u=pieces(p,x);
  const api=await typeChecks();
  let chosen=null;
  for(const item of row.choices){
    const y=item.to;
    if(!item.exact||!typeEligible(a,row,b,y)||clipText(b,y)!==clipText(a,x)||
       !b.core.reversible(await b.grid(y.page),y.start,y.end))continue;
    const v=pieces(b.pages[y.page],y);
    if(api.printedWings(...u,...v)){
      if(chosen)return;
      chosen=item;
    }
  }
  if(chosen){
    row.choices=[chosen,...row.choices.filter(x=>x!==chosen)];
    row.reason="nearby_prose";
    row.status="review";
  }
}
