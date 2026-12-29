// Some journal and manual PDFs emit their physical footer before all
// reading material. A single numeric header is never sufficient. Require
// series, bottom-edge placement, complete unchanged text & grid, two
// independent unique text fragments and two rendered comparisons. Only
// differing pixels inside the old & new printed numbers are discarded.
const counterCache=new WeakMap();
function counterLine(pg){
 if(!pg||pg.failed||pg.dynamic||pg.rotation||pg.uncertain.length||
    pg.lines.length<2||pg.lines[0]!==0)return null;
 const stop=pg.lines[1],s=pageLabel(pg,0);
 if(!/^[1-9][0-9]{0,3}$/u.test(s)||s.length!==stop||s!==pg.text.slice(0,stop))return null;
 return {stop,value:Number(s)};
}
function soleWitness(book,frag){
 let hits=0;
 for(const pg of book.pages){
   const i=pg.text.indexOf(frag);
   if(i!==-1&&(++hits>1||pg.text.indexOf(frag,i+1)!==-1))return false;
 }
 return hits===1;
}
async function printedCounter(book,i,g){
 const pg=book.pages[i],line=counterLine(pg);
 if(!line||book.inkStamps.has(i))return false;
 const hit=counterBox(pg,g,line);
 if(!hit)return false;
 // Require an unbroken local sequence, at least two on either side.
 for(const off of [-2,-1,1,2]){
    const q=book.pages[i+off],v=counterLine(q);
    if(!v||v.value!==line.value+off||!equalView(pg,q))return false;
    const ref=counterBox(q,await book.grid(i+off),v);
    if(!ref||Math.abs(ref.y-hit.y)>.7||Math.abs(ref.font-hit.font)>.4)return false;
 }
 return hit;
}
function counterBox(pg,g,line){
 const [l,b,r,t]=pg.view,x=g[0],y=g[1],font=g[5],end=g[8*(line.stop-1)+2];
 if(!(font>=6&&font<=15&&y>b+4&&y-b<(t-b)*.083&&x>l+5&&end<r-5&&
      end>x+.2*font&&end-x<3.4*font&&g.length===8*pg.text.length))return false;
 for(let i=0;i<line.stop;i++){
   const n=i*8;
   if(!(Math.abs(g[n+1]-y)<.06&&Math.abs(g[n+3]-y)<.06&&Math.abs(g[n+4])<.01&&
     Math.abs(g[n+5]-font)<.06&&g[n+2]>g[n]+font*.15&&g[n+2]<g[n]+font*1.1&&
     (!i||Math.abs(g[n]-g[n-6])<font*.25)))return false;
 }
 for(let i=line.stop*8;i<g.length;i+=8)if(!(g[i+1]-y>font*1.6))return false;
 return {x,y,font,end};
}
async function counterProof(a,i,b,j,signal,run){
 const p=a.pages[i],q=b.pages[j],m=counterLine(p),n=counterLine(q);
 if(!m||!n||i===j||m.value-n.value!==i-j||p.text.length<180||p.text.length>16500||
    p.lines.length<4||!equalView(p,q)||!identicalArray(p.view,q.view)||
    p.raw.slice(p.offsets[m.stop])!==q.raw.slice(q.offsets[n.stop])||
    p.text.slice(m.stop)!==q.text.slice(n.stop)||p.lines.length!==q.lines.length||
    !p.lines.slice(1).every((v,k)=>v-m.stop===q.lines[k+1]-n.stop)||
    a.inkStamps.has(i)||b.inkStamps.has(j)||b.existing.some(f=>f.page===j))return false;
 const left=await a.grid(i),right=await b.grid(j);
 for(let k=8*m.stop,v=8*n.stop;k<left.length;k++,v++)if(!(Math.abs(left[k]-right[v])<.002))return false;
 const l=await printedCounter(a,i,left),r=await printedCounter(b,j,right);
 if(!l||!r||Math.abs(l.y-r.y)>.1||Math.abs(l.font-r.font)>.1)return false;
 const body=p.text.slice(m.stop);
 if(run.ops<run.units*2)return false;
 run.ops-=run.units*2;
 for(const w of [body.slice(0,80),body.slice(-80)]){
   if(new Set(w).size<14||(w.match(/\p{L}/gu)||[]).length<12||!soleWitness(a,w)||!soleWitness(b,w))return false;
 }
 if(run.views++>=32)return false;
 const [x0,y0,x1,y1]=p.view,h=y1-y0,w=x1-x0;
 if(!(w>250&&w<=980&&h>w&&h<=1280))return false;
 for(const res of [750,1500]){
   signal?.throwIfAborted();
   const pg=await a.doc.getPage(i+1),s=pg.getViewport({scale:1}),v=pg.getViewport({scale:res/s.height});
   const dst=await b.doc.getPage(j+1),sv=dst.getViewport({scale:1});
   if(s.width!==sv.width||s.height!==sv.height)return false;
   const c=await paperPixels(a,i,res),d=await paperPixels(b,j,res);
   const width=Math.ceil(v.width),height=Math.ceil(v.height);
   if(c.length!==d.length||c.length!==4*width*height)return false;
   const clip=(pos)=>{
     const first=v.convertToViewportPoint(pos.x-.09*pos.font,pos.y+.98*pos.font);
     const last=v.convertToViewportPoint(pos.end+.09*pos.font,pos.y-.27*pos.font);
     return [Math.floor(first[0]),Math.floor(first[1]),Math.ceil(last[0]),Math.ceil(last[1])];
   };
   const old=clip(l),next=clip(r);
   const inside=(x,y,rect)=>x>=rect[0]&&x<rect[2]&&y>=rect[1]&&y<rect[3];
   let hint=0,rounding=0,ink=0;
   for(let k=0;k<c.length;k+=4){
     const x=k/4%width,y=Math.floor(k/4/width);
     const diff=Math.max(Math.abs(c[k]-d[k]),Math.abs(c[k+1]-d[k+1]),Math.abs(c[k+2]-d[k+2]));
     if(c[k]<160)ink++;
     if(!diff)continue;
     if(inside(x,y,old)||inside(x,y,next)){if(diff>22)hint++;continue}
     if(diff>3||++rounding>120)return false;
   }
   if(hint<2||ink<600)return false;
 }
 return true;
}
async function counterEligible(a,row,b,fact,y,signal){
 const x=row.from;
 if(row.status!=="review"||row.reason!=="scope"||row.risks.length!==1||row.risks[0]!=="scope"||
    !fact.exact||fact.uncertain||row.choices.length!==1||!typeEligible(a,row,b,y)||
    x.page===y.page||x.end-x.start<8||b.bytes.length+a.bytes.length>68*1024*1024||
    row.changedHeading||row.paper?.blocked||row.paper?.role||clipText(a,x)!==clipText(b,y))return false;
 const p=a.pages[x.page],q=b.pages[y.page],m=counterLine(p),n=counterLine(q);
 if(!m||!n||x.start<m.stop||x.start-m.stop!==y.start-n.stop)return false;
 const old=await a.grid(x.page);
 if(!a.core.reversible(old,x.start,x.end))return false;
 let memo=counterCache.get(a);
 if(!memo||memo.b!==b){
   const units=a.pages.concat(b.pages).reduce((n,p)=>n+p.text.length,0);
   memo={b,units,checks:new Map(),views:0,ops:54000000};
   counterCache.set(a,memo);
 }
 const key=x.page+"/"+y.page;
 if(!memo.checks.has(key)){
   if(memo.checks.size>=80)return false;
   memo.checks.set(key,counterProof(a,x.page,b,y.page,signal,memo).catch(()=>{signal?.throwIfAborted();return false}));
 }
 return await memo.checks.get(key);
}
