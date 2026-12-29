// A changed running title can describe a later column, not the sentence
// under the mark. This check cannot retrieve a candidate or grant an
// automatic placement. It only cancels an additional veto when two
// complete copies of the numbered section can be verified independently.
const continuityCache=new WeakMap();
let continuityMod;
async function continuityApi(){
  return continuityMod??=(async()=>{
    const src=jsURL(await resource("continuity"));
    try{return await import(src)}finally{URL.revokeObjectURL(src)}
  })();
}
function carryNumber(label){
  const id=/^§\s*(\d{1,5}\.\d{1,6})$/u.exec(label);
  return id?.[1]||"";
}
function carryTitle(pg,num){
  const headers=[];
  for(let i=3;i+1<pg.lines.length;i++){
    const label=pageLabel(pg,i);
    // Require a full stop or an initial capital in an inline title.
    // A bare number, or an apparent reference, cannot supply a title.
    const m=/^§\s*(\d{1,5}\.\d{1,6})\s+(\p{Lu}[^§]{2,100})$/u.exec(label);
    if(m)headers.push([m[1],pg.lines[i],label]);
  }
  return headers.filter(h=>h[0]===num).length===1?headers:null;
}
function carryEdge(P,Q,S,T,m,n){
  const a=carryNumber(m.tag),b=carryNumber(n.tag);
  if(!a||!b||a===b||m.length!==n.length||m.id!==n.id||n.year!==m.year+1)return null;
  if([P,Q,S,T].some(p=>!p||p.dynamic||p.rotation||p.lines.length<10||
     !p.lines[3]||p.text.length>16000||p.uncertain.length))return null;
  if(!equalView(P,Q)||!equalView(S,T)||!identicalArray(P.view,Q.view)||
     !identicalArray(S.view,T.view)||P.lines[3]!==Q.lines[3]||S.lines[3]!==T.lines[3])return null;
  const id=carryNumber(pageLabel(S,2));
  if(!id||id!==carryNumber(pageLabel(T,2))||id===a||id===b||
    pageLabel(S,0)!==String(m.num-1)||pageLabel(T,0)!==String(n.num-1))return null;
  const last=carryTitle(S,id)?.at(-1),L=carryTitle(P,a)?.[0],R=carryTitle(Q,b)?.[0];
  if(!last||!L||!R||last[0]!==id||L[0]!==a||R[0]!==b||L[1]!==R[1])return null;
  const start=P.lines[3],stop=L[1],tail=last[1];
  const literal=(pg,i,j)=>pg.raw.slice(pg.offsets[i],pg.offsets[j]);
  if(stop<start+480||P.text.slice(start,stop)!==Q.text.slice(start,stop)||
     literal(P,start,stop)!==literal(Q,start,stop)||
     !identicalArray(P.lines.filter(i=>i<=stop),Q.lines.filter(i=>i<=stop)))return null;
  return {start,stop,tail,id,prior:last[2]};
}
async function carryTest(a,b,i,m,n,state,signal){
  const p=a.pages[i],q=b.pages[i],s=a.pages[i-1],t=b.pages[i-1];
  const link=carryEdge(p,q,s,t,m,n);
  if(!link)return null;
  const {start,stop,tail}=link;
  const [g,h,u,v]=await Promise.all([a.grid(i),b.grid(i),a.grid(i-1),b.grid(i-1)]);
  signal?.throwIfAborted();
  const end=serialEnd(s,u),r=serialEnd(p,g),z=serialEnd(q,h);
  if(end<tail+80||end!==serialEnd(t,v)||r<=stop||z<=stop||
     s.text.slice(0,end)!==t.text.slice(0,end)||
     s.raw.slice(0,s.offsets[end]).trimEnd()!==t.raw.slice(0,t.offsets[end]).trimEnd()||
     !identicalArray(s.lines.filter(l=>l<end),t.lines.filter(l=>l<end)))return null;
  const shape=await serialChecks();
  const pair=(pg,x,y,k)=>shape.serialLayout(pg.view,x,y,pg.lines[1],pg.lines[2],pg.lines[3],k);
  if(!pair(s,u,v,end)||!pair(p,g,g,r)||!pair(q,h,h,z))return null;
  const inner=await continuityApi();
  const split=inner.continuousSection(p.view,g,h,start,stop,r,z);
  if(split<=start||split>=stop||!p.lines.includes(split)||!q.lines.includes(split)||
     p.lines.some((s,i)=>s>=start&&s<split&&pageLabel(p,i).startsWith("§"))||s.text.slice(tail+1,end).includes("§"))return null;
  if(state.limit<3*state.size)return null;
  state.limit-=3*state.size;
  // The final lines of a section can be boilerplate. The prior heading,
  // the complete first column and the *entire* continued text must
  // each be unique. A citation inside a sentence is not an opener.
  for(const part of [s.text.slice(tail,end),p.text.slice(start,split),p.text.slice(start,stop)]){
    if(!serialDistinct(a,part)||!serialDistinct(b,part))return null;
  }
  for(const [book,page,k]of [[a,i,r],[b,i,z],[a,i-1,end],[b,i-1,end]]){
    signal?.throwIfAborted();
    if(!await serialTextOnly(book,page,k))return null;
  }
  return {...link,split};
}
async function carryDecision(a,row,b,y,check,signal){
  const x=row.from;
  if(check?.[0]!=="节号变化"||row.status!=="same"||row.risks.length||
     !row.choices[0]?.exact||!typeEligible(a,row,b,y)||row.paper?.role||row.paper?.blocked||
     !x||x.page<1||x.page!==y.page||x.start!==y.start||x.end!==y.end||
     x.end-x.start<18||clipText(a,x)!==clipText(b,y))return null;
  const i=x.page,m=serialHead(a.pages[i]),n=serialHead(b.pages[i]);
  if(!m||!n||a.inkStamps.has(i)||b.inkStamps.has(i)||a.inkStamps.has(i-1)||b.inkStamps.has(i-1)||
     b.existing.some(v=>v.page===i||v.page===i-1))return null;
  let state=continuityCache.get(a);
  if(!state||state.other!==b){
    state={other:b,pages:new Map(),limit:90000000,size:a.pages.concat(b.pages).reduce((s,p)=>s+p.text.length,0)};
    continuityCache.set(a,state);
  }
  if(!state.pages.has(i)){
    if(state.pages.size>=120)return null;
    state.pages.set(i,carryTest(a,b,i,m,n,state,signal).catch(()=>{signal?.throwIfAborted();return null}));
  }
  const link=await state.pages.get(i);
  if(!link||x.start<link.start||x.end>link.split||
      !a.core.reversible(await a.grid(i),x.start,x.end)||!b.core.reversible(await b.grid(i),y.start,y.end))return null;
  return ["划线接续上一页的 § "+link.id+"，变动的节号在后面",m.tag,n.tag];
}
