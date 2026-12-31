// Compare a multi-word passage inside a numbered caption. This uses
// its own page cache, so an optional check cannot starve the other rules.
const plateMaps=new WeakMap(),plateFacts=new WeakMap();
function plateAt(book,i){
  let state=plateMaps.get(book);
  if(!state){
    state={book:plateReader.plateBook(book.pages.map(p=>p.raw)),pages:new Map(),
      numbers:new Map(),sheets:{pages:book.pages,grid:n=>book.grid(n)}};
    plateMaps.set(book,state);
  }
  const p=book.pages[i];
  if(!state.pages.has(i)){
    state.pages.set(i,plateReader.platePage(state.book,i,p.text,p.raw,p.offsets,p.lines));
  }
  return state.pages.get(i);
}
async function numberedPlate(book,i){
  const state=plateMaps.get(book);
  if(!state.numbers.has(i))state.numbers.set(i,await checkedCounter(state.sheets,i));
  return !!state.numbers.get(i);
}
function plateLabel(n){
  return n>2000?"图 S"+(n-2000):n>1000?"补充图 "+(n-1000):"图 "+n;
}
function plateOverlap(p,z){
  if(!z)return false;
  if(z.tail&&z.tail.page===p.page)return true;
  if(z.page!==p.page)return false;
  return !!(z.pin||z.parts||z.patch||!Number.isInteger(z.start)||!Number.isInteger(z.end)||
      z.start<p.end&&p.start<z.end);
}
function separatePlate(rows,r,y){
  for(const u of rows){
    if(u===r)continue;
    if(plateOverlap(r.from,u.from)||plateOverlap(y,chosen(u))||
       u.choices.some(c=>plateOverlap(y,c.to)))return false;
  }
  return true;
}
async function checkPlate(a,r,b,y){
  const x=r.from,c=r.choices[0];
  if(!x||!y||!c||c.to!==y||r.type!=="Highlight"||r.status!=="changed"||
     r.reason!=="slot"||r.risks.length!==1||r.risks[0]!=="revision"||
     r.choices.length!==1||c.evidence!=="anchors"||c.exact||c.readingChoice||
     !(c.text_score>=97&&c.context_score>=80)||y.pin||y.parts||y.patch||y.tail||
     x.end-x.start<12||x.end-x.start>240||y.end-y.start>240||r.quad.length>64||
     Math.abs(x.page-y.page)>8||r.folioWitness||r.changedHeading||r.transformedQuad||
     r.sameQuadKey||r.paper?.blocked||r.paper?.role||r.readerLocked||r.readerHold||
     r.invalidTargets||!wrapSource(a,r,b)||!validTarget(b,r,y)||a.signed||
     b.inkStamps.has(y.page)||b.existing.some(t=>t.page===y.page))return false;
  try{
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p.offsets||!q.offsets||p.uncertain.length||q.uncertain.length||
       !equalView(p,q)||q.dynamic||q.rotation||
       !(nearbyDash(p,x)||nearbyDash(q,y))||wrapAlert(a,r,b,y)||
       ownerAt(a,x)||ownerAt(b,y)||!reportIndex(a)||!reportIndex(b)||
       partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y))return false;
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(!shapeHits(a,g,x,r.quad)||!a.core.reversible(g,x.start,x.end)||
        !b.core.reversible(h,y.start,y.end))return false;
    const text=plateReader.plateNote(plateAt(a,x.page),x.start,x.end,
        plateAt(b,y.page),y.start,y.end,g,h);
    if(!text)return false;
    const note=JSON.parse(text);
    if(!Number.isInteger(note.number)||note.number<=0||note.number>=3000||
        !note.before||!note.after||note.before===note.after)return false;
    const fact={note,x:spanKey(x),y:spanKey(y),auto:false};
    plateFacts.set(r,fact);
    if(note.verified!==true||!note.close||!note.attested||!note.shared_lead||
       note.old_lead!==note.new_lead||!(c.context_score>=90)||
       !await numberedPlate(a,x.page)||!await numberedPlate(b,y.page))return false;
    fact.auto=true;
    r.printedFigure=note.number;
    return true;
  }catch{
    // Failure to inspect the optional layer must leave the prior result alone.
    plateFacts.delete(r);
    return false;
  }
}
function plateFor(r){
  const fact=r&&plateFacts.get(r);
  if(!fact||!originalCandidate(r)||r.choices.length!==1||!r.from||
     fact.x!==spanKey(r.from)||fact.y!==spanKey(chosen(r)))return;
  return fact;
}
function plateCanBatch(r){
  const fact=plateFacts.get(r);
  return !fact?.auto||!!(plateFor(r)&&r.reason==="split_witness"&&
    r.choices[0].evidence==="split_witness"&&separatePlate(project.rows,r,chosen(r)));
}
function plateMessage(r){
  const f=plateFor(r);
  if(!f)return "";
  const n=f.note,where=plateLabel(n.number)+" 图注";
  if(n.old_lead!==n.new_lead)return where+"的前文有改动，先核对图中小标题和数字。";
  if(!n.attested)return where+"里有断词，未能从两版中分别核实完整拼写。";
  if(!n.shared_lead)return where+"的行距或断词需要核对，暂留给你确认。";
  if(!n.close)return where+"的后文需要再读一遍。";
  return where+(r.status==="same"&&plateCanBatch(r)?"的位置和断词已核对。":"里找到了对应句。请核对两稿。");
}
