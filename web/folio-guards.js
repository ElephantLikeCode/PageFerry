// Look at both ends of a sheet. An otherwise aligned passage can sit
// below a different first line. Do not let a second change hide it.
function editionHazard(a,row,b,to){
  if(!row.from||row.from.pin||row.from.parts||to.parts||to.tail||row.from.tail||
     !row.anchored||row.issue||row.strokes||to.patch)return null;
  const x=row.from,p=a.pages[x.page],q=b.pages[to.page];
  if(!p.lines[1]||!q.lines[1]||Math.max(p.lines[1],q.lines[1])>130||
     p.lines[1]>x.start||q.lines[1]>to.start)return null;
  const l=pageLabel(p,0),r=pageLabel(q,0);
  if(l===r)return null;
  const stamp=/^(?:(?:Under review|Published) as a (?:workshop|conference) paper at |Preprint \d{1,2} [A-Z])/u;
  if(x.page===0&&to.page===0&&stamp.test(l)&&stamp.test(r))return [l,r];
  if(x.page!==to.page&&a.count>=5&&b.count>=5&&
     l===String(x.page+1)&&r===String(to.page+1))return [l,r];
  return null;
}

// A printed leaf may move, but letters, spacing, signs and word boundaries
// outside the selected sentence must remain unchanged across the page.
function unchangedPageWords(p,q){
  const text=pg=>normalizeSpaces(describe(pg,pg.lines[1],pg.text.length));
  const l=text(p),r=text(q);
  if(!l||l.length!==r.length||l.length>18000)return false;
  let digits=0;
  for(let i=0;i<l.length;i++)if(l[i]!==r[i]){
    if(!/[0-9]/u.test(l[i])||!/[0-9]/u.test(r[i])||++digits>4)return false;
  }
  return true;
}

// A typography change must resolve at the level of the whole page, not
// merely on the selected line. Allow a last-line page number to disappear
// only if an independent sequence on consecutive sheets identifies it.
const lastNumberChecks=new WeakMap();
async function trailingSeries(book,center){
  if(book.count<5)return null;
  let cache=lastNumberChecks.get(book);
  if(!cache){cache=new Map();lastNumberChecks.set(book,cache)}
  const start=Math.max(0,Math.min(center-2,book.count-5));
  if(!cache.has(start))cache.set(start,(async()=>{
    let base=null,y0=null;
    for(let i=start;i<start+5;i++){
      const p=book.pages[i];
      if(p.rotation||p.dynamic||p.uncertain.length||p.text.length<160||p.lines.length<5)return null;
      // The final line runs to text.length. There is no sentinel line.
      const j=p.lines.length-1;
      if(p.text.length-p.lines[j]>7)return null;
      const n=normalizeSpaces(describe(p,p.lines[j],p.text.length));
      if(!/^[1-9]\d{0,6}$/u.test(n))return null;
      if(base===null)base=Number(n)-i;
      if(base<1||base+i!==Number(n))return null;
      const g=await book.grid(i),y=g[8*p.lines[j]+1],[l,b,r,t]=p.view;
      if(!Number.isFinite(y)||y<=b||y-b>(t-b)*.105||r<=l||
         !equalView(p,book.pages[start])||y0!==null&&Math.abs(y0-y)>1.2)return null;
      for(let k=p.lines[j];k<p.text.length;k++){
        if(Math.abs(g[k*8+1]-y)>.5||Math.abs(g[k*8+4])>.2||g[k*8]<l||g[k*8+2]>r)return null;
      }
      y0=y;
    }
    return base;
  })());
  return cache.get(start);
}
async function stableTypesetting(a,row,b,y,heading){
  const x=row.from;
  if(!heading||x.page!==y.page||!typeEligible(a,row,b,y)||row.replies.length||
     !row.choices[0]?.exact||row.risks.length||row.status!=="same")return "";
  const p=a.pages[x.page],q=b.pages[y.page];
  if(!equalView(p,q)||p.uncertain.length||q.uncertain.length||p.text.length<720||
     Math.max(p.text.length,q.text.length)>12000||a.inkStamps.has(x.page)||b.inkStamps.has(y.page))return "";
  const [l,r]=heading;
  const imprint=/^(Proceedings of the (?:19|20)\d\d [^0-9]{15,120}, pages )([1-9]\d{0,6})[–-]([1-9]\d{0,6})$/u;
  const al=imprint.exec(l),bl=imprint.exec(r);
  const ligature=hasTypeForm(l+r);
  if(!ligature&&(!al||!bl))return "";
  const line=[0,1,2].find(i=>p.lines[i+1]<=x.start&&q.lines[i+1]<=y.start&&
    l===pageLabel(p,i)&&r===pageLabel(q,i));
  if(line===undefined||x.start-p.lines[line+1]!==y.start-q.lines[line+1]||
     x.start-p.lines[line+1]<96||Math.min(p.text.length-x.end,q.text.length-y.end)<80)return "";
  const api=await typeChecks();
  if(!normalType(api,normalizeSpaces(clipText(a,x)),normalizeSpaces(clipText(b,y))))return "";
  const footer=pg=>pg.lines[pg.lines.length-1];
  const compare=(begin,end,next,stop)=>{
    if(end-x.end<64||stop-y.end<64||end-begin!==stop-next)return false;
    if(p.text.slice(begin,end)!==q.text.slice(next,stop))return false;
    const one=normalizeSpaces(describe(p,begin,end)),two=normalizeSpaces(describe(q,next,stop));
    return normalType(api,one,two);
  };
  if(al&&bl){
    if(line!==0||x.page!==0||al[1]!==bl[1]||al[2]===bl[2]||
      +al[3]-al[2]!==+bl[3]-bl[2]||+al[3]-al[2]<4||
      Math.abs(+al[3]-al[2]+1-a.count)>1||Math.abs(+bl[3]-bl[2]+1-b.count)>1||
      !compare(p.lines[1],footer(p),q.lines[1],footer(q))||
      +al[2]!==await trailingSeries(a,0)||+bl[2]!==await trailingSeries(b,0))return "";
    return "folio_imprint";
  }
  if(!ligature||!api.typeLigatures(l,r)||x.start!==y.start||a.count!==b.count)return "";
  if(compare(0,p.text.length,0,q.text.length))return "folio_print";
  for(const [book,pg,withNumber] of [[a,p,true],[b,q,false]]){
    const cut=footer(pg);
    if(!compare(0,withNumber?cut:p.text.length,0,withNumber?q.text.length:cut))continue;
    if(await trailingSeries(book,x.page)!==null)return "folio_print";
  }
  return "";
}

// A ligature can be split into two code points with one shared box.
// Preserve an existing boundary rather than re-quantising it. Only
// applicable to a single old highlight on an identical local glyph grid.
async function keepLigatureEdges(a,b,rows,signal){
  for(const row of rows){
    const x=row.from,y=chosen(row);
    if(row.sameQuadKey||row.transformedQuad||!x||!y||row.type!=="Highlight"||row.manual||
       row.status!=="same"||!row.preselect||row.chosen!==0||!row.choices[0].exact||
       row.replies?.length||row.quad?.length!==8||x.end-x.start<2||!typeEligible(a,row,b,y)||
       !checkQuads(b,y,row.quad))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    const w=12;
    if(!equalView(p,q)||Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<w||
       !/(?:ff|fi|fl|ﬀ|ﬁ|ﬂ|ﬃ|ﬄ)$/iu.test(p.text.slice(x.start,x.end)))continue;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    const slice=(v,start,end)=>v.subarray(start*8,end*8);
    if(!identicalArray(slice(g,x.end-2,x.end-1),slice(g,x.end-1,x.end))||
       !identicalArray(slice(g,x.start-w,x.end+w),slice(h,y.start-w,y.end+w))||
       describe(p,x.start-w,x.end+w)!==describe(q,y.start-w,y.end+w))continue;
    const target=quadFrom(b,y,h);
    if(target.length!==8||!target.every((n,i)=>Math.abs(n-row.quad[i])<(i%2?1:.015)))continue;
    const exact=(book,grid,span)=>{
      const restored=JSON.parse(book.core.selectGlyphs(grid,new Float64Array(row.quad)));
      return restored.start===span.start&&restored.end===span.end;
    };
    if(exact(a,g,x)&&exact(b,h,y))row.sameQuadKey=spanKey(y);
  }
}
