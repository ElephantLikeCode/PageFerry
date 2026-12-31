// Keep the count budget separate from the existing page-number checks.
const headingPages=new WeakMap();
function headingBook(book){
 let view=headingPages.get(book);
 if(!view)headingPages.set(book,view={pages:book.pages,grid:i=>book.grid(i)});
 return view;
}
async function sectionOver(book,pos,size){
 const n=book.pages.length;
 for(let i=pos.page;i>=Math.max(pos.page-2,0);i--){
   const p=book.pages[i];
   if(!p||!p.offsets||p.dynamic||p.rotation||p.uncertain.length||
      p.text.length>80000||p.raw.length>80000||p.lines.length>1200)return;
   const start=pos.page===i?pos.start:p.text.length;
   const hints=nearSection(book,pos.page===i?pos:{page:i,start:Math.max(0,start-1)});
   const count=(i+1)+" of "+n;
   const measured=p.raw.includes(count)&&!!await checkedCounter(headingBook(book),i);
   const header=measured?p.raw.split("\n",1)[0]:"";
   const run=!!header&&header.length<=180&&header.includes("https://doi.org/10.")&&
     i>0&&i+1<n&&[i-1,i+1].every(j=>book.pages[j].raw.startsWith(header+"\n"));
   const result=citation.folioHeading(printLayout(p),start,size,await book.grid(i),hints||[],i+1,n,measured,run);
   if(!result.length)return;
   const title=result[0];
   if(title&&result.length===2)return [title,i,result[1]];
 }
}
// A chapter name can occur several pages before the matching subsection.
// Inspect earlier display headings even if the marked page itself is
// identical. A failed reading is a veto, never a jump to an older page.
const precedingSheets=new WeakMap();
async function earlierSheet(book,i,em){
 let memo=precedingSheets.get(book);
 if(!memo)precedingSheets.set(book,memo=new Map());
 const key=i+"@"+em;
 if(memo.has(key))return memo.get(key);
 if(memo.size>=256)return;
 const p=book.pages[i],n=book.pages.length;
 if(!p?.offsets||p.dynamic||p.rotation||p.uncertain.length||
    p.text.length>80000||p.raw.length>80000||p.lines.length>1200)return;
 const measured=p.raw.includes((i+1)+" of "+n)&&!!await checkedCounter(headingBook(book),i);
 const result=citation.titleSheet(printLayout(p),em,await book.grid(i),i+1,n,measured);
 memo.set(key,result);
 return result;
}
async function earlierTitles(book,page,em){
 const chain=[];
 for(let i=page;i>=Math.max(0,page-4);i--){
   const result=await earlierSheet(book,i,em);
   if(!result)return;
   chain.push(result);
 }
 return chain;
}
async function sameParent(a,u,em,b,v,en){
 if(u[2]!==v[2])return false;
 const before=await earlierTitles(a,u[1],em);
 if(!before)return false;
 const after=await earlierTitles(b,v[1],en);
 return !!after&&citation.sameLineage(before,after,u[0]);
}
function oneTitle(book,name,cache){
 return citation.uniqueHeading(wrapBook(book,cache).spelling,name);
}
// The typography can flag a reprint even though the selected letters and
// the printed dash are still identical. Require an independent unique
// section witness and two long, unique context witnesses to resolve it.
const scopedCompounds=new WeakMap(),scopedParagraphs=new WeakMap();
async function underSameHeading(a,row,b,y,paragraph=false){
 const x=row.from,c=row.choices[0];
 if(!x||!y||Math.abs(x.page-y.page)>6||row.type!=="Highlight"||
    !c?.exact||c.evidence!=="quote"||row.replies?.length||
    !(c.context_score>=95)||row.choices.slice(1).some(v=>!(c.context_score-v.context_score>=24))||
    row.folioWitness||row.changedHeading||row.transformedQuad||row.sameQuadKey||
    row.paper?.blocked||row.paper?.role||!wrapSource(a,row,b)||!typeEligible(a,row,b,y)||
    b.inkStamps.has(y.page)||b.existing.some(r=>r.page===y.page)||
    wrapAlert(a,row,b,y)||ownerAt(a,x)||ownerAt(b,y))return false;
 const p=a.pages[x.page],q=b.pages[y.page];
 if(!p.offsets||!q.offsets||!equalView(p,q)||p.uncertain.length||q.uncertain.length)return false;
 const side=[clipText(a,x),clipText(b,y)];
 if(paragraph){
   if(row.status!=="review"||row.risks.length!==1||row.risks[0]!==row.reason||
      !["scope","surrounding"].includes(row.reason)||x.end-x.start<12||x.end-x.start>240||
      row.quad.length>64||normalizeSpaces(side[0])!==normalizeSpaces(side[1]))return false;
 }else{
   const align=row.reason==="aligned"&&row.status==="same"&&!row.risks.length;
   const local=row.status==="review"&&row.reason==="scope"&&row.risks.length===1&&row.risks[0]==="scope";
   if(!align&&!local)return false;
   if(!side.every(s=>/^[a-zA-Z]{2,24}[-‐]\n?[a-zA-Z]{2,24}$/u.test(s))||
    side[0]===side[1]||side[0].replace("\n","")!==side[1].replace("\n",""))return false;
 }
 const g=await a.grid(x.page),h=await b.grid(y.page);
 const em=g[x.start*8+5],en=h[y.start*8+5];
 if(!(Math.abs(em-en)<=.14*em)||!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end))return false;
 const cache=paragraph?scopedParagraphs:scopedCompounds;
 const u=await sectionOver(a,x,em);
 if(!u||!oneTitle(a,u[0],cache))return false;
 const v=await sectionOver(b,y,en);
 if(!v||u[0]!==v[0]||u[2]!==v[2]||!oneTitle(b,u[0],cache))return false;
 const matched=paragraph?citation.unchangedInterval(wrapPage(a,x.page,cache),x.start,x.end,
    wrapPage(b,y.page,cache),y.start,y.end,g,h):
  citation.anchoredCompound(wrapPage(a,x.page,scopedCompounds),x.start,x.end,
    wrapPage(b,y.page,scopedCompounds),y.start,y.end,g,h);
 if(!matched||!await sameParent(a,u,em,b,v,en))return false;
 row.headingWitness=[u[0],u[1],v[1]];
 return true;
}
