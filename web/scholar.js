// A bibliography is an independent witness for a changed pointer. It may
// explain a heading veto on an already exact hit, never create a candidate.
// Keep the original text, spacing, numbers, regions and authors throughout.
const manuscriptStamps=new WeakMap(),printedReferences=new WeakMap();
async function publicationId(book){
  if(manuscriptStamps.has(book))return manuscriptStamps.get(book);
  const inspect=async()=>{
    const pg=book.pages[0];
    if(!pg||book.failed.length||pg.dynamic||pg.rotation||pg.lines.length>1800||
       !pg.view||pg.text.length>50000||pg.text.length<100)return "";
    const match=[];
    for(const [i,start]of pg.lines.entries()){
      const end=pg.lines[i+1]??pg.text.length;
      if(end-start<20||end-start>96)continue;
      const entry=normalizeSpaces(describe(pg,start,end));
      const m=entry.match(/^arXiv:\s*([0-9]{4}\.[0-9]{4,5})v([1-9][0-9]{0,2})\s*(\[[\w.-]{2,36}\])\s+[0-9]{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [12][0-9]{3}$/u);
      if(m)match.push({key:m[1]+m[3],start,end});
    }
    if(match.length!==1||uncertainAt(pg,match[0]))return "";
    const {key,start,end}=match[0];
    const [l,b,r,t]=pg.view;
    if(!(r>l&&t>b))return "";
    const grid=await book.grid(0);
    // Verify that the stamp really is vertical and in the margin.
    const x=grid[8*start],bot=grid[8*start+1],top=grid[8*(end-1)+3];
    if(!Number.isFinite(x+bot+top)||x<l||x>r||Math.min(x-l,r-x)>.09*(r-l)||
       bot<b||top>t||top-bot<.1*(t-b))return "";
    for(let j=start*8;j<end*8;j+=8){
      if(Math.abs(grid[j]-x)>.6||Math.abs(grid[j+2]-x)>.6||
         !(grid[j+3]>=grid[j+1])||Math.abs(grid[j+5])>.6||grid[j+4]>=0)return "";
    }
    return key;
  };
  const stamp=inspect();
  manuscriptStamps.set(book,stamp);
  return stamp;
}
function runningJournal(book){
  if(book.pages.length<3)return "";
  let key="",n=0,imprint="",signed=0;
  for(const p of book.pages){
    for(let i=0;i<2&&p.lines[i+1]!=null;i++){
      if(p.lines[i+1]-p.lines[i]>156)continue;
      const t=pageLabel(p,i);
      const label=t.split(" / ");
      if(label.length>2)continue;
      const v=label.at(-1);
      // The repeated journal, volume, year and page span must form a
      // complete imprint. Require an author line on subsequent pages.
      if(!/^[\p{L}][\p{L}\p{M}&.' -]{9,88} [0-9]{1,5} \((?:19|20)[0-9]{2}\) [0-9]{1,6}[-–][0-9]{1,6}$/u.test(v))continue;
      if(key&&key!==v)return "";
      key=v;n++;
      if(label.length===2){
        if(label[0].length<8||!/\p{L}/u.test(label[0])||imprint&&imprint!==label[0])return "";
        imprint=label[0];signed++;
      }
      break;
    }
  }
  return n>=3&&n*3>=book.pages.length*2&&signed>=2?{key,imprint}:null;
}
function bibliography(book){
  let started=false,begin=null,position=0,entry="",count=0;
  const entries=[];
  for(const [page,pg]of book.pages.entries()){
    if(pg.dynamic||pg.lines.length>12000)return null;
    for(let i=0;i<pg.lines.length;i++){
      const start=pg.lines[i],end=pg.lines[i+1]??pg.text.length;
      if(end-start>4096){if(started)return null;continue}
      const line=normalizeSpaces(describe(pg,start,end));
      if(/^(?:[0-9]+\.?\s*)?(?:References|Bibliography)$/iu.test(line)){
        if(started||page*2+2<book.pages.length)return null;
        started=true;begin={page,start};
        continue;
      }
      if(!started)continue;
      if(pg.uncertain.length||(count+=line.length)>1048576)return null;
      const item=line.match(/^\[([1-9][0-9]{0,3})\]\s+(.+)$/u);
      if(item){
        if(Number(item[1])!==++position||position>8192)return null;
        if(position>1)entries.push(entry.length>=48&&entry.length<=1500&&
          (entry.match(/\p{L}/gu)||[]).length>=20&&/\b(?:18|19|20)[0-9]{2}\b/u.test(entry)?entry:"");
        entry=item[2];
      }else if(!position||entry.length>4096)return null;
      else entry+=" "+line;
    }
  }
  // Without a second boundary we cannot prove the end of the final entry.
  return entries.length>=3?{entries,begin}:null;
}
function confirmedReferences(a,b){
  const cached=printedReferences.get(a);
  if(cached?.b===b)return cached.result;
  const left=bibliography(a),right=bibliography(b);
  let result=null;
  if(left&&right){
    const map=JSON.parse(a.core.referenceNeighbors(JSON.stringify(left.entries),JSON.stringify(right.entries)));
    if(map.length===left.entries.length)result={map,old:left.begin,next:right.begin};
  }
  printedReferences.set(a,{b,result});
  return result;
}
// Accept only explicitly bracketed lists. Preserve every character outside
// changing indices. Do not interpret ranges, decimals or bare numbers.
function samePointers(left,right,map){
  const groups=s=>[...s.matchAll(/\[([1-9][0-9]{0,3}(?:, *[1-9][0-9]{0,3}){0,5})\]/gu)];
  const old=groups(left),newer=groups(right);
  if(!old.length||old.length!==newer.length||old.length>48)return false;
  let p=0,q=0,moved=false;
  for(const [i,u]of old.entries()){
    const v=newer[i];
    if(left.slice(p,u.index)!==right.slice(q,v.index))return false;
    const l=u[1].split(","),r=v[1].split(",");
    if(l.length!==r.length)return false;
    for(let j=0;j<l.length;j++){
      if(map[Number(l[j])-1]!==Number(r[j])-1)return false;
      moved||=Number(l[j])!==Number(r[j]);
    }
    p=u.index+u[0].length;q=v.index+v[0].length;
  }
  return moved&&left.slice(p)===right.slice(q);
}
async function publicationHeading(a,x,b,y,conflict){
  if(!x||!y||x.parts||y.parts||x.tail||y.tail||x.pin||y.pin||
     x.start>20000||y.start>20000||a.failed.length||b.failed.length)return "";
  const p=a.pages[x.page],q=b.pages[y.page];
  if(p.uncertain.length||q.uncertain.length||p.dynamic||q.dynamic||
     p.rotation||q.rotation||x.end-x.start!==y.end-y.start)return "";
  const [l,r]=conflict;
  const journal=/\((?:19|20)[0-9]{2}\) [0-9]+[-–][0-9]+$/u;
  const isJournal=journal.test(l)&&journal.test(r);
  const isCite=/\[[0-9]/u.test(l)&&/\[[0-9]/u.test(r);
  if(!isJournal&&!isCite)return "";
  const id=await publicationId(a);
  if(!id||id!==await publicationId(b))return "";
  let k=-1;
  for(let i=0;i<3;i++){
    if(!p.lines[i+1]||!q.lines[i+1])return "";
    const u=pageLabel(p,i),v=pageLabel(q,i);
    if(u===l&&v===r){k=i;break}
    if(u!==v)return "";
  }
  if(k<0)return "";
  const u=p.lines[k+1],v=q.lines[k+1];
  if(Math.min(x.start-u,y.start-v)<32||Math.min(p.text.length-x.end,q.text.length-y.end)<12)return "";
  const show=(pg,lo,hi)=>normalizeSpaces(describe(pg,lo,hi));
  const quote=show(p,x.start,x.end);
  if(!quote||quote!==show(q,y.start,y.end)||
     show(p,x.end,x.end+24)!==show(q,y.end,y.end+24))return "";
  // The complete text back to the header has to agree as well. Never
  // let the same reference or footer mask an intervening section change.
  const left=show(p,u,x.start),right=show(q,v,y.start);
  if(isJournal&&k<2){
    const a1=runningJournal(a),b1=runningJournal(b);
    if(!a1||!b1||a1.imprint!==b1.imprint||a1.key===b1.key||left!==right)return "";
    const tag=(s,o)=>s===o.key||s===o.imprint+" / "+o.key;
    const redact=s=>s.replace(/\((?:19|20)[0-9]{2}\)(?= [0-9]+[-–][0-9]+$)/u,"(year)");
    if(tag(l,a1)&&tag(r,b1)&&redact(l)===redact(r))return "journal_year";
    return "";
  }
  if(!isCite||l.length<32||r.length<32)return "";
  const resolved=confirmedReferences(a,b);
  const inside=(s,end)=>s.page>end.page||s.page===end.page&&s.end>=end.start;
  if(!resolved||inside(x,resolved.old)||inside(y,resolved.next))return "";
  if(!samePointers(l,r,resolved.map))return "";
  return left===right||samePointers(left,right,resolved.map)?"citation_list":"";
}

// A dated preprint header is publication metadata only under an
// independently verified manuscript ID and a repeated page layout.
// Calendar dates in ordinary prose and non-document labels stay intact.
const datedHeaders=new WeakMap();
function printedRevision(line){
  if(!line||line.length>88)return null;
  const m=line.match(/^((?:A )?(?:preprint|draft)(?: version)?\s*[-–—]\s*)([A-Za-z]{3,9}) (\d{1,2}), ((?:19|20)[0-9]{2})$/i);
  if(!m)return null;
  const names="january february march april may june july august september october november december".split(" ");
  const month=names.findIndex(x=>[x,x.slice(0,3)].includes(m[2].toLowerCase()));
  const year=Number(m[4]),day=Number(m[3]);
  if(month<0||day<1||day>new Date(Date.UTC(year,month+1,0)).getUTCDate())return null;
  return {prefix:m[1],time:Date.UTC(year,month,day)};
}
function datedHeader(book){
  if(datedHeaders.has(book))return datedHeaders.get(book);
  let first="",hits=0;
  for(const p of book.pages){
    if(!p.lines[1]||p.lines[1]>96)continue;
    const title=pageLabel(p,0);
    if(!printedRevision(title))continue;
    if(first&&first!==title){hits=0;break}
    first=title;hits++;
  }
  const tag=hits>=4&&3*hits>=book.pages.length*2?first:"";
  datedHeaders.set(book,tag);
  return tag;
}
async function datedPaper(a,x,b,y,pair){
  const [u,v]=pair,l=printedRevision(u),r=printedRevision(v);
  if(!l||!r||l.time===r.time||l.prefix!==r.prefix||x.page===0||y.page===0||
     Math.abs(l.time-r.time)>10*366*86400000||a.pages.length>512||b.pages.length>512||
     x.start>16000||y.start>16000||x.tail||y.tail||x.parts||y.parts||x.pin||y.pin||
     x.end-x.start<12||x.end-x.start!==y.end-y.start)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  if(p.rotation||q.rotation||p.dynamic||q.dynamic||p.uncertain.length||q.uncertain.length||
     p.lines.length<5||q.lines.length<5||pageLabel(p,0)!==u||pageLabel(q,0)!==v||
     datedHeader(a)!==u||datedHeader(b)!==v)return false;
  const start=p.lines[1],next=q.lines[1];
  if(x.start-start!==y.start-next||x.start-start<48||
     p.text.length-x.end<24||q.text.length-y.end<24)return false;
  const stem=(pg,k,s)=>normalizeSpaces(describe(pg,k,s.end+24));
  if(stem(p,start,x)!==stem(q,next,y)||
     normalizeSpaces(describe(p,x.start,x.end))!==normalizeSpaces(describe(q,y.start,y.end)))return false;
  const id=await publicationId(a);
  return !!id&&id===await publicationId(b);
}

// A repeated running date can be followed by edits much earlier on the
// page. Keep every semantic veto from the core. Permit just the header
// difference on an already exact, unique result if two independent
// surrounding text windows, intervening labels, both page margins and
// the versioned manuscript identifier are all independently witnessed.
async function runningDate(a,x,b,y,pair){
  if(!x||!y||x.page===0||y.page===0||x.tail||y.tail||x.pin||y.pin||x.parts||y.parts||
     a.failed.length||b.failed.length||a.count>512||b.count>512||
     x.end-x.start<32||x.end-x.start>512||x.end-x.start!==y.end-y.start)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const [u,v]=pair,l=printedRevision(u),r=printedRevision(v);
  if(!l||!r||l.prefix!==r.prefix||l.time===r.time||Math.abs(l.time-r.time)>10*366*86400000||
     p.rotation||q.rotation||p.dynamic||q.dynamic||p.uncertain.length||q.uncertain.length||
     !identicalArray(p.view,q.view)||p.unit!==q.unit||p.lines.length<6||q.lines.length<6||
     pageLabel(p,0)!==u||pageLabel(q,0)!==v||datedHeader(a)!==u||datedHeader(b)!==v)return false;
  const id=await publicationId(a);
  if(!id||id!==await publicationId(b))return false;
  const head=(page,s)=>{
    const k=page.lines[1];
    return s.start-k>=132&&page.text.length-s.end>=72&&s.start<16000&&
      page.lines[3]<s.start&&k<=96;
  };
  if(!head(p,x)||!head(q,y))return false;
  const labels=page=>[pageLabel(page,1),pageLabel(page,2)];
  // Page-header exceptions must not erase an age range, department,
  // changed section or a revised caption further down the page.
  if(!identicalArray(labels(p),labels(q))||!sharedOwner(a,x,b,y,true))return false;
  const literals=(pg,s)=>describe(pg,pg.lines[1],s.start).match(/\p{N}+(?:[.,/-]\p{N}+)*|\b(?:none|not|failed|never|unless|before|after|against|except|excluding|including|positive|negative|only|all|no)\b/giu)??[];
  if(!identicalArray(literals(p,x),literals(q,y)))return false;
  const frame=(page,s)=>[[s.start-128,s.start],[s.start,s.end],[s.end,s.end+64]]
    .map(([i,j])=>normalizeSpaces(describe(page,i,j)));
  const old=frame(p,x),next=frame(q,y);
  if(!identicalArray(old,next))return false;
  const unique=(book,t)=>{
    let hits=0;
    for(const page of book.pages){
      const at=page.text.indexOf(t);
      if(at>=0&&(hits++||page.text.indexOf(t,at+1)>=0))return false;
    }
    return hits===1;
  };
  for(const t of old){
    const key=norm(t);
    if((key.match(/\p{Letter}/gu)||[]).length<15||new Set(key).size<9||
       !unique(a,key)||!unique(b,key))return false;
  }
  const left=await a.grid(x.page),right=await b.grid(y.page);
  const margin=(pg,g)=>{
    const [x0,y0,x1,y1]=pg.view;
    for(let i=0;i<pg.lines[1]*8;i+=8){
      if(!(g[i]>=x0&&g[i+2]<=x1&&g[i+2]>=g[i]&&
           Math.abs(g[i+1]-g[1])<.2&&Math.abs(g[i+3]-g[1])<.2&&
           Math.abs(g[i+4])<.1&&g[i+5]>0&&g[i+5]<40))return false;
    }
    return y1>y0&&g[1]<=y1&&g[1]>y1-.17*(y1-y0)&&g[1]-g[8*pg.lines[1]+1]>=.8*g[5];
  };
  return margin(p,left)&&margin(q,right)&&Math.abs(left[1]-right[1])<.5&&Math.abs(left[5]-right[5])<.2;
}
