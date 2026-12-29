// PDF access stays in the reader. The portable citation package owns the
// rules for evidence, including the search budget and page-label geometry.
let citation;
async function loadCitations(){
  const url=jsURL(await resource("folio"));
  try{return await import(url)}finally{URL.revokeObjectURL(url)}
}

const folioCache=new WeakMap();
async function printedBase(book,center,trailing=false){
  if(book.count<5)return 0;
  const start=trailing?Math.max(0,Math.min(center-2,book.count-5)):center-2;
  if(start<0||start+5>book.count)return 0;
  let cache=folioCache.get(book);
  if(!cache){cache=new Map();folioCache.set(book,cache)}
  const key=start*2+Number(trailing);
  if(!cache.has(key))cache.set(key,(async()=>{
    const series=citation.pageSeries(start,trailing);
    for(let i=start;i<start+5;i++){
      const p=book.pages[i];
      if(!p||p.rotation||p.dynamic||p.uncertain.length||p.lines.length<3)return 0;
      const from=trailing?p.lines.at(-1):0,to=trailing?p.text.length:p.lines[1];
      if(to-from>7)return 0;
      const label=normalizeSpaces(describe(p,from,to));
      if(!citation.expectsLabel(series,i,label,p.text.length,p.lines))return 0;
      const g=await book.grid(i);
      if(g.length!==8*p.text.length||!citation.appendLeaf(series,i,label,p.lines,g,p.view,p.unit))return 0;
    }
    return citation.firstLabel(series);
  })());
  return cache.get(key);
}

const indexes=new WeakMap();
function uniqueFolioPassage(book,key){
  if(!indexes.has(book))indexes.set(book,citation.passageIndex(book.pages.map(p=>p.text)));
  return citation.uniquePassage(indexes.get(book),key);
}

function pageSample(p,x,label){
  const read=(lo,hi)=>normalizeSpaces(describe(p,lo,hi));
  return JSON.stringify({page:x.page,start:x.start,boundary:p.lines[1],units:p.text.length,
    label:label||"",printed:pageLabel(p,0),words:read(p.lines[1],p.text.length),
    opening:read(p.lines[1],p.lines[1]+180),closing:read(p.text.length-120,p.text.length)});
}
function abstractSample(pg,span,stamp){
  const lines=pg.lines.slice(0,-1).slice(0,30).map((_,i)=>pageLabel(pg,i));
  const site=citation.abstractSite(stamp,lines,pg.lines,span.start,span.end);
  const at=citation.abstractStart(site);
  return [site,at<0?"":normalizeSpaces(describe(pg,at,at+48))];
}

async function academicSupport(a,row,b,y,heading){
  const x=row.from;
  if(!typeEligible(a,row,b,y)||row.choices.length!==1||!row.choices[0].exact||
     row.from.page==null||row.replies?.length||row.changedHeading&&!heading||
     a.inkStamps.has(x.page)||b.inkStamps.has(y.page))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const wing=80;
  if(!equalView(p,q)||Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<wing||
     p.uncertain.length||q.uncertain.length)return false;
  const key=p.text.slice(x.start,x.end);
  if(!uniqueFolioPassage(a,key)||!uniqueFolioPassage(b,key))return false;
  const flank=(pg,t)=>[normalizeSpaces(describe(pg,t.start-wing,t.start)),
    normalizeSpaces(describe(pg,t.end,t.end+wing))];
  if(!citation.pairedPassage(normalizeSpaces(clipText(a,x)),normalizeSpaces(clipText(b,y)),
     ...flank(p,x),...flank(q,y)))return false;
  if(!heading||heading[0]===String(x.page+1)&&heading[1]===String(y.page+1)){
    if(!p.lines[3]||!q.lines[3]||Math.min(p.text.length,q.text.length)<620||
       !citation.movedPage(pageSample(p,x,row.label),pageSample(q,y,row.choices[0].label)))return false;
    if(await printedBase(a,x.page)!==1||await printedBase(b,y.page)!==1)return false;
    return "folio_sequence";
  }
  if(x.page!==0||y.page!==0||a.count<3||b.count<3||heading.length!==2||
     row.status!=="same"||row.risks.length||!citation.editionChange(...heading))return false;
  const keyA=await publicationId(a);
  if(!keyA)return false;
  const [left,oldLead]=abstractSample(p,x,heading[0]);
  const [right,newLead]=abstractSample(q,y,heading[1]);
  return citation.abstractProof(left,right,keyA,await publicationId(b),oldLead,newLead);
}
