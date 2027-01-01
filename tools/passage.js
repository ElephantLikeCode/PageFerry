// Keep the literal offset of a short highlight inside a longer, unique
// passage. Neither anchor includes a letter from the selection. Nothing
// in this code ranks alternate spans or picks a different occurrence.
function passageRisk(row){
  const allowed=r=>["many","scope","heading_change","typography"].includes(r);
  return !row.preselect||contactDisputes.has(row)||contactProofs.has(row)||
    !allowed(row.reason)||!row.risks?.length||!row.risks.every(allowed);
}
function passageAnchors(p,x,q,y,old,fresh,u,v){
  // Two independent anchors in both PDF text layers. In particular,
  // uniqueness of a long string including the mark is insufficient.
  const edge=(src,t)=>[src.text.slice(Math.max(0,t.start-48),t.start),src.text.slice(t.end,t.end+48)];
  const clean=s=>s.toLowerCase().replace(/[-‐\u00ad]/gu,"");
  const a=edge(p,x),b=edge(q,y);
  const l=clean(a[0]),r=clean(a[1]);
  if(l===r||p.text.slice(x.start,x.end)!==q.text.slice(y.start,y.end))return false;
  for(let i=0;i<2;i++){
    if(a[i].length!==48||a[i]!==b[i])return false;
    const anchor=clean(a[i]);
    if(anchor.length<40||!oneCitation(u.seen,anchor)||!oneCitation(v.seen,anchor))return false;
  }
  // A critical change one clause away still deserves a second look.
  const signs=s=>(s.match(/\b(?:not|none|cannot|no|nor|never|neither|without|except|only|unless|before|after|higher|lower|more|less|increase|decrease|positive|negative|earlier|later|first|last|left|right|north|south|east|west|above|below|under|over|approved|denied)\b|\d+(?:[.,]\d+)?|[<>≤≥=±−%不否无未仅非]/giu)||[]).join("\n");
  if(signs(old[0])!==signs(fresh[0])||signs(old[2])!==signs(fresh[2]))return false;
  const evidence=matchPassage(...old,...fresh);
  // A repeated or very short selection needs two extended flanks.
  return evidence===2||(evidence===1&&x.end-x.start>=10&&
    l.length>=44&&r.length>=44&&oneCitation(u.seen,clean(p.text.slice(x.start,x.end)))&&
    oneCitation(v.seen,clean(q.text.slice(y.start,y.end))));
}
const passageProofs=new WeakMap();
async function checkPassages(book,signal){
  if(project!==book||book.isDemo||book.readOnly||book.rows.length>1800)return;
  const {a,b}=book;
  try{
    const pending=book.rows.filter(r=>contactPending(book,r,true));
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
      if(r.reason==="heading_change"&&(r.changedHeading[0]!==u.ref.text||r.changedHeading[1]!==v.ref.text))continue;
      const old=proofWindow(a,x),fresh=proofWindow(b,y);
      if(!old||!fresh||old[1]!==clipText(a,x)||fresh[1]!==clipText(b,y))continue;
      if(!passageAnchors(a.pages[x.page],x,b.pages[y.page],y,old,fresh,u,v))continue;
      const g=await a.grid(x.page),h=await b.grid(y.page);
      if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
         !shapeHits(a,g,x,r.quad))continue;
      const quad=quadFrom(b,y,h);
      if(!safeQuad(quad)||!shapeHits(b,h,y,quad))continue;
      accepted.push([r,{book,c:r.choices[0],x:spanKey(x),y:spanKey(y),body:r.body}]);
    }
    signal.throwIfAborted();
    if(project===book)for(const [r,evidence]of accepted)passageProofs.set(r,evidence);
  }catch(error){signal.throwIfAborted()}
}
function livePassage(book,row){
  const proof=passageProofs.get(row);
  return !!(proof&&book===proof.book&&proof.c===row.choices[0]&&
    spanKey(row.from)===proof.x&&spanKey(chosen(row))===proof.y&&
    row.body===proof.body&&contactPending(book,row,true));
}
