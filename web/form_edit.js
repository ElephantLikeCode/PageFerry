// Only after ordinary reconciliation. Two verified, different, unedited
// lines can localize a *changed* record, never authorize its annotation.
// We keep other locations inspectable. Never use the order of the pages,
// annotation contents, PDF file names or an earlier human choice as a key.
async function findEditedFields(a,b,rows,signal){
  if(a.failed.length||b.failed.length||rows.length<3||
     b.signed||!a.core.editedBox)return;
  const links=new Map(),backs=new Map(),proofs=new Map(),used=new Set();
  const quiet=(book,s)=>checkSpan(book,s)&&!s.tail&&!s.parts&&!s.patch&&!s.pin&&
    !book.pages[s.page].dynamic&&!uncertainAt(book.pages[s.page],s);
  const link=(map,i,j)=>map.set(i,map.has(i)&&map.get(i)!==j?-1:j);
  const line=(p,x)=>{
    const i=p.lines.findLastIndex(k=>k<=x.start);
    return i<0||x.end>(p.lines[i+1]??p.text.length)?-1:i;
  };
  const endAt=(p,i)=>p.lines[i+1]??p.text.length;
  const raw=(p,i)=>p.raw.slice(p.offsets[p.lines[i]],p.offsets[endAt(p,i)]).trim();
  const keptPages=new Set(b.existing.map(e=>e.page));
  for(const r of rows){
    const x=r.from,y=r.choices[0]?.to;
    if(!r.batch||r.status!=="same"||!r.choices[0]?.exact||r.chosen!==0||
       r.issue||!r.anchored||!SUPPORTED.includes(r.type)||!quiet(a,x)||!quiet(b,y))continue;
    const i=x.page,j=y.page;
    link(links,i,j);link(backs,j,i);
    used.add(spanKey(y));
    const p=a.pages[i],q=b.pages[j];
    const k=line(p,x);
    if(k<=0||k!==line(q,y)||!p.lines[k+1]||!q.lines[k+1]||
       x.start-p.lines[k]!==y.start-q.lines[k]||x.end-x.start!==y.end-y.start||
       x.end-x.start<3||p.lines[k+1]-p.lines[k]<14||raw(p,k)!==raw(q,k))continue;
    if(!proofs.has(i))proofs.set(i,new Set());
    proofs.get(i).add(k);
  }
  if(!Array.from(proofs.values()).some(s=>s.size>1))return;
  const index=book=>{
    const map=new Map();
    for(const [i,p] of book.pages.entries()){
      if(!p.lines[1]||p.lines[1]>100)continue;
      const title=p.text.slice(0,p.lines[1]);
      map.set(title,map.has(title)?-1:i);
    }
    return map;
  };
  const aTitle=index(a),bTitle=index(b);
  const specs=new Map();
  const part=p=>p.lines.map((i,k)=>p.text.slice(i,endAt(p,k)));
  for(const [i,w] of proofs){
    const j=links.get(i);
    if(w.size<2||j<0||backs.get(j)!==i||keptPages.has(j))continue;
    const p=a.pages[i],q=b.pages[j];
    const title=p.text.slice(0,p.lines[1]);
    if(!p.lines[1]||!q.lines[1]||aTitle.get(title)!==i||bTitle.get(title)!==j||
       raw(p,0)!==raw(q,0)||p.lines.length>180||q.lines.length>180||
       p.text.length>7200||q.text.length>7200)continue;
    specs.set(i,JSON.stringify({before:part(p),after:part(q),witnesses:[...w]}));
  }
  if(!specs.size)return;
  const possible=new Map();
  const flags=new Set(["claimed","short","weak","many","revision","surrounding","tie"]);
  const reasons=new Set(["reused","slot","surrounding","no_hit","tie"]);
  const enough=w=>(w.match(/[\p{L}\p{N}]/gu)||[]).length>=6;
  const cutsWord=(p,x)=>{
    const at=p.offsets[x],left=p.raw.slice(Math.max(0,at-2),at),right=p.raw.slice(at,at+2);
    return /[\p{Script=Latin}\p{Number}_]$/u.test(left)&&/^[\p{Script=Latin}\p{Number}_]/u.test(right);
  };
  for(const r of rows){
    signal?.throwIfAborted();
    const x=r.from;
    if(!specs.has(x?.page)||r.batch||r.patch||r.components||r.strokes||r.replyTo||r.replies?.length||
       r.issue||r.brokenEdit||!r.anchored||r.changedHeading||!SUPPORTED.includes(r.type)||
       !["changed","review","missing"].includes(r.status)||!reasons.has(r.reason)||
       !r.risks.every(k=>flags.has(k))||!quiet(a,x)||r.choices.some(c=>c.to.tail||c.to.parts))continue;
    const p=a.pages[x.page],j=links.get(x.page),q=b.pages[j],i=line(p,x);
    if(i<2||!q.lines[i+1]||!p.lines[i+1]||raw(p,i-1)!==raw(q,i-1)||raw(p,i+1)!==raw(q,i+1))continue;
    const hit=JSON.parse(a.core.editedBox(specs.get(x.page),i,x.start-p.lines[i],x.end-p.lines[i]));
    if(hit.length!==2)continue;
    const y={page:j,start:q.lines[i]+hit[0],end:q.lines[i]+hit[1]};
    if(!quiet(b,y)||!validTarget(b,r,y)||used.has(spanKey(y))||
       cutsWord(p,x.start)||cutsWord(p,x.end)||cutsWord(q,y.start)||cutsWord(q,y.end))continue;
    const parts=(page,s)=>[page.raw.slice(page.offsets[page.lines[i]],page.offsets[s.start]),
      page.raw.slice(page.offsets[s.end],page.offsets[page.lines[i+1]])];
    const [left,right]=parts(p,x),[front,back]=parts(q,y);
    if(left!==front||right!==back||!enough(left)||!enough(right))continue;
    const key=spanKey(y);
    if(possible.has(key)){possible.set(key,null);continue}
    const frame=(p,page)=>({page,start:p.lines[i],end:p.lines[i+1]});
    possible.set(key,[r,y,frame(p,x.page),frame(q,y.page)]);
  }
  for(const entry of possible.values()){
    if(!entry)continue;
    signal?.throwIfAborted();
    const [r,to,old,frame]=entry;
    const grid=await b.grid(to.page);
    if(!b.core.reversible(grid,to.start,to.end))continue;
    const lead={to,frame,exact:false,evidence:"edited_box"};
    r.choices=[lead,...r.choices.filter(c=>spanKey(c.to)!==spanKey(to))];
    r.frame=old;r.status="changed";r.reason="form_edit";r.risks=["revision"];
    r.batch=false;r.chosen=0;r.preselect=true;
    delete r.boundaries;
  }
}
