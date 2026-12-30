// Suggestions for a human reading the same pair of pages. Keep the
// closed-over group separate from the batch, restore and writing paths.
const reviewTogether=new WeakMap();
function simpleHeading(row){
  const c=row.choices[0],s=row.changedHeading;
  return row.type==="Highlight"&&row.status==="review"&&row.reason==="heading_change"&&
    row.risks.length===1&&row.risks[0]===row.reason&&row.preselect&&!row.batch&&
    row.chosen===0&&!row.action&&!row.manual&&!row.byRule&&!row.replies?.length&&
    !row.invalidTargets&&!row.paper?.blocked&&!row.paper?.role&&
    row.choices.length===1&&c.exact&&c.evidence==="quote"&&c.text_score===100&&
    c.context_score>=95&&Array.isArray(s)&&s.length===2&&s[0]!==s[1]&&
    s.every(t=>typeof t==="string"&&t.trim()&&t.length<=160&&
      !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(t));
}
async function commonReviews(a,b,rows,signal){
  if(a.failed.length||b.failed.length||b.signed||b.outputUnavailable||a.count+b.count>800)return;
  const pending=new Map(),seen=new Set(),twice=new Set();
  for(const r of rows){
    if(r.type!=="Highlight")continue;
    for(const c of r.choices){
      if(!c.to||c.to.parts||c.to.pin||c.to.tail||c.to.patch)continue;
      const id=spanKey(c.to);
      if(seen.has(id))twice.add(id);
      seen.add(id);
    }
    if(!simpleHeading(r))continue;
    const x=r.from,y=r.choices[0].to;
    if(!typeEligible(a,r,b,y)||a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||
       b.existing.some(t=>t.page===y.page)||r.quad.length>96)continue;
    const key=JSON.stringify([x.page,y.page,...r.changedHeading]);
    if(!pending.has(key))pending.set(key,[]);
    pending.get(key).push(r);
  }
  let left,right,budget=1600;
  for(const group of pending.values()){
    if(group.length<2)continue;
    const ready=[];
    for(const r of group){
      if(budget--<=0)return;
      signal?.throwIfAborted();
      const x=r.from,y=r.choices[0].to;
      const clear=(p,s)=>p.offsets&&s.start>=48&&s.end+48<=p.text.length&&
        !uncertainAt(p,{start:s.start-48,end:s.end+48});
      const p=a.pages[x.page],q=b.pages[y.page];
      if(twice.has(spanKey(y))||!clear(p,x)||!clear(q,y)||
        !sharedOwner(a,x,b,y,true)||structuredChange(a,r,b,y)||
        clipText(a,x)!==clipText(b,y))continue;
      left??=citation.passageIndex(a.pages.map(p=>p.text));
      right??=citation.passageIndex(b.pages.map(p=>p.text));
      if(!citation.commonContext(printSpan(p,x),printSpan(q,y),left,right))continue;
      if(!a.core.reversible(await a.grid(x.page),x.start,x.end)||
         !b.core.reversible(await b.grid(y.page),y.start,y.end))continue;
      ready.push(r);
    }
    ready.sort((u,v)=>u.from.start-v.from.start);
    if(ready.length<2||ready.length>12||!citation.coherentRanges(new Int32Array(
      ready.flatMap(r=>[r.from.start,r.from.end,r.choices[0].to.start,r.choices[0].to.end]))))continue;
    const entries=ready.map(r=>({r,src:spanKey(r.from),dst:spanKey(r.choices[0].to)}));
    for(const r of ready)reviewTogether.set(r,entries);
  }
}
