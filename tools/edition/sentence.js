// Proof of a stable sentence. Only called after the baseline document, label,
// role, duplicate and publication checks. Never change a decision or a note.
const sentenceEvidence=(()=>{
 const invisible=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ud800-\udfff\ue000-\uf8ff\ufeff\ufffd]/u;
 const lower=s=>s.toLowerCase().replace(/[-‐\u00ad]/gu,"");
 const layout=s=>s.replace(/\ufb00/gu,"ff").replace(/\ufb01/gu,"fi").replace(/\ufb02/gu,"fl")
  .replace(/\ufb03/gu,"ffi").replace(/\ufb04/gu,"ffl")
  .replace(/([\p{Script=Han}])\r?\n(?=\p{Script=Han})/gu,"$1")
  .replace(/[\r\n\t \u00a0]+/gu," ")
  .replace(/([A-Za-z]{2}[-‐]) (?=[a-z]{2})/gu,"$1")
  .replace(/([A-Za-z0-9]) (?=[)\]])/gu,"$1")
  .replace(/([A-Za-z)\]]) (?=, )/gu,"$1")
  .replace(/([A-Za-z0-9)\]]) (?=\. [A-Z])/gu,"$1")
  .replace(/(\d+ ?)µ(?=(?:m|g|s|L|l|M|mol|mole|V|F|A|N|W|Hz)(?:[\s,.\/)]|$))/gu,"$1μ")
  .replace(/(https?:\/\/) (?=[a-z0-9])/gu,"$1");
 function expand(p,x,sel){
  const i=p.offsets[x.start],e=p.offsets[x.end],t=i+sel.length;
  if(!Number.isInteger(i)||!Number.isInteger(e)||i<0||t>e||e>p.raw.length||
     p.raw.slice(i,t)!==sel||!/^[ \t\r\n]*$/u.test(p.raw.slice(t,e)))return;
  return [p.raw.slice(Math.max(0,i-900),i),sel,p.raw.slice(t,t+900)];
 }
 function span(a,b,left){
  let i=0;
  while(i<a.length&&i<b.length&&a[left?a.length-1-i:i]===b[left?b.length-1-i:i])i++;
  return left?a.slice(a.length-i):a.slice(0,i);
 }
 function side(p,x,q,y,before,u,v){
  const text=(p,x)=>before?p.text.slice(Math.max(0,x.start-72),x.start):p.text.slice(x.end,x.end+72);
  const shared=lower(span(text(p,x),text(q,y),before));
  if(shared.length<32||!oneCitation(u.seen,shared)||!oneCitation(v.seen,shared))return "";
  return shared;
 }
 function stop(s){
  // Use only terminal punctuation with unambiguous adjoining text.
  // Exclude initials, decimals, ellipses, common reference abbreviations.
  if(/[\p{L}\p{N}）]([。！？]) *[\p{Script=Han}（]/u.test(s))return true;
  for(const m of s.matchAll(/([a-z]{3,}|[0-9]{2,}|[)\]])([.?!]) ["“(]?[A-Z](?:[A-Za-z]{2,}|[, ]|\.)/gu)){
   if(!/^(?:fig|eqs|ref|refs|resp|suppl|etc|approx|rev|chap|vol|drs|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)$/u.test(m[1]))return true;
  }
  return false;
 }
 // A note referring to a value or a word lost from the nearby passage
 // is never an automatic carry. Check both snippets, including Chinese
 // character pairs. This is a veto, not proof that the claim still holds.
 function refers(a,b,body){
  // Fold only for vetoes. Do not use a normalized number or word to prove
  // a match. Compare whole terms, so "18" does not survive inside "118".
  const line=t=>layout(t.normalize("NFKC")).replace(/[\u2212\u2012]/gu,"-").replace(/[\t\r\n ]+/gu," ");
  const before=line(a.join("")),after=line(b.join("")),memo=line(body);
  const tokenize=s=>{
    const result=new Map();
    const add=t=>result.set(t,(result.get(t)||0)+1);
    for(const m of s.matchAll(/[+\-]?[0-9]+(?:[.,:/][0-9]+)*(?:[eE][+\-]?[0-9]+)?|[\p{Script=Latin}\p{Script=Greek}]+|[\p{Script=Han}]+/gu)){
      const token=m[0];
      if(/\p{Script=Han}/u.test(token)){
        for(let i=1;i<token.length;i++)add(token.slice(i-1,i+1));
      }else if(/[0-9]/u.test(token)){
        add(token);
        const next=s.slice(m.index+token.length,m.index+token.length+22).match(/^ ?([A-Za-zμ°%‰]+|[\p{Script=Han}]{1,2})/u);
        if(next)add(token+" "+next[1]);
      }else if(token.length>=3)add(token.toLowerCase());
    }
    return result;
  };
  const old=tokenize(before),fresh=tokenize(after),words=tokenize(memo);
  for(const k of words.keys()){
    if(old.has(k)&&old.get(k)!==fresh.get(k))return true;
    if(/^\d|^[+\-]\d/u.test(k)&&old.has(k)){
      for(const [w,n] of old)if(w.startsWith(k+" ")&&fresh.get(w)!==n)return true;
    }
  }
  const polarity=t=>(t.toLowerCase().match(/\b(?:not|none|cannot|no|never|nor|neither|without|except|only|unless|must|should|may|before|after|positive|negative|increase\w*|decrease\w*|lost|gain\w*|improv\w*|deteriorat\w*|reject\w*|accept\w*|exclu\w*|inclu\w*|above|below|less|more|higher|lower|fewer|denied|non-?significant|insignificant|valid|invalid)\b|[<>≤≥=±%°‰不否无未仅非增减少超正负禁限除]/gu)||[]).join("|");
  const near=arr=>line(arr[0].slice(-156))+" "+line(arr[2].slice(0,156));
  if(polarity(near(a))!==polarity(near(b)))return true;
  // A note can refer to a clause just outside the highlight excerpt.
  // Match the neighbourhood of each term, including quantities repeated
  // elsewhere in the same paragraph and negatives inserted near that term.
  const context=(s,k)=>{
    const v=s.toLowerCase(),items=[];
    for(let i=v.indexOf(k);i!==-1&&items.length<12;i=v.indexOf(k,i+k.length)){
      const before=v.slice(Math.max(i-72,0),i),after=v.slice(i+k.length,i+k.length+72);
      const units=t=>(t.match(/[+\-]?\d+(?:[.,:/]\d+)*(?: ?[%°‰μa-z]+)?/gu)||[]).join(";");
      items.push([polarity(before),polarity(after),units(before),units(after)]);
    }
    return JSON.stringify(items);
  };
  if(words.size>250)return true;
  for(const k of words.keys())if(old.has(k)&&context(before,k)!==context(after,k))return true;
  return false;
 }
 function certify(p,x,q,y,old,fresh,u,v,row){
  if(row.choices.length>6||row.choices[0].context_score<88||editionMemo.refersToLayout(row.body))return 0;
  const a=expand(p,x,old[1]),b=expand(q,y,fresh[1]);
  if(!a||!b||refers(a,b,row.body||""))return 0;
  const quote=layout(a[1]);
  if(!quote||quote!==layout(b[1])||quote!==quote.trim()||invisible.test(a[1]+b[1]))return 0;
  const letters=(quote.match(/\p{Letter}/gu)||[]).length;
  if(letters<3)return 0;
  const left=side(p,x,q,y,true,u,v),right=side(p,x,q,y,false,u,v);
  const ink=lower(p.text.slice(x.start,x.end));
  if(!left||!right||left===right||ink!==lower(q.text.slice(y.start,y.end))||
     !oneCitation(u.seen,left+ink+right)||!oneCitation(v.seen,left+ink+right))return 0;
  const l=span(layout(a[0]),layout(b[0]),true),r=span(layout(a[2]),layout(b[2]),false);
  if(l.length<36||r.length<36||invisible.test(l+r)||l.length+r.length<138)return 0;
  if((letters<10||row.choices.length>1)&&(l.length<44||r.length<44||l.length+r.length<175))return 0;
  const checked=quoteEnclosure(old[0],quote,old[2],fresh[0],quote,fresh[2]);
  if((checked===1||checked===2)&&stableTerms(old,fresh)&&Math.min(l.length,r.length)>=70&&letters>=6&&stop(l)&&stop(r))return 4;
  const stable=stableTerms(old,fresh);
  if(!stop(l)||!stop(r))return 0;
  if(!stable&&Math.min(l.length,r.length)<42)return 0;
  return 5;
 }
 certify.refers=refers;
 return certify;
})();
