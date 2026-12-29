// Independent check of printed chapter headings. Bookmarks, file names,
// publication dates and presumed offsets are not inputs. A PDF may start
// numbering after its cover and preliminaries, or change this between editions.
const printedBooks=new WeakMap(),printedPairs=new WeakMap();
function printedRoot(label){
  // Bind the language-specific prefix to a positive integer. Do not carry
  // an earlier chapter over the first line of a new or undecipherable one.
  const h=label.match(/^第\s*([〇零一二两三四五六七八九十百千0-9]+)\s*章/u);
  if(!h)return Number(label.match(/^[^\d]+(\d{1,3})/u)?.[1]||0);
  const id=h[1];
  if(/^[1-9]\d{0,2}$/.test(id))return Number(id);
  // Ordinals up to 99. Ambiguous or unconventional spellings are ignored.
  const digit=x=>"〇一二三四五六七八九".indexOf(x);
  if(/^[一二三四五六七八九]$/.test(id))return digit(id);
  const match=id.match(/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/u);
  return match?(match[1]?digit(match[1]):1)*10+(match[2]?digit(match[2]):0):0;
}
function editionLabels(book){
  if(printedBooks.has(book))return printedBooks.get(book);
  const list=[],where=new Map();
  const output={list,where};
  printedBooks.set(book,output);
  if(book.pages.length<5||book.pages.length>2400||book.failed.length)return output;
  let root="",total=0;
  const entry=/^([1-9]\d{0,2}(?:[.][1-9]\d{0,2}){1,4})[.]?\s+(.{2,118})$/u;
  const boundary=/^(?:第\s*[〇零一二两三四五六七八九十百千0-9]+\s*章|(?:chapter|chapitre|kapitel|capitolo|cap[ií]tulo)\s+\d{1,3})(?=[.:：\s]|$)/iu;
  const section=/^((?:第\s*[〇零一二两三四五六七八九十百千0-9]+\s*章|(?:chapter|chapitre|kapitel|capitolo|cap[ií]tulo)\s+\d{1,3})(?:[.:：]|\s)\s*[\p{L}].{1,85})$/iu;
  const dotted=/^(.+?)\s*(?:[.]\s*){4,}([1-9]\d{0,4})$/u;
  for(const [page,p]of book.pages.entries()){
    if(p.lines.length>4600||total>350000||list.length>25000){
      list.length=0;where.clear();return output;
    }
    total+=p.lines.length;
    const lines=p.lines.map((lo,k)=>{
      const hi=p.lines[k+1]??p.text.length;
      return hi-lo<=212&&p.offsets[hi]-p.offsets[lo]<=288?normalizeSpaces(describe(p,lo,hi)):"";
    });
    const toc=lines.map(t=>t.match(dotted));
    const menu=toc.filter(Boolean).length>=3;
    if(p.dynamic||p.rotation)root="";
    for(const [i,t]of lines.entries()){
      if(!t||t.length>300)continue;
      const span={page,start:p.lines[i],end:p.lines[i+1]??p.text.length};
      if(!menu&&boundary.test(t)){
        root=section.test(t)&&!p.dynamic&&!p.rotation&&!uncertainAt(p,span)?t:"";
        continue;
      }
      if(menu&&!toc[i])continue;
      const full=menu?toc[i][1].trim():t;
      if(!menu&&toc[i])continue;
      const match=full.match(entry);
      if(!match||!/\p{Letter}/u.test(match[2])||/(?:[.]\s*){3,}|…/.test(match[2]))continue;
      const code=match[1],stop=code.lastIndexOf("."),unit=code.slice(0,code.indexOf("."));
      const parent=stop===unit.length?"":code.slice(0,stop);
      const label={page,code,parent,unit,title:full,chapter:!menu&&root&&printedRoot(root)===Number(unit)?root:"",folio:menu?Number(toc[i][2]):0};
      const n=list.length;
      if(!menu){
        const targets=where.get(page)||[];
        targets.push({span,i,n});
        where.set(page,targets);
      }
      if(uncertainAt(p,span)||p.dynamic||p.rotation)label.title="";
      list.push(label);
    }
  }
  return output;
}
function verifiedHeadings(a,b){
  const last=printedPairs.get(b);
  if(last?.first===a)return last;
  const left=editionLabels(a),right=editionLabels(b);
  const none={first:a,left,right,pair:[]};
  printedPairs.set(b,none);
  if(!left.list.length||!right.list.length||!a.core?.printedSections)return none;
  const pair=JSON.parse(a.core.printedSections(JSON.stringify(left.list),JSON.stringify(right.list)));
  if(!Array.isArray(pair)||pair.length!==left.list.length)return none;
  none.pair=pair;
  return none;
}
function headingSlot(info,s){
   return info.where.get(s.page)?.find(o=>o.span.start<=s.start&&o.span.end>=s.end);
}
function printedLinePair(a,x,b,y){
  if(!x||!y||x.tail||y.tail||x.pin||y.pin||x.parts||y.parts||
      x.end<=x.start||x.end-x.start>212||x.end-x.start!==y.end-y.start||
      a.failed.length||b.failed.length||headingConflict(a,x,b,y))return;
  // Most papers never contain a printed contents list. Check the actual
  // line first, so annotations in running text cost no second book index.
  const p0=a.pages[x.page];
  const k=p0.lines.findLastIndex(j=>j<=x.start);
  if(k<0||!/[1-9]/.test(p0.text[p0.lines[k]]))return;
  const {left,right,pair}=verifiedHeadings(a,b);
  const u=headingSlot(left,x),v=headingSlot(right,y);
  if(!u||!v||pair[u.n]!==v.n)return;
  if(x.start-u.span.start!==y.start-v.span.start||x.end-u.span.start!==y.end-v.span.start)return;
  const p=a.pages[x.page],q=b.pages[y.page];
  const old=describe(p,x.start,x.end);
  if(!old||old!==describe(q,y.start,y.end)||!/\p{L}/u.test(old))return;
  if(normalizeSpaces(describe(p,u.span.start,x.start))!==normalizeSpaces(describe(q,v.span.start,y.start))||
     normalizeSpaces(describe(p,x.end,u.span.end))!==normalizeSpaces(describe(q,y.end,v.span.end)))return;
  return [u,v];
}

async function printedHeading(a,x,b,y){
  const slots=printedLinePair(a,x,b,y);
  if(!slots)return false;
  const typeCheck=async (book,slot)=>{
    const page=book.pages[slot.span.page];
    if(!page||page.rotation||page.dynamic)return false;
    const g=await book.grid(slot.span.page),j=slot.span.start*8;
    const size=Math.abs(g[j+5]);
    if(!Number.isFinite(size)||size<1||Math.abs(g[j+4])>.4)return false;
    const start=Math.max(slot.i-5,0),stop=Math.min(page.lines.length,slot.i+6);
    // One long, horizontal line of smaller type close to the heading.
    for(let k=start;k<stop;k++){
      if(k===slot.i)continue;
      const u=page.lines[k]*8,v=((page.lines[k+1]??page.text.length)-1)*8;
      const height=Math.abs(g[u+5]);
      if(g[v+2]-g[u]>=110&&Math.abs(g[u+4])<=.4&&height>1&&size>=height*1.045)return true;
    }
    return false;
  };
  return await typeCheck(a,slots[0])&&await typeCheck(b,slots[1]);
}
