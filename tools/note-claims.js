// Identify a single changed physical quantity that is actually present
// in the annotation. Changes nearby, on their own, are not note conflicts.
// The bounded tokenizer reads the original glyphs, never the normalized
// relocation key. Keep unit case, comparison signs, decimals and ranges.
const citationUnit=/(?:毫秒|微秒|纳秒|分钟|小时|摄氏度|华氏度|毫米|厘米|千米|公里|微米|纳米|平方公里|平方米|平方厘米|千克|公斤|毫克|微克|毫升|千瓦时|千瓦|千赫兹|赫兹|个月|万元|毫安|秒|米|克|升|吨|天|元|人|次|例|页|年|GB\/s|MB\/s|km\/h|m\/s²?|mL\/min|mg\/kg|[μµ]g\/[mM][lL]|mmHg|mmol\/L|mg\/L|g\/L|[μµ]L|[μµ]l|[nmpμµ]M|[μµ]g|°[CF]|℃|℉|µm|μm|nm|mm|cm|km|m[²³]|km²|ft|inches|ns|µs|μs|ms|min|mins|sec|hrs|hours?|days?|years?|weeks?|kg|mg|mL|ml|kHz|MHz|GHz|Hz|kPa|MPa|Pa|kWh|kW|mW|dB|mV|mA|TB|GB|MB|KB|GiB|MiB|fps|rpm|items?|participants?|samples?|m|s|h|g|L|V|W|K|%|％|‰)/u;
// A visible Chinese unit can span two physical lines. Identify a break
// only inside a known unit. Preserve the numeric string and real note indices.
const citationUnitSource=citationUnit.source.replace(/[\u3400-\u9fff]{2,}/gu,
  token=>Array.from(token).join("(?:\\r?\\n)?"));
const citationPattern=new RegExp(
  String.raw`(?<![a-zA-Z0-9,_./:+−<>≤≥=~±\-])(?:<=|>=|[=<>≤≥≈~])?[ \t\u00a0]*(?:[+\-−][ \t\u00a0]*)?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,12})(?:\.[0-9]{1,10})?[ \t\u00a0]*`
  +citationUnitSource+String.raw`(?![a-zA-Z0-9/²³%])`,"gu");
// Compare equivalent decimal spellings without converting through floats.
// A change of unit, sign, qualifier or magnitude is never rounded away.
function citationNumberKey(s){
  return s.replace(/[ \t\u00a0]/gu,"").replace(/−/gu,"-").replace(/％/gu,"%")
    .replace(/(?<=[=<>≤≥])\./gu,"0.")
    .replace(/\.[0-9]+/gu,d=>d.replace(/0+$/u,"").replace(/^\.$/u,""));
}
function citationAmounts(text,physical=false){
  const values=[];
  // Keep raw offsets for page comparisons. Regular wrapping is a single
  // space; only a break between two CJK glyphs can join an explicit unit.
  const scan=physical?text.replace(/\r?\n/gu,(br,i)=>{
    const cjk=c=>/[\u3400-\u9fff]/u.test(c||"");
    return cjk(text[i-1])&&cjk(text[i+br.length])?br:" ".repeat(br.length);
  }):text;
  // In papers the variable is part of the observation. Never turn an
  // anonymous citation number, figure label or year into a measurement.
  const stats=/(?<![A-Za-z0-9_])(?:[pP][ \t]*(?:<=|>=|[=<>≤≥])[ \t]*(?:[01](?:\.[0-9]{1,12})?|\.[0-9]{1,12})|[nN][ \t]*=[ \t]*(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,9}))(?![0-9A-Za-z_%/]|[.,][0-9])/gu;
  for(const m of scan.matchAll(stats)){
    if(values.length>=16)return;
    const s=m[0],end=m.index+s.length;
    if(/^\s*(?:[.%]\d|[%％]|[×*^])/u.test(scan.slice(end)))return;
    if(/^[pP]/u.test(s)&&Number(s.match(/[\d.]+$/u)?.[0])>1)return;
    values.push({i:m.index,end,print:s,key:citationNumberKey(s)});
  }
  for(const m of scan.matchAll(citationPattern)){
    let s=m[0].trimStart(),i=m.index+m[0].length-s.length;
    if(!physical&&/[\n\r]/u.test(s))return;
    const printed=physical?s.replace(/(?<=[\u3400-\u9fff])\r?\n(?=[\u3400-\u9fff])/gu,""):s;
    if(values.some(v=>i<v.end&&i+s.length>v.i))return;
    const prefix=text.slice(Math.max(0,i-5),i);
    if(!/^(?:<=|>=|[=<>≤≥≈~+\-−])/u.test(s)&&/[=<>≤≥≈~+\-−±]\s*$/u.test(prefix))return;
    if(values.length>=16||s.length>62)return;
    // Whitespace separating a unit may change. Decimal commas, signs and
    // unit conversions remain visible and are not numerically simplified.
    values.push({i,end:i+s.length,print:printed,key:citationNumberKey(printed)});
  }
  return values.sort((a,b)=>a.i-b.i);
}
const citationText=s=>s.replace(/[ \n\t\r\u00a0]+/gu," ").trim();
function citationContext(book,z){
  if(!z||z.parts||z.tail||z.pin||z.patch||!Number.isInteger(z.page)||
      !Number.isInteger(z.start)||!Number.isInteger(z.end))return;
  const p=book.pages[z.page],i=p?.offsets?.[z.start],t=p?.offsets?.[z.end];
  if(!p||p.dynamic||!p.offsets||z.start<0||z.start>=z.end||z.end>p.text.length||
    !Number.isInteger(i)||!Number.isInteger(t)||i<0||t>p.raw.length||t-i>460||t<=i||
    uncertainAt(p,z))return;
  let lo=i,hi=t;
  while(hi>lo&&/\s/u.test(p.raw[hi-1]))hi--;
  while(lo<hi&&/\s/u.test(p.raw[lo]))lo++;
  const raw=p.raw.slice(lo,hi);
  if(raw.length<2||citationText(raw)!==citationText(clipText(book,z)))return;
  const boundary=j=>{
    const c=p.raw[j];
    if("。！？；!?;".includes(c))return true;
    if(c==="."&&(!p.raw[j+1]||/\s/u.test(p.raw[j+1]))){
      const end=p.raw.slice(Math.max(0,j-6),j);
      return !/(?:\b(?:Mr|Ms|Dr|Ref|Fig|Prof|Vol|No|al|e\.g|i\.e)|\b[A-Z])$/u.test(end);
    }
    return c==="\n"&&p.raw[j+1]==="\n";
  };
  let a=lo,b=hi;
  if(a>0)while(a>Math.max(0,lo-320)&&!boundary(a-1))a--;
  if(!boundary(hi-1)){
    while(b<Math.min(hi+320,p.raw.length)&&!boundary(b))b++;
    if(b<p.raw.length&&boundary(b))b++;
  }
  const local=p.raw.slice(a,b);
  if(/[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u.test(local))return;
  const clean=s=>s.replace(/\s/gu," ");
  const line=clean(local),numbers=citationAmounts(local,true);
  if(!numbers?.length)return;
  let zones="";
  for(const q of numbers){
    if(q.end<=lo-a)zones+="L";
    else if(q.i>=hi-a)zones+="R";
    else if(q.i>=lo-a&&q.end<=hi-a)zones+="Q";
    else return;
  }
  return {line,word:citationText(raw),zones,numbers,start:lo-a,end:hi-a};
}
function citationFact(book,r,span,note){
  if(!span||!r.from||r.strokes||r.readerHold||r.components||!SUPPORTED.includes(r.type)||visualMark(r)||
     !note||note.length>5000||!/[0-9]/u.test(note)||
     /[\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/u.test(note))return;
  const mentions=citationAmounts(note);
  if(!mentions?.length)return;
  const x=citationContext(book.a,r.from),y=citationContext(book.b,span);
  if(!x||!y)return;
  const keys=values=>values.map(v=>v.key).join("|");
  const original=keys(x.numbers),updated=keys(y.numbers),memo=keys(mentions);
  const encoded=citationSlot(memo,original,updated,x.zones,y.zones);
  const good=n=>Number.isSafeInteger(n)&&n>=1&&n<=256;
  let pos,after,tag,advice="";
  if(good(encoded)){
    pos=after=Math.floor((encoded-1)/16);
    tag=mentions[(encoded-1)%16];
  }else{
    // An adjacent value can still be checked when separate parts of the
    // sentence were rewritten. This is always an advisory with no draft.
    if(mentions.length!==1||x.word!==y.word||r.choices.length!==1||
       x.word.replace(/\s/gu,"").length<10)return;
    tag=mentions[0];
    const clean=s=>citationText(s).replace(/\s+/gu," ");
    const gap=(part,q,right)=>right?
      clean(part.line.slice(part.end,q.i)):clean(part.line.slice(q.end,part.start));
    const shape=k=>k.replace(/[0-9]+(?:\.[0-9]+)?/gu,"#");
    for(const right of [true,false]){
      const i=right?x.numbers.length-1:0,j=right?y.numbers.length-1:0;
      const a=x.numbers[i],b=y.numbers[j];
      if(shape(a.key)!==shape(b.key)||a.key===b.key||
        !/^[0-9<>≤≥]/u.test(a.key))continue;
      const between=gap(x,a,right);
      if(between.length>22||between!==gap(y,b,right)||
         /[0-9,，。؛;:：≠<≤>≥%％=+\-−±]/u.test(between))continue;
      // No invented inequality when the note omits a comparator. Show
      // both printed thresholds literally and require human judgement.
      const sign=a.key.match(/^(?:<=|>=|[<>≤≥])/u)?.[0]||"";
      const implicit=sign&&a.key.slice(sign.length)===tag.key;
      if(!implicit&&a.key!==tag.key)continue;
      if(implicit&&[...x.numbers,...y.numbers].some(t=>t.key===memo||t.key===b.key.slice(sign.length)))continue;
      const code=citationEdge(a.key,original,updated,x.zones,y.zones,right);
      if(!good(code)||Math.floor((code-1)/16)!==i||(code-1)%16!==j)continue;
      if(advice)return;
      pos=i;after=j;advice=implicit?"threshold":"adjacent";
    }
    if(!advice)return;
  }
  const old=x.numbers[pos],fresh=y.numbers[after];
  if(!old||!fresh||!tag||(advice!=="threshold"&&tag.key!==old.key)||old.key===fresh.key)return;
  // For a changed selection require a literal alignment once the two
  // measurements are hidden. An outline alone cannot bind an amount.
  const grey=(s,n)=>citationText(s.slice(0,n.i)+" # "+s.slice(n.end));
  const parallel=grey(x.line,old)===grey(y.line,fresh);
  if(x.word!==y.word&&!parallel)return;
  if(x.word===y.word&&!parallel&&x.word.replace(/\s/gu,"").length<4)return;
  return {x,y,tag,old,fresh,zone:x.zones[pos],span,note,parallel,advice};
}
const noteCitations=new WeakMap();
const citationBlocked=new WeakSet();
function warnCitations(book){
  if(!book||book.isDemo)return;
  for(const row of book.rows){
    if(!row.body||!row.from||!row.choices?.length||row.status==="unsupported"||row.readerHold)continue;
    const candidate=chosen(row)||(row.choices.length===1?row.choices[0].to:null);
    if(!candidate)continue;
    let link;
    try{link=citationFact(book,row,candidate,row.body)}catch{
      citationBlocked.add(row);row.batch=false;
      if(row.status==="same"){row.status="review";row.reason="unverified"}
      continue;
    }
    if(!link)continue;
    noteCitations.set(row,{book,link});
    row.batch=false;
    if(row.status==="same"){row.status="review";row.reason="surrounding"}
  }
}
function liveCitation(row,book=project){
  const record=noteCitations.get(row);
  if(record&&record.book!==book||!record&&!row.manual&&row.originalBody===row.body||citationBlocked.has(row))return;
  const at=chosen(row)||(row.choices.length===1?row.choices[0].to:null);
  if(!at)return;
  if(record&&row.body===record.link.note&&spanKey(at)===spanKey(record.link.span))return record.link;
  try{return citationFact(book,row,at,row.body)}catch{return}
}
function citationExcerpt(line,n,width=44){
  let lo=Math.max(0,n.i-width),hi=Math.min(line.length,n.end+width);
  while(lo>0&&/[\udc00-\udfff]/u.test(line[lo]))lo--;
  while(hi<line.length&&/[\udc00-\udfff]/u.test(line[hi]))hi++;
  return (lo?"…":"")+citationText(line.slice(lo,hi))+(hi<line.length?"…":"");
}
