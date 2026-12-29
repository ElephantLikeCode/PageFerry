// A printer's line-end hyphen may split an ordinary word. Keep the
// actual two PDF ranges. Treat this as a layout change only when the
// uninterrupted spelling has an independent witness in the split edition.
const spellingMaps=new WeakMap();
const lineDash=/([a-zA-Z]{3,})[-\u2010]\n([a-z]{3,})/gu;
function spellEvidence(raw){
  const edits=[];
  const clean=raw.normalize("NFKC").replace(lineDash,(all,left,right)=>{
    edits.push([left,right]);return left+right;
  });
  return {edits,text:normalizeSpaces(clean)};
}
function proseIndex(book){
  if(!spellingMaps.has(book)){
    const all=book.pages.map(p=>p.raw.normalize("NFKC")).join("\n\f\n");
    spellingMaps.set(book,{all,joined:spellEvidence(all).text});
  }
  return spellingMaps.get(book);
}
function lineJoin(a,r,b){
  const o=r.choices[0],x=r.from,y=o?.to;
  if(!x||!y||y.tail||o.exact||r.status!=="changed"||
    !["sentence","similar","slot"].includes(r.reason)||r.choices.length!==1||
    o.text_score<95||o.context_score<66||a.failed.length||b.failed.length||
    x.end-x.start<42||x.end-x.start>430||r.issue)return false;
  const old=clipText(a,x),fresh=clipText(b,y);
  const prev=spellEvidence(old),next=spellEvidence(fresh);
  if(prev.text!==next.text||!(prev.edits.length+next.edits.length)||!/[.!?]$/u.test(prev.text))return false;
  if(r.risks.some(k=>k!=="revision")||uncertainAt(b.pages[y.page],y))return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const flank=(page,span,left)=>left?
    spellEvidence(describe(page,Math.max(0,span.start-70),span.start)).text.slice(-28):
    spellEvidence(describe(page,span.end,Math.min(page.text.length,span.end+70))).text.slice(0,28);
  if(![false,true].some(left=>{
    const v=flank(p,x,left);
    return v.length>=26&&v===flank(q,y,left);
  }))return false;
  for(const [doc,fragment] of [[a,prev],[b,next]]){
    const {all,joined}=proseIndex(doc);
    const i=joined.indexOf(prev.text);
    if(i<0||joined.indexOf(prev.text,i+1)>=0)return false;
    for(const [l,t] of fragment.edits){
      const word=l+t;
      if(word.length<8||/^(?:non|pre|post|semi|anti|over|under|inter|cross|mid|multi|self)$/iu.test(l))return false;
      if(!new RegExp("\\b"+word+"\\b","u").test(all))return false;
      const explicit=new RegExp("\\b"+l+"[-\\u2010\\u2011]"+t+"\\b","iu");
      if(explicit.test(all)||explicit.test(proseIndex(doc===a?b:a).all))return false;
    }
  }
  return true;
}

// Recover a typeset line break using the two printed lines, a second
// spelling in each document and the unchanged text on both sides. This
// proof does not remove hyphens in search or modify output coordinates.
// The second spelling cannot be part of a longer word or a compound.
function printedWord(raw){
  return normalizeSpaces(raw.replace(/([a-z]{2,24})[-\u2010]\n([a-z]{2,24})/gu,"$1$2"));
}
const columnsOfWords=new WeakMap();
function spellingRecord(book){
  if(columnsOfWords.has(book))return columnsOfWords.get(book);
  const stream=book.pages.map(p=>p.raw).join("\f");
  const folded=book.pages.map(p=>printedWord(p.raw).toLowerCase()).join("\f");
  const stats=new Map();
  const check=(l,r)=>{
    const key=l+"-"+r;
    if(stats.has(key))return stats.get(key);
    const compound=new RegExp("(?<![\\p{L}\\p{M}\\p{N}])"+l+"[\\-\\u2010\\u2011\\u2212]"+r+"(?![\\p{L}\\p{M}\\p{N}])","iu");
    const simple=new RegExp("(?<![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])"+l+r+"(?![\\p{L}\\p{M}\\p{N}_\\-\\u2010\\u2011])","gu");
    const hit=!compound.test(stream)&&simple.test(stream);
    stats.set(key,hit);
    return hit;
  };
  const one=s=>{
    const key=s.toLowerCase(),i=folded.indexOf(key);
    return i>=0&&folded.indexOf(key,i+1)<0;
  };
  const index={check,one};
  columnsOfWords.set(book,index);
  return index;
}
function nearSection(book,s,skipHeader){
  const page=book.pages[s.page];
  const k=page.lines.findLastIndex(t=>t<=s.start);
  const out=[];
  for(let line=k-1;line>=(skipHeader?1:0)&&line>=k-24;line--){
    const u=pageLabel(page,line);
    if(!u||u.length>144)continue;
    if(/(?:[:：|–]|[—\-]\s*)$/u.test(u)&&!/[a-z]{2}[-\u2010]$/u.test(u)||
       /^(?:[0-9]+(?:\.[0-9]+){0,3}\.?\s+|(?:Figure|Table|Chapter|Section|Appendix|Part)\s+)\p{L}/iu.test(u)||
       (u.length<=46&&!/[,.，。;；!?！？-]$/u.test(u)&&(!line||/[.;。；!?！？]$/u.test(pageLabel(page,line-1)))))out.push(u);
  }
  return out;
}
function sharedOwner(a,x,b,y,skipHeader=false){
  const u=ownerAt(a,x),v=ownerAt(b,y);
  if((u||v)&&(!u||!v||u.title!==v.title||u.chapter!==v.chapter||u.key!==v.key))return false;
  return identicalArray(nearSection(a,x,skipHeader),nearSection(b,y,skipHeader));
}
async function checkWordLines(book,s,t,other){
  const text=clipText(book,s),page=book.pages[s.page],base=page.offsets[s.start];
  if(page.rotation||page.dynamic||page.raw.slice(base,base+text.length)!==text||
     uncertainAt(page,{start:s.start-24,end:s.end+24}))return false;
  const found=[...text.matchAll(/([a-z]{2,24})[-\u2010]\n([a-z]{2,24})/gu)];
  if(found.length>4)return false;
  if(!found.length)return true;
  const grid=await book.grid(s.page);
  for(const m of found){
    const [,l,r]=m;
    const lo=base+m.index,hi=lo+m[0].length;
    // Reject fragments of names, alphanumerics, code, a pre-existing
    // compound or a productive prefix where a dash can change meaning.
    if(/[\p{L}\p{M}\p{N}_\u2010\u2011-]/u.test((page.raw[lo-1]||"")+(page.raw[hi]||""))||
       /^(?:un|co|re|de|no|non|pre|post|semi|anti|over|under|inter|cross|mid|multi|self|well|ex|pro|counter|high|low|off|on)$/iu.test(l)||
       l.length+r.length<6||l.length+r.length>32||!t.check(l,r)||!other.check(l,r))return false;
    const edge=lo+l.length+2;
    const k=page.lines.findIndex(i=>page.offsets[i]===edge);
    if(k<=0)return false;
    const at=page.lines[k]-1,left=page.lines[k-1],right=page.lines[k+1]??page.text.length;
    if(at<s.start+l.length||at+r.length>=s.end||
      !book.core.printedBreak(grid,left,at,right,l.length,r.length))return false;
  }
  return true;
}
async function wordBreakProof(a,row,b){
  const c=row.choices[0],x=row.from,y=c?.to;
  if(!x||!y||x.pin||y.pin||x.parts||y.parts||x.tail||y.tail||
    row.issue||row.patch||row.strokes||row.replyTo||row.brokenEdit||!row.anchored||
    !SUPPORTED.includes(row.type)||row.choices.length!==1||c.exact||c.text_score<95||
    row.status!=="changed"||!["sentence","slot","similar"].includes(row.reason)||
    row.risks.length!==1||row.risks[0]!=="revision"||x.end-x.start<42||x.end-x.start>480||
    !validTarget(b,row,y)||a.failed.length||b.failed.length)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const u=clipText(a,x),v=clipText(b,y);
  if(!/[a-z]{2}[-\u2010]\n[a-z]{2}/u.test(u+"\f"+v)||u===v||!/[.!?]$/u.test(u)||
     Math.min(x.start,y.start,p.text.length-x.end,q.text.length-y.end)<24||
     headingConflict(a,x,b,y))return false;
  const plain=printedWord(u);
  if(plain!==printedWord(v)||!/\p{L}.{22,}\p{L}/u.test(plain)||!sharedOwner(a,x,b,y))return false;
  const scope=(page,s)=>[normalizeSpaces(describe(page,s.start-24,s.start)),
    normalizeSpaces(describe(page,s.end,s.end+24))];
  const old=scope(p,x),next=scope(q,y);
  if(!identicalArray(old,next)||old.some(t=>(t.match(/\p{Letter}/gu)||[]).length<12))return false;
  const left=spellingRecord(a),right=spellingRecord(b);
  return left.one(plain)&&right.one(plain)&&await checkWordLines(a,x,left,right)&&await checkWordLines(b,y,right,left);
}
