// Identify a source *page*, not a repeated expression. Printed evidence
// may resolve a contest with tied guesses; never between two viable owners.
async function wholePageOwners(a,b,rows,claims,signal){
  const decide=()=>JSON.parse(a.core.reconcile(JSON.stringify(claims)));
  let reviews=decide();
  if(!a.core.pageOwnership||a.failed.length||b.failed.length||b.signed||b.outputUnavailable||
     a.count+b.count>1600||a.bytes.length+b.bytes.length>72*1024*1024)return reviews;
  const physical=claims.map(()=>false),work=new Map(),reserved=[];
  for(const [i,r]of rows.entries()){
    const c=claims[i],s=r.from,t=r.choices[0]?.to,first=reviews[i];
    if(first.batch||!first.preselect||r.patch||!s||!t||s.tail||t.tail||t.parts||s.parts||
       s.pin||t.pin||!r.anchored||r.issue||r.brokenEdit||r.paper?.blocked||r.paper?.role||
       !SUPPORTED.includes(r.type)||!c.exact||!c.equivalent||c.uncertain||c.incomplete||c.duplicate||
       s.start!==t.start||s.end!==t.end||!checkQuads(a,s,r.quad)||!inBounds(b.pages[t.page],r.quad))continue;
    const conflict=c.status==="same"&&first.risks.length===1&&first.risks[0]==="collision";
    const short=c.status==="review"&&c.risks.length&&
       c.risks.every(k=>["many","short","weak","scope"].includes(k))&&
       !first.risks.includes("collision");
    if(!conflict&&!short)continue;
    const x=s.page,y=t.page,p=a.pages[x],q=b.pages[y];
    if(p.raw!==q.raw||p.text!==q.text||p.raw.length<110||p.text.length>18000||
       !identicalArray(p.offsets,q.offsets)||!identicalArray(p.lines,q.lines)||
       p.uncertain.length||q.uncertain.length||p.lines.length<5||p.dynamic||q.dynamic||
       p.rotation||q.rotation||b.existing.some(v=>v.page===y)||a.inkStamps.has(x)||
       !equalView(p,q)||!identicalArray(p.view,q.view)||clipText(a,s)!==clipText(b,t))continue;
    if(!work.has(x))work.set(x,[]);
    work.get(x).push({i,y,conflict});
  }
  if(!work.size||work.size>180)return reviews;
  // A complete page copied into a longer page, even with a fresh heading,
  // still repeats the independent interior lines. Require multiple rare
  // lines distributed over the page. Count other pages even if unreadable.
  const lines=book=>{
    const lookup=new Map();
    for(const [page,p]of book.pages.entries()){
      for(const [i,start]of p.lines.entries()){
        const end=p.lines[i+1]??p.text.length;
        if(end-start<19||end-start>205)continue;
        const text=p.text.slice(start,end);
        lookup.set(text,lookup.has(text)?-1:page);
      }
    }
    return lookup;
  };
  const left=lines(a),right=lines(b);
  let searchBudget=90000000;
  const units=[a,b].reduce((n,k)=>n+k.pages.reduce((v,p)=>v+p.text.length,0),0);
  const unique=(book,t)=>{
    let hit=0;
    for(const page of book.pages){
      const j=page.text.indexOf(t);
      if(j!==-1&&(++hit>1||page.text.indexOf(t,j+1)!==-1))return false;
    }
    return hit===1;
  };
  for(const [x,group]of work){
    if(searchBudget<units*2)continue;
    signal?.throwIfAborted();
    const y=group[0].y,p=a.pages[x];
    if(!group.every(g=>g.y===y))continue;
    const cues=[];
    for(let k=1;k<p.lines.length-1;k++){
      const offset=p.lines[k],end=p.lines[k+1];
      const key=p.text.slice(offset,end);
      if(left.get(key)!==x||right.get(key)!==y||new Set(key).size<10||
         (key.match(/\p{L}/gu)||[]).length<10)continue;
      cues.push({key,offset,end,k});
    }
    if(cues.length<2)continue;
    const first=cues[0],last=cues.at(-1);
    if(last.k-first.k<2||last.offset-first.offset<54)continue;
    const cache=new Map();
    const proof=t=>{
      if(!cache.has(t.key)){
        if(searchBudget<units)return false;
        searchBudget-=units;
        cache.set(t.key,unique(a,t.key)&&unique(b,t.key));
      }
      return cache.get(t.key);
    };
    if(![first,last].every(proof))continue;
    let ok=false;
    try{
      ok=await pageProgram(a,x,b,y,signal)&&await proveSheet(a,x,b,y,signal);
    }catch{signal?.throwIfAborted()}
    if(!ok)continue;
    const grid=await b.grid(y);
    for(const {i,conflict}of group){
      const row=rows[i],t=row.choices[0].to;
      // Ensure two witnesses *outside* the annotation itself. A long
      // selection cannot authenticate its own neighborhood.
      const near=cues.filter(s=>s.end<=t.start||s.offset>=t.end);
      if(near.length<2||near.at(-1).k-near[0].k<2||!proof(near[0])||!proof(near.at(-1))||
         !b.core.reversible(grid,t.start,t.end))continue;
      if(conflict)physical[i]=true;
      else reserved.push(i);
    }
  }
  for(const i of reserved){
    const r=rows[i],f=claims[i];
    r.reason=f.reason="page_owner";r.status=f.status="same";r.risks=f.risks=[];
  }
  if(physical.some(Boolean)){
    reviews=JSON.parse(a.core.pageOwnership(JSON.stringify(claims),JSON.stringify(physical)));
  }else if(reserved.length)reviews=decide();
  return reviews;
}
