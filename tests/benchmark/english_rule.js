// Use published English line-breaking patterns as a necessary check.
// These data are read as strings. Never interpret or compile a TeX file.
const englishBreakSource=@@TEX@@;
let usPatternIndex;
function conventionalBreak(left,right){
  const word=left+right;
  if(!/^[a-z]{7,32}$/.test(word)||left.length<2||right.length<3)return false;
  if(!usPatternIndex){
    const list=englishBreakSource.replace(/%.*$/gm,"");
    const body=list.split("\\patterns{")[1].split("}")[0];
    const lex=list.split("\\hyphenation{")[1].split("}")[0];
    const nodes=new Map(),exceptions=new Map();
    let count=0;
    for(const row of body.trim().split(/\s+/u)){
      if(!/^[a-z.0-9]+$/.test(row))throw Error("Unexpected hyphenation pattern");
      let at=nodes,weights=[0];
      for(const c of row){
        if(c>="0"&&c<="9"){weights[weights.length-1]=Number(c);continue}
        if(!at.has(c))at.set(c,new Map());
        at=at.get(c);weights.push(0);
      }
      if(at.weights)weights=weights.map((v,i)=>Math.max(v,at.weights[i]));
      at.weights=weights;
      count++;
    }
    for(const row of lex.trim().split(/\s+/u)){
      let i=0;const cuts=[];
      for(const c of row)if(c==="-")cuts.push(i);else i++;
      exceptions.set(row.replaceAll("-",""),cuts);
    }
    if(count!==4938||exceptions.size!==14)throw Error("Incomplete break tables");
    usPatternIndex={nodes,exceptions};
  }
  const {nodes,exceptions}=usPatternIndex;
  if(exceptions.has(word))return exceptions.get(word).includes(left.length);
  const raw="."+word+".",index=left.length+1;
  let weight=0;
  for(let i=0;i<=index;i++){
    let cur=nodes;
    for(let j=i;j<raw.length;j++){
      cur=cur.get(raw[j]);if(!cur)break;
      if(cur.weights&&index-i<cur.weights.length)weight=Math.max(weight,cur.weights[index-i]);
    }
  }
  return weight%2===1;
}

const hyphenEditionCache=new WeakMap();
function wordProofIndex(book){
  if(hyphenEditionCache.has(book))return hyphenEditionCache.get(book);
  const full=book.pages.map(p=>p.raw).join("\f");
  const flat=book.pages.map(p=>printedWord(p.raw)).join("\f").toLowerCase();
  const uses=new Map();
  const count=word=>{
    if(!uses.has(word)){
      const boundary="\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011\\u2212";
      const pattern=new RegExp("(?<!["+boundary+"])"+word+"(?!["+boundary+"])","gu");
      let n=0;
      for(const _ of full.matchAll(pattern)){if(++n===2)break}
      uses.set(word,n);
    }
    return uses.get(word);
  };
  const unique=text=>{
    const key=text.toLowerCase(),k=flat.indexOf(key);
    return k>=0&&flat.indexOf(key,k+1)<0;
  };
  const info={count,unique,full};hyphenEditionCache.set(book,info);
  return info;
}
// These prefixes, particle words and compound nouns can change meaning.
// Reject even if a line end would be conventional for the continuous form.
const refusedStart=/^(?:un|co|re|de|no|non|pre|post|semi|anti|over|under|inter|cross|mid|multi|self|well|ex|pro|counter|high|low|off|on|up|out|sub|mis|dis|auto|micro|macro|hyper|ultra|extra|meta|super|intra|all|any|by|down|one|two|top|end|first|second|short|long|every|some|new|free|time|real|full|half|ever|old|case|left|right|third|fine|highly|per|part|back|work|world|forward|day|life|home|black|white|open|close|closed|true|false|less|more|raw|whole|use|test|data|deep|state|art|stand|wide|small|near|far|hard|soft|large|fast|slow|early|late|front|next|north|south|east|west|upper|lower|run|red|blue|green|alternative)$/;
function purePrintedBreaks(text){
  return [...text.matchAll(/([a-z]{2,24})[-\u2010]\n([a-z]{2,24})/gu)].map(match=>[match[1],match[2]]);
}
function englishFlanks(p,x,q,y,quote){
  const context=(page,s,left)=>{
    const u=left?Math.max(0,s.start-150):s.end;
    const v=left?s.start:Math.min(page.text.length,s.end+150);
    return printedWord(describe(page,u,v));
  };
  const matches=(a,b)=>{
    let n=0;
    while(n<Math.min(a.length,b.length)&&a[n]===b[n])n++;
    return n;
  };
  const left=[context(p,x,true),context(q,y,true)];
  const right=[context(p,x,false),context(q,y,false)];
  const l=matches(...left.map(u=>Array.from(u).reverse())),r=matches(...right);
  if(Math.min(l,r)>=16&&l+r>=54)return true;
  // Accept a complete sentence with one unchanged flank only at a
  // sentence boundary. Do not silently accept an added qualifier.
  if(!/^[A-Z][a-z]/.test(quote)||!/[.!?]$/.test(quote)||quote.length<76)return false;
  if(l>=40&&r<16&&right.every(t=>!t||/^[A-Z][a-z]/.test(t)))return true;
  return r>=40&&left[0].slice(-1)===left[1].slice(-1)&&left.every(t=>!t||/[.!?]$/.test(t));
}
async function verifyEnglishBreak(a,row,b){
  const c=row.choices[0],x=row.from,y=c?.to;
  if(!x||!y||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts||
     row.issue||row.patch||row.strokes||row.replyTo||row.brokenEdit||!row.anchored||
     !SUPPORTED.includes(row.type)||row.choices.length!==1||c.exact||c.text_score<95||
     row.status!=="changed"||!["sentence","slot"].includes(row.reason)||
     row.risks.length!==1||row.risks[0]!=="revision"||x.end-x.start<42||x.end-x.start>500||
     !validTarget(b,row,y)||a.failed.length||b.failed.length||row.changedHeading)return false;
  const p=a.pages[x.page],q=b.pages[y.page],old=clipText(a,x),next=clipText(b,y);
  const text=printedWord(old);
  if(!text||text!==printedWord(next)||text===normalizeSpaces(old)&&text===normalizeSpaces(next)||
     (text.match(/[a-z]+/g)||[]).length<7||!/[.!?]$/.test(text)||
     headingConflict(a,x,b,y)||roleBoundary(a,x,b,y)||
     !englishFlanks(p,x,q,y,text))return false;
  if(!sharedOwner(a,x,b,y))return false;
  const parts=[purePrintedBreaks(old),purePrintedBreaks(next)];
  if(!parts[0].length&&!parts[1].length||parts[0].length+parts[1].length>3)return false;
  const l=wordProofIndex(a),r=wordProofIndex(b);
  if(!l.unique(text)||!r.unique(text))return false;
  const ok=(pre,post)=>{
    const compound=new RegExp("(?<![\\p{L}\\p{M}\\p{N}])"+pre+"[-\\u2010\\u2011\\u2212]"+post+"(?![\\p{L}\\p{M}\\p{N}])","iu");
    if(!conventionalBreak(pre,post)||refusedStart.test(pre)||compound.test(l.full)||compound.test(r.full))return false;
    const word=pre+post,count=l.count(word)+r.count(word);
    if(!count||count===1&&(pre.length<3||word.length<9))return false;
    // The two halves must not both occur independently as words.
    if(l.count(pre)+r.count(pre)>0&&l.count(post)+r.count(post)>0)return false;
    return true;
  };
  for(const [i,blocks]of parts.entries()){
    const target=i?old:next;
    for(const [before,after]of blocks){
      const complete=new RegExp("(?<![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])"+before+after+"(?![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])","u");
      if(!complete.test(target)||!ok(before,after))return false;
    }
  }
  const check={check:ok};
  return await checkWordLines(a,x,check,check)&&await checkWordLines(b,y,check,check);
}
