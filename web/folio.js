// Evidence about a document edition is not a claim about a reader's intent.
// These checks run before reversible geometry, collision, existing annotation
// and reader permission checks. They cannot move a candidate or pick a runner-up.
let folioModule;
async function folioChecks(){
  return folioModule??=(async()=>{
    const url=jsURL(await resource("folio"));
    try{return await import(url)}finally{URL.revokeObjectURL(url)}
  })();
}

const folioCache=new WeakMap();
function seriesOf(book,i,api){
  if(i<2||i+2>=book.pages.length)return false;
  let cache=folioCache.get(book);
  if(!cache){cache=new Map();folioCache.set(book,cache)}
  if(cache.has(i))return cache.get(i);
  const inspect=async()=>{
    const values=[],nums=[],places=[];
    for(let k=i-2;k<=i+2;k++){
      const pg=book.pages[k];
      if(!pg?.lines?.[2]||pg.rotation||pg.dynamic||pg.lines[1]>4||pg.text.length<240||
         pg.uncertain.length||!equalView(pg,book.pages[i]))return false;
      const t=pageLabel(pg,0);
      if(!/^[1-9][0-9]{0,3}$/u.test(t)||t.length!==pg.lines[1])return false;
      nums.push(t);
      const g=await book.grid(k),[l,b,r,top]=pg.view;
      const y=g[1],height=g[5],pos=g[0];
      if(!Number.isFinite(y+height+pos)||height<4||height>24||r<=l||top<=b||
         y<=b||y>=top||Math.min(y-b,top-y)>.105*(top-b))return false;
      for(let j=0;j<pg.lines[1]*8;j+=8){
        if(Math.abs(g[j+1]-y)>.5||Math.abs(g[j+4])>.2||
           Math.abs(g[j+5]-height)>.3||g[j]<l||g[j+2]>r)return false;
      }
      // A number in the body or a numbered section title is not a folio.
      const bottom=y<(top+b)/2;
      if(!bottom)return false;
      for(let j=8*pg.lines[1];j<g.length;j+=8){
        if(!Number.isFinite(g[j+1])||(bottom?g[j+1]-y:y-g[j+1])<height*1.25)return false;
      }
      values.push([y,height]);places.push(pos);
    }
    return api.folioSeries(i+1,...nums)&&values.every(([y,h])=>
      Math.abs(y-values[2][0])<1.2&&Math.abs(h-values[2][1])<.5)&&
      places.every((x,k)=>k<2||Math.abs(x-places[k-2])<16);
  };
  const result=inspect();cache.set(i,result);return result;
}

function editionChange(a,b){
  if(a===b||a.length>100||b.length>100)return "";
  const publication=/^(Under review|Published) as a (conference|workshop) paper at ([A-Z][A-Za-z0-9-]{1,20} (?:19|20)\d{2})$/u;
  const l=publication.exec(a),r=publication.exec(b);
  if(l&&r&&l[1]==="Under review"&&r[1]==="Published"&&l[2]===r[2]&&l[3]===r[3])return "publication";
  const date=line=>{
    const m=/^Preprint ([1-9]|[12]\d|3[01]) ([A-Z][a-z]{2,8}) ((?:19|20)\d{2})$/u.exec(line);
    if(!m)return NaN;
    const month="January February March April May June July August September October November December".split(" ").indexOf(m[2]);
    if(month<0)return NaN;
    const v=new Date(Date.UTC(+m[3],month,+m[1]));
    return v.getUTCMonth()===month?v.getTime():NaN;
  };
  const dt=date(b)-date(a);
  return dt>0&&dt<=366*86400000*5?"dateline":"";
}

// Verify support with the raw glyphs on both sides of the selected text.
// This has a separate work budget so a failed attempt cannot starve a
// different, already validated matching rule.
const folioBudget=new WeakMap();
function uniqueFolioPassage(book,key){
  if(key.length<18||key.length>1500)return false;
  let budget=folioBudget.get(book);
  if(!budget){
    budget={units:book.pages.reduce((n,p)=>n+p.text.length,0),remaining:54000000,seen:new Map()};
    folioBudget.set(book,budget);
  }
  if(budget.seen.has(key))return budget.seen.get(key);
  if(budget.remaining<budget.units||budget.seen.size>=384)return false;
  budget.remaining-=budget.units;
  let count=0;
  for(const p of book.pages){
    const i=p.text.indexOf(key);
    if(i<0)continue;
    if(++count>1||p.text.indexOf(key,i+1)>=0){count=2;break}
  }
  budget.seen.set(key,count===1);
  return count===1;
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
  const api=await folioChecks();
  const flank=(pg,t)=>[normalizeSpaces(describe(pg,t.start-wing,t.start)),
    normalizeSpaces(describe(pg,t.end,t.end+wing))];
  if(!api.pairedPassage(normalizeSpaces(clipText(a,x)),normalizeSpaces(clipText(b,y)),
     ...flank(p,x),...flank(q,y)))return false;
  if(!heading||heading[0]===String(x.page+1)&&heading[1]===String(y.page+1)){
    // Demand two independent page-level witnesses, not only a correct
    // number: unchanged opening text AND near-identical closing text.
    if(x.page===y.page||x.start-p.lines[1]!==y.start-q.lines[1]||
       Math.min(x.start,y.start)<216||!p.lines[3]||!q.lines[3]||
       pageLabel(p,0)!==String(x.page+1)||pageLabel(q,0)!==String(y.page+1)||
       row.label&&row.label!==String(x.page+1)||
       row.choices[0].label&&row.choices[0].label!==String(y.page+1)||
       !unchangedPageWords(p,q))return false;
    const sample=pg=>[normalizeSpaces(describe(pg,pg.lines[1],pg.lines[1]+180)),
      normalizeSpaces(describe(pg,pg.text.length-120,pg.text.length))];
    if(Math.min(p.text.length,q.text.length)<620||!(await seriesOf(a,x.page,api))||
       !(await seriesOf(b,y.page,api)))return false;
    const [open,end]=sample(p),[next,last]=sample(q);
    if(open!==next||end!==last||!open||!end)return false;
    return "folio_sequence";
  }
  if(x.page!==0||y.page!==0||a.count<3||b.count<3||
     heading.length!==2||row.status!=="same"||row.risks.length)return false;
  const kind=editionChange(...heading);
  if(!kind)return false;
  const keyA=await publicationId(a);
  if(!keyA||keyA!==await publicationId(b))return false;
  const info=(pg,s,label)=>{
    const index=pageLabel(pg,0)===label?0:pageLabel(pg,1)===label?1:-1;
    if(index<0||!pg.lines[index+3])return null;
    let at=-1;
    for(let k=index+3;k<Math.min(pg.lines.length-1,30)&&pg.lines[k+1]<=s.start;k++){
      if(!/^(Abstract|ABSTRACT)$/u.test(pageLabel(pg,k)))continue;
      if(at!==-1)return null;
      at=k;
    }
    if(at<0||s.start-pg.lines[at+1]<96||s.end-pg.lines[at+1]>2700)return null;
    return {index,first:pageLabel(pg,index+1),second:pageLabel(pg,index+2),
      entry:pageLabel(pg,at),lead:normalizeSpaces(describe(pg,pg.lines[at+1],pg.lines[at+1]+48))};
  };
  const l=info(p,x,heading[0]),r=info(q,y,heading[1]);
  if(!l||!r||l.index!==r.index||l.index===1&&pageLabel(p,0)!==pageLabel(q,0))return false;
  if(!api.abstractRecord(l.first,l.second,r.first,r.second,l.entry,r.entry,l.lead,r.lead))return false;
  return kind==="publication"?"folio_publication":"folio_dateline";
}
