// Same physical selection within two independently unique anchors.
// A close match, a matching note, or a shared page number never suffices.
const enclosureChecks=new WeakMap();
function enclosureRisk(row){
  const allowed=x=>["scope","typography","surrounding","many"].includes(x);
  return !row.preselect||contactDisputes.has(row)||contactProofs.has(row)||passageProofs.has(row)||
    !allowed(row.reason)||!row.risks?.length||!row.risks.every(allowed);
}
// This route is only used if the complete sentence boundary cannot be
// proven on one side. Changed qualifiers anywhere in either flank veto it.
function stableTerms(old,fresh){
  const keys=s=>(s.match(/\b(?:not|none|cannot|no|never|nor|neither|without|except|only|unless|must|should|may|before|after|positive|negative|increase\w*|decrease\w*|lost|gain\w*|improv\w*|deteriorat\w*|reject\w*|accept\w*|exclu\w*|inclu\w*|above|below|less|more|at\s+least|at\s+most|higher|lower|fewer|most|least|earlier|later|east|west|north|south|left|right|earliest|latest|under|over|first|last|approved|denied|nonsignificant|significant|insignificant|valid|invalid|increase|decrease|early|late)\b|[<>≤≥=±−%°‰不否无未仅非增减少超上下前后左右东西南北正负可禁限除]|[+−-]?\d+(?:[.,]\d+)*(?:[ \t]*[a-zA-Zμµ]+)?/giu)||[]).join("|");
  for(const side of [0,2]){
    const a=old[side],b=fresh[side];
    if(keys(a)!==keys(b))return false;
  }
  return true;
}
function enclosingText(p,x,q,y,old,fresh,u,v){
  const grade=quoteEnclosure(...old,...fresh);
  if(!grade||grade===3&&!stableTerms(old,fresh))return 0;
  const take=(page,span)=>[page.text.slice(Math.max(0,span.start-36),span.start),page.text.slice(span.end,span.end+36)];
  const a=take(p,x),b=take(q,y);
  const key=s=>s.toLowerCase().replace(/[-‐\u00ad]/gu,"");
  if(key(a[0])===key(a[1]))return 0;
  for(const i of [0,1]){
    if(a[i].length!==36||a[i]!==b[i])return 0;
    const word=key(a[i]);
    if(word.length<32||!oneCitation(u.seen,word)||!oneCitation(v.seen,word))return 0;
  }
  return grade;
}
async function checkEnclosures(book,signal){
  if(project!==book||book.isDemo||book.readOnly||book.rows.length>1800)return;
  const {a,b}=book;
  try{
    const pending=book.rows.filter(r=>contactPending(book,r,"enclosure"));
    if(!pending.length||pending.length>80)return;
    const u=await samePhraseBook(a,pending,0,signal);
    if(!u)return;
    const v=await samePhraseBook(b,pending,1,signal);
    if(!v||u.ref.key!==v.ref.key||u.ref.version>=v.ref.version)return;
    const accepted=[];
    for(const r of pending){
      signal.throwIfAborted();
      if(project!==book)return;
      const x=r.from,y=chosen(r);
      if(!u.at(x.page)||!v.at(y.page))continue;
      const old=proofWindow(a,x),fresh=proofWindow(b,y);
      if(!old||!fresh||old[1]!==clipText(a,x)||fresh[1]!==clipText(b,y))continue;
      const certificate=enclosingText(a.pages[x.page],x,b.pages[y.page],y,old,fresh,u,v);
      if(!certificate)continue;
      const g=await a.grid(x.page),h=await b.grid(y.page);
      if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
         !shapeHits(a,g,x,r.quad))continue;
      const quad=quadFrom(b,y,h);
      if(!safeQuad(quad)||!shapeHits(b,h,y,quad))continue;
      accepted.push([r,{book,certificate,c:r.choices[0],x:spanKey(x),y:spanKey(y),body:r.body}]);
    }
    signal.throwIfAborted();
    if(project===book)for(const [r,evidence]of accepted)enclosureChecks.set(r,evidence);
  }catch(error){signal.throwIfAborted()}
}
function liveEnclosure(book,row){
  const proof=enclosureChecks.get(row);
  return !!(proof&&book===proof.book&&proof.c===row.choices[0]&&
    spanKey(row.from)===proof.x&&spanKey(chosen(row))===proof.y&&
    row.body===proof.body&&contactPending(book,row,"enclosure"));
}
