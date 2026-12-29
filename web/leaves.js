// A page counter in the margin is allowed to track a book with inserts.
// A contractual number, chapter, date, total, version or name is not.
// Only verify an existing exact first choice. No change of search rank.
function insertedFolio(a,b,signal){
  let model;
  const verified=new Map();
  const modelFor=(book,index)=>{
    const p=book.pages[index],top=p.lines[1];
    if(!top||!p.lines[4]||top>170||p.raw.length>12288||p.uncertain.length||
       p.dynamic||p.rotation||p.unit<=0)return null;
    const head=p.raw.slice(0,p.offsets[top]).trimEnd();
    const hit=head.match(/(?:^|[^\p{L}\p{N}])(?:page|p\.|folio|sheet|logical|physical|页码|页号|第)\s*([1-9][0-9]{0,3})(?:\s*页)?[）)\].。]?\s*$/iu);
    if(!hit||Number(hit[1])!==index+1||/第\s*\d+/.test(hit[0])&&!hit[0].includes("页"))return null;
    const first=head.lastIndexOf(hit[1]);
    const start=p.offsets.indexOf(first);
    if(start<0||start>=top||top-start>10)return null;
    const tail=p.raw.slice(p.offsets[top]);
    if(tail.length<155||new Set(tail).size<16)return null;
    return {start,top,tail,title:head.slice(0,first)+"#"+head.slice(first+hit[1].length)};
  };
  const prepare=()=>{
    if(a.failed.length||b.failed.length||a.count<4||a.count>=b.count||
       a.pages.some(p=>p.dynamic||p.uncertain.length)||b.pages.some(p=>p.dynamic||p.uncertain.length))return null;
    const items=book=>book.pages.map((p,i)=>modelFor(book,i));
    const old=items(a),next=items(b);
    if(old.some(r=>!r))return null;
    // Match distinct entire page bodies. A copy without its original
    // numbered header must veto the match just like a numbered copy.
    const ids=new Map(),keys=book=>book.pages.map(p=>{
      const t=p.lines[1]?p.raw.slice(p.offsets[p.lines[1]]):"";
      if(!t)return "";
      if(!ids.has(t))ids.set(t,String(ids.size+1));
      return ids.get(t);
    });
    const one=keys(a),two=keys(b);
    const map=JSON.parse(a.core.insertedLeaves(JSON.stringify(one),JSON.stringify(two)));
    if(map.length!==a.count)return null;
    for(const [i,j]of map.entries()){
      if(j<0||!next[j]||old[i].title!==next[j].title||old[i].tail!==next[j].tail)return null;
    }
    // Extra leaves may prepend, remove, or reflow a header on a copy.
    // Search normalized bodies anywhere on those leaves, with a bound
    // on work. Hitting the bound withholds this optional proof.
    const paired=new Set(map);
    const extra=b.pages.filter((_,i)=>!paired.has(i));
    if(extra.reduce((n,p)=>n+p.text.length,0)*old.length>18000000)return null;
    for(const [i,{top}]of old.entries()){
      const body=a.pages[i].text.slice(top);
      if(extra.some(p=>p.text.includes(body)))return null;
    }
    return {map,old,next};
  };
  async function compare(i,x,j,y){
    const p=a.pages[i],q=b.pages[j];
    if(!identicalArray(p.view,q.view)||p.unit!==q.unit||a.inkStamps?.has(i)||b.inkStamps?.has(j)||
       a.rows.some(n=>n.page===i&&n.type==="Stamp")||b.existing.some(n=>n.page===j))return false;
    const g=await a.grid(i),h=await b.grid(j);
    if(!identicalArray(g.subarray(x.top*8),h.subarray(y.top*8))||
       !identicalArray(g.subarray(0,x.start*8),h.subarray(0,y.start*8)))return false;
    const bounds=(book,page,m,grid)=>{
      const pts=quadFrom(book,{page,start:m.start,end:m.top},grid);
      return pts.length===8?viewportBounds(pts):null;
    };
    const l=bounds(a,i,x,g),r=bounds(b,j,y,h);
    if(!l||!r)return false;
    const v=p.view,wx=v[2]-v[0],wy=v[3]-v[1];
    const left=Math.min(l[0],r[0]),right=Math.max(l[2],r[2]);
    const bottom=Math.min(l[1],r[1]),top=Math.max(l[3],r[3]);
    if(!(right-left>0&&right-left<.15*wx&&top-bottom>0&&top-bottom<.055*wy&&
         bottom>=v[3]-.19*wy&&bottom>=v[1]&&top<=v[3]+.5&&left>=v[0]&&right<=v[2]+.5))return false;
    // Exclude only the printed digits and any final closing punctuation.
    // No body glyph or annotation is allowed to touch this small area.
    for(let k=x.top*8;k<g.length;k+=8){
      if(g[k+1]+Math.hypot(g[k+4],g[k+5])>bottom-2)return false;
    }
    const pg=await a.doc.getPage(i+1);
    for(const width of [842,1491]){
      signal?.throwIfAborted();
      const orig=pg.getViewport({scale:1});
      const view=pg.getViewport({scale:width/Math.max(orig.width,orig.height)});
      const w=Math.ceil(view.width),height=Math.ceil(view.height);
      const [x0,y0]=view.convertToViewportPoint(left,top);
      const [x1,y1]=view.convertToViewportPoint(right,bottom);
      const lhs=await paperPixels(a,i,width),rhs=await paperPixels(b,j,width);
      if(lhs.length!==w*height*4||lhs.length!==rhs.length)return false;
      let different=0;
      for(let k=0;k<lhs.length;k++){
        if(lhs[k]===rhs[k])continue;
        const row=Math.floor(k/(w*4)),col=(k>>2)%w;
        if(row<y0-3||row>y1+3||col<x0-3||col>x1+3)return false;
        different++;
      }
      if(different<6)return false;
    }
    return bottom;
  }
  return async(r,y)=>{
    const x=r.from;
    if(!x||!y||x.tail||x.parts||y.parts||y.tail||y.patch||x.pin||y.pin||r.patch||
       r.issue||!r.anchored||!SUPPORTED.includes(r.type)||!r.choices[0]?.exact||
       x.page>=y.page||x.end-x.start<4||!checkQuads(b,y,r.quad)||!r.quad.every((v,k)=>{
         const box=b.pages[y.page].view,d=k%2;
         return v>=box[d]&&v<=box[d+2];
       }))return false;
    if(model===undefined)model=prepare();
    if(!model||model.map[x.page]!==y.page)return false;
    const l=model.old[x.page],t=model.next[y.page];
    if(x.start<l.top||x.start-l.top!==y.start-t.top||x.end-l.top!==y.end-t.top||
       clipText(a,x)!==clipText(b,y))return false;
    if(!verified.has(x.page)){
      try{verified.set(x.page,await compare(x.page,l,y.page,t))}
      catch{signal?.throwIfAborted();verified.set(x.page,false)}
    }
    const bottom=verified.get(x.page);
    return bottom!==false&&viewportBounds(r.quad)[3]<bottom-2;
  };
}
