// An intact word can be a better review starting point than an exact
// quote on another page. The two books must identify one another, even
// when their page sizes differ. The old choices and warnings stay visible.
async function reviewWholeWords(a,b,rows,signal){
  const books=new WeakMap();
  let free=144;
  for(const r of rows){
    const x=r.from,top=r.choices[0],prior=top?.to;
    const absent=!top&&r.status==="missing"&&r.reason==="no_hit";
    if(!absent&&(!top||r.choices.length>6||!prior||prior.pin||prior.patch||prior.tail||prior.parts||
       !["review","changed"].includes(r.status)||
       !["claimed","scope","weak","reused","tie","similar","slot","many"].includes(r.reason)))continue;
    if(!wordEligible(a,b,r)||r.risks.some(t=>
       !["claimed","scope","tie","weak","revision","typography","collision","many"].includes(t)))continue;
    if(free--<=0)break;
    signal?.throwIfAborted();
    const old=wrapPage(a,x.page,books);
    const [page,lo,hi]=citation.reviewLocation(old,x.start,x.end,wrapBook(b,books).spelling);
    if(!Number.isInteger(page)||page<0||page>=b.count||b.inkStamps.has(page))continue;
    const q=b.pages[page];
    if(!q?.offsets||q.dynamic||q.rotation)continue;
    const fresh=wrapPage(b,page,books);
    const [start,end]=citation.reviewInterval(fresh,lo,hi);
    const y={page,start,end};
    if(!Number.isInteger(start)||!Number.isInteger(end)||start>=end||!validTarget(b,r,y)||
       uncertainAt(q,y)||!onePrintedWord(b,y)||reviewMove(a,x,b,y))continue;
    const key=spanKey(y);
    if(prior){
      if(spanKey(prior)===key)continue;
      const touches=prior.page===page&&start<prior.end&&prior.start<end;
      if(!touches&&!(top.context_score<80))continue;
    }
    const [back,from,until]=citation.reviewLocation(fresh,start,end,wrapBook(a,books).spelling);
    if(back!==x.page)continue;
    const [i,j]=citation.reviewInterval(old,from,until);
    if(i!==x.start||j!==x.end||!a.core.reversible(await a.grid(x.page),i,j)||
       !b.core.reversible(await b.grid(page),start,end))continue;
    if(!await hasPrintableTarget(b,r,y))continue;
    if(rows.some(s=>s!==r&&s.choices[0]?.to&&spanKey(s.choices[0].to)===key))continue;
    const remaining=r.choices.filter(t=>spanKey(t.to)!==key);
    r.choices=[{to:y,exact:false,evidence:"wrap_location"},...remaining];
    r.chosen=0;r.batch=false;r.status="review";
    r.changedHeading=wrapAlert(a,r,b,y);
    r.reason=r.changedHeading?"heading_change":"surrounding";
    r.wholeWord=true;
    r.risks=[...new Set([r.reason,...r.risks,"weak"])];
  }
}
