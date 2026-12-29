// A repeated date in a running title may be publication metadata. A date
// in a title by itself is never evidence. Require exact reading order,
// identical body text, two distinctive passages and a second geometry
// check. This never retrieves a new candidate or rescues a rejected hit.
let serialModule;
async function serialChecks(){
  return serialModule??=(async()=>{
    const url=jsURL(await resource("serial"));
    try{return await import(url)}finally{URL.revokeObjectURL(url)}
  })();
}
const serialCache=new WeakMap();
function serialDate(label){
  if(!label||label.length>118)return null;
  let m,month,day,year,id;
  if((m=/^(.{6,76}?) \((\d{1,2})([-–/])(\d{1,2})\3(\d{2}|\d{4}) Edition\)$/u.exec(label))){
    month=m[2];day=m[4];year=m[5];id=m[1]+"/MDY/"+month+m[3]+day;
  }else if((m=/^(.{6,76}?) \(Edition (\d{4})-(\d{2})-(\d{2})\)$/u.exec(label))){
    year=m[2];month=m[3];day=m[4];id=m[1]+"/ISO/"+month+"/"+day;
  }else if((m=/^(.{4,64}?)（(\d{4})年(\d{1,2})月(\d{1,2})日版）$/u.exec(label))){
    year=m[2];month=m[3];day=m[4];id=m[1]+"/YMD/"+month+"/"+day;
  }else return null;
  if((m[1].match(/\p{L}/gu)||[]).length<3||/[\p{Cc}\p{Cf}]/u.test(m[1]))return null;
  const y=Number(year)+(year.length===2?2000:0);
  if(y<1900||y>2199)return null;
  const dt=new Date(Date.UTC(y,Number(month)-1,Number(day)));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()+1!==Number(month)||dt.getUTCDate()!==Number(day))return null;
  return {id,year:y,length:year.length};
}
function serialHead(pg){
  if(!pg||pg.dynamic||pg.rotation||pg.lines.length<8||pg.lines[0]!==0||
     pg.lines[1]>5||pg.lines[2]>125||pg.lines[3]>220||
     pg.text.length>16000||pg.opening[1]!==1||pg.opening[2]!==1)return null;
  const num=pageLabel(pg,0),running=pageLabel(pg,1),tag=pageLabel(pg,2);
  if(!/^[1-9]\d{0,4}$/u.test(num)||num!==pg.text.slice(0,pg.lines[1])||
     !/^(?:(?:§{1,2}|Pt\.|Part|Ch\.|Section|Sec\.)\s*\d[\p{L}\d.\-–() ]{0,36}|第[零一二三四五六七八九十百0-9]{1,8}[章节条])$/u.test(tag))return null;
  const pub=serialDate(running);
  return pub&&{...pub,running,tag,num:Number(num)};
}
function serialRun(book,i,head){
  let run=0,at=0;
  for(let j=Math.max(0,i-8);j<Math.min(i+9,book.count);j++){
    const pg=book.pages[j];
    if(!pg?.lines[1]||pg.lines[1]>5||pageLabel(pg,0)!==String(head.num+j-i))continue;
    run++;
    if(Math.abs(j-i)<=3)at++;
  }
  if(run<6||at<4)return false;
  // A repeated master on every second page is common. At least four
  // consecutive printings of this very header must be on the same side.
  let same=1;
  for(const dir of [-2,2]){
    for(let k=1;k<=4;k++){
      const other=serialHead(book.pages[i+k*dir]);
      if(!other||other.running!==head.running||other.num!==head.num+k*dir)break;
      same++;
    }
  }
  return same>=4;
}
// A printer's control record may have been stripped in one volume.
// Its position is checked in MoonBit. No generic footer is removed.
function serialEnd(pg,g){
  const [l,b,r,t]=pg.view;
  const ix=pg.lines.findIndex((k,i)=>i>=3&&g[k*8+1]<b+.055*(t-b));
  if(ix<0)return pg.text.length;
  const pos=pg.lines[ix],rest=pg.text.slice(pos);
  if(rest.length>280||!/^verdate.{1,70}jkt\d+po\d+frm\d+fmt\d+sfmt\d+/u.test(rest))return -1;
  return pos;
}
const serialOps=new Set(["dependency","beginText","endText","save","restore","moveText",
  "nextLine","setCharSpacing","setLeading","setLeadingMoveText","setTextMatrix","setWordSpacing",
  // Setting a pen color cannot paint on its own. Stroke, path,
  // image and text-rendering-mode changes stay out of this allowlist.
  "setStrokeRGBColor","setFont","showText","showSpacedText","setHScale","transform","setFillRGBColor"]);
async function serialTextOnly(book,i,end){
  const {pdf}=await engine();
  const pg=await book.doc.getPage(i+1);
  const list=await pg.getOperatorList({annotationMode:pdf.AnnotationMode.DISABLE});
  const ids=new Set(Array.from(serialOps,k=>pdf.OPS[k]).filter(Number.isInteger));
  if(!list.fnArray.length||list.fnArray.length>55000)return false;
  let color=0,ink="",printer="";
  const saved=[];
  for(let j=0;j<list.fnArray.length;j++){
    const op=list.fnArray[j];
    if(!ids.has(op))return false;
    if(op===pdf.OPS.save)saved.push(color);
    if(op===pdf.OPS.restore){
      if(!saved.length)return false;
      color=saved.pop();
    }
    if(op===pdf.OPS.setFillRGBColor){
      const z=list.argsArray[j];
      if((z?.length===1&&z[0]==="#000000")||
         (z?.length===3&&z[0]===0&&z[1]===0&&z[2]===0))color=0;
      else if((z?.length===1&&z[0]==="#ffffff")||
         (z?.length===3&&z[0]===255&&z[1]===255&&z[2]===255))color=1;
      else return false;
    }
    if(op===pdf.OPS.showText||op===pdf.OPS.showSpacedText){
      const codes=list.argsArray[j]?.[0];
      if(!Array.isArray(codes))return false;
      for(const c of codes){
        if(typeof c==="number")continue;
        if(typeof c?.unicode!=="string"||c.unicode.length>16)return false;
        const token=norm(c.unicode);
        if(!token)continue;
        if(color===1)printer+=token;
        else if(printer)return false;
        else ink+=token;
        if(ink.length>end||printer.length>280)return false;
      }
    }
  }
  // Some printers' tags are explicitly painted white on the margin.
  // White glyphs in the reading area are a veto. Require *every*
  // non-space text operator to agree with the corresponding grid.
  const content=book.pages[i].text;
  return !saved.length&&ink===content.slice(0,end)&&printer===content.slice(end);
}
function serialDistinct(book,part){
  if(new Set(part).size<10||(part.match(/\p{L}/gu)||[]).length<24)return false;
  let found=false;
  for(const p of book.pages){
    const at=p.text.indexOf(part);
    if(at<0)continue;
    if(found||p.text.indexOf(part,at+1)>=0)return false;
    found=true;
  }
  return found;
}
async function serialField(a,b,i,m,n,cache){
  const p=a.pages[i],q=b.pages[i];
  if(!(equalView(p,q)&&identicalArray(p.view,q.view)&&p.lines[1]===q.lines[1]&&
      p.lines[2]===q.lines[2]&&p.lines[3]===q.lines[3]&&
      serialRun(a,i,m)&&serialRun(b,i,n)))return null;
  const f=p.lines[1],h=p.lines[2],body=p.lines[3];
  const g=await a.grid(i),r=await b.grid(i);
  const end=serialEnd(p,g);
  if(end<0||end!==serialEnd(q,r)||end<body+300||
     p.uncertain.some(y=>y<end)||q.uncertain.some(y=>y<end))return null;
  // Compare all unnormalised body characters, spaces and line ends.
  // None of the position or title tests can compensate for an edit.
  const read=pg=>pg.raw.slice(pg.offsets[h],pg.offsets[end]).trimEnd();
  if(read(p)!==read(q)||p.text.slice(h,end)!==q.text.slice(h,end)||
     !identicalArray(p.lines.filter(s=>s<end),q.lines.filter(s=>s<end)))return null;
  const api=await serialChecks();
  if(!api.serialLayout(p.view,g,r,f,h,body,end))return null;
  if(cache.left<3*cache.units)return null;
  cache.left-=3*cache.units;
  const mid=body+Math.floor((end-body-96)/2);
  let witnesses=0;
  for(const start of [body,mid,end-96]){
    const part=p.text.slice(start,start+96);
    if(serialDistinct(a,part)&&serialDistinct(b,part))witnesses++;
    if(witnesses===2)break;
  }
  if(witnesses<2||!await serialTextOnly(a,i,end)||!await serialTextOnly(b,i,end))return null;
  return {body,end};
}
async function serialHeading(a,row,b,to,pair,signal){
  const x=row.from;
  if(!typeEligible(a,row,b,to)||row.status!=="same"||!row.choices[0]?.exact||
     x.page!==to.page||x.start!==to.start||x.end!==to.end||
     row.risks.length||row.paper?.role||row.paper?.blocked||
     !["aligned","bracket","run","sheet","intact_block","passage","window","context_pair"].includes(row.reason)||
     clipText(a,x)!==clipText(b,to))return false;
  const i=x.page;
  const p=a.pages[i],q=b.pages[i],m=serialHead(p),n=serialHead(q);
  if(!m||!n||m.num!==n.num||m.tag!==n.tag||m.id!==n.id||n.year-m.year!==1||m.length!==n.length||
     pair[0]!==m.running||pair[1]!==n.running||
     a.inkStamps.has(i)||b.inkStamps.has(i)||b.existing.some(v=>v.page===i))return false;
  let cache=serialCache.get(a);
  if(!cache||cache.b!==b){
    const units=a.pages.concat(b.pages).reduce((t,pg)=>t+pg.text.length,0);
    cache={b,units,checks:new Map(),left:180000000};
    serialCache.set(a,cache);
  }
  if(!cache.checks.has(i)){
    if(cache.checks.size>=240)return false;
    cache.checks.set(i,serialField(a,b,i,m,n,cache).catch(()=>{signal?.throwIfAborted();return null}));
  }
  const zone=await cache.checks.get(i);
  return !!zone&&x.start>=zone.body&&x.end<=zone.end&&
    a.core.reversible(await a.grid(i),x.start,x.end)&&b.core.reversible(await b.grid(i),to.start,to.end);
}

// When a running date and the first qualifier change together the
// ordinary comparison may lack an unchanged opening. Look separately at
// the section number and the opening line, using later prose as context.
// This path can veto a transfer only. Never repair it by ignoring a date.
function serialQuestion(a,x,b,y){
  if(!x||!y||x.page!==y.page||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return null;
  const p=a.pages[x.page],q=b.pages[y.page],m=serialHead(p);
  if(!m||p.lines[3]>x.start||!q?.lines[3]||q.lines[2]>y.start||
     q.lines[2]>220||!serialRun(a,x.page,m))return null;
  const missing=serialDate(pageLabel(q,0));
  if(missing?.id===m.id&&pageLabel(q,1)===m.tag)return ["编号未能对应",pageLabel(p,0),"未找到原位置的印刷页码"];
  const n=serialHead(q);
  if(!n||n.num!==m.num||!serialRun(b,y.page,n))return null;
  const sameReading=(u,v)=>{
    const l=p.lines[u],r=q.lines[v];
    return l<=x.start&&r<=y.start&&p.text.length-l>=240&&
      p.text.slice(l,l+240)===q.text.slice(r,r+240);
  };
  if(m.tag!==n.tag&&sameReading(3,3))return ["节号变化",m.tag,n.tag];
  if(m.id!==n.id&&sameReading(3,3))return ["页眉变化",m.running,n.running];
  if(m.tag===n.tag&&m.id===n.id&&m.running!==n.running){
    // A count alone would miss a single word swapped for another of
    // the same length. Keep the two original lines intact for review.
    for(let i=3;i<=5;i++){
      if(!p.lines[i+1]||!q.lines[i+1]||p.lines[i+1]>x.start||q.lines[i+1]>y.start||
         p.lines[i+1]-p.lines[i]>158||q.lines[i+1]-q.lines[i]>158)return null;
      const l=pageLabel(p,i),r=pageLabel(q,i);
      if(l!==r)return sameReading(i+1,i+1)?["正文开头有改动",l,r]:null;
    }
  }
  return null;
}
