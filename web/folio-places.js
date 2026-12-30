// This reader is advisory only. Keep every candidate in the original
// order. Opening or dismissing a comparison cannot pick a destination.
const placeCache=new WeakMap();
function placeText(book,t){
  if(!t||t.pin||t.parts||t.tail||t.patch||t.end<=t.start||t.end-t.start>500)return;
  const p=book.pages[t.page];
  const lo=p?.offsets?.[t.start],hi=p?.offsets?.[t.end];
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi<=lo||hi>p.raw.length||hi-lo>660)return;
  // Preserve punctuation, signs, spaces between words and printed dashes.
  // Fold only whitespace. Truncate at code point boundaries.
  const clean=v=>v.replace(/\s+/gu," ").trim();
  const src=clipText(book,t);
  if(!src||!clean(src)||src.length>680)return;
  let before=p.raw.slice(Math.max(0,lo-200),lo),after=p.raw.slice(hi,hi+200);
  if(/[\u202a-\u202e\u2066-\u2069\u0000]/u.test(before+src+after))return;
  if(before.charCodeAt(0)>=0xdc00&&before.charCodeAt(0)<=0xdfff)before=before.slice(1);
  const last=after.charCodeAt(after.length-1);
  if(last>=0xd800&&last<=0xdbff)after=after.slice(0,-1);
  const l=Array.from(clean(before)),r=Array.from(clean(after));
  // Move a cropped outer boundary at most 14 code points so that a
  // reader usually sees a complete word. Never move the annotation.
  function near(letters,back){
    let count=Math.min(76,letters.length);
    const at=i=>letters[back?letters.length-1-i:i];
    const letter=i=>/^[\p{Script=Latin}\p{Script=Greek}\p{M}\d]$/u.test(at(i)||"");
    while(count<90&&letter(count-1)&&letter(count))count++;
    return (back?letters.slice(-count):letters.slice(0,count)).join("");
  }
  const prefix=near(l,true),suffix=near(r,false);
  return {src,words:[prefix,clean(src),suffix],
    left:l.length>Array.from(prefix).length||lo>200,right:r.length>Array.from(suffix).length||hi+200<p.raw.length,
    gapLeft:/\s$/u.test(before),gapRight:/^\s/u.test(after)||/\s$/u.test(p.raw.slice(lo,hi))};
}
function canSeePlaces(row){
  if(!project||row.action||row.readerLocked||row.readerHold||row.byRule||
     !row.from||row.strokes||row.components||row.patch||row.invalidTargets||
     !SUPPORTED.includes(row.type)||!Array.isArray(row.choices)||row.choices.length<2||row.choices.length>12||
     row.choices.some(c=>!c?.to||c.evidence==="manual"))return;
  const prior=placeCache.get(row);
  if(prior&&prior.choices.length===row.choices.length&&row.choices.every((c,i)=>prior.choices[i]===c))return prior.result;
  const spans=[row.from,...row.choices.map(c=>c.to)];
  const text=spans.map((t,i)=>placeText(i?project.b:project.a,t));
  let result;
  if(text.every(Boolean)){
    const cues=placeEngine(text.flatMap(x=>x.words));
    if(cues.length===6+3*row.choices.length)result={text,cues,spans};
  }
  placeCache.set(row,{choices:row.choices.slice(),result});
  return result;
}
function placeParagraph(t,cues,i){
  const [l,s,r]=t.words,j=4+3*(i-1);
  const left=cues[0]===i||(!i&&cues[0]>=1)?cues[1]:0;
  const right=cues[2]===i||(!i&&cues[2]>=1)?cues[3]:0;
  const start=cues[j+1],stop=s.length-cues[j+2];
  const phrase=!i||cues[j]?esc(s):esc(s.slice(0,start))+
    (stop>start?'<em>'+esc(s.slice(start,stop))+'</em>':'<span class="wordCut" aria-label="此处少字"></span>')+
    esc(s.slice(stop));
  // Shorten the shared run to its distinguishing words. The outer
  // boundary is allowed to move inward only. Leave truncated words plain.
  function flank(line,n,other,back){
    const letters=Array.from(line);
    let width=Math.min(Math.max(42,n),letters.length);
    const at=k=>letters[back?letters.length-1-k:k];
    const continues=k=>/^[\p{Script=Latin}\p{Script=Greek}\p{M}\d]$/u.test(at(k)||"");
    while(width<letters.length&&continues(width-1)&&continues(width))width++;
    const value=(back?letters.slice(-width):letters.slice(0,width)).join("");
    const cropped=line!==value;
    const slot=back?value.length-other:other;
    let a=slot,b=slot;
    if(n){
      const word=k=>/[A-Za-z]/.test(value[k]||"");
      if(back){
        while(word(b-1)&&word(b))b++;
        a=slot-1;
        while(a>value.length-n&&(word(a-1)&&word(a)||b-a<5))a--;
        if(a>0&&word(a-1)&&word(a))while(a<b&&word(a))a++;
      }else{
        while(a>0&&word(a-1)&&word(a))a--;
        b=slot+1;
        while(b<n&&(word(b-1)&&word(b)||b-a<5))b++;
        if(b<value.length&&word(b-1)&&word(b))while(b>a&&word(b-1))b--;
      }
      while(a<b&&/\s/u.test(value[a]))a++;
      while(b>a&&/\s/u.test(value[b-1]))b--;
    }
    // Keep the complete cue visible for scripts without word spaces.
    const start=back?value.length-n:other,stop=back?value.length-other:n;
    if(n&&(b<=a||/[\uD800-\uDFFF]/u.test((value[a]||"")+(value[b-1]||"")))){
      a=start;b=stop;
    }
    const inner=n&&b>a?esc(value.slice(0,a))+"<u>"+esc(value.slice(a,b))+"</u>"+esc(value.slice(b)):esc(value);
    return (back&&cropped?"…":"")+inner+(!back&&cropped?"…":"");
  }
  const leading=flank(l,left,cues[cues.length-2],true);
  const trailing=flank(r,right,cues[cues.length-1],false);
  return '<p class="placeSentence" dir="auto">'+(t.left&&!leading.startsWith('…')?'…':'')+leading+(t.gapLeft&&l?' ':'')+
    '<strong>'+phrase+'</strong>'+(t.gapRight&&r?' ':'')+trailing+(t.right&&!trailing.endsWith('…')?'…':'')+'</p>';
}
function openPlaces(row){
  const info=canSeePlaces(row);
  if(!info||rowAt()!==row)return;
  const {cues,text,spans}=info;
  const chosenAt=row.chosen;
  const print=(t,i)=>{
    const book=i?project.b:project.a;
    const page=rangePages(spans[i]);
    const title=headingText(book,spans[i],i?row.choices[i-1].label:row.label);
    const same=i&&cues[4+3*(i-1)];
    const tag=!i?"旧版选区":!same?"选区文字有变":t.src===text[0].src?"选区原文相同":"合并空白后相同";
    const caption='<div class="placeMeta"><span>'+(i?'位置 '+i:'旧版')+' · 第 '+esc(String(page))+' 页</span>'+
      (title?'<bdi>'+esc(short(title,35))+'</bdi>':'')+'</div>';
    const current=chosenAt===i-1;
    const jump=i?'<button type="button" data-visit="'+(i-1)+'" class="textLink" aria-label="到第 '+esc(String(page))+' 页核对位置 '+i+'">'+
      (current?'回到当前处':'去这里核对')+' →</button>':'';
    return '<div class="placeEntry'+(i?'':' placeOld')+'">'+caption+
      '<div class="placeLabel">'+(i?esc(tag):'原来的划线')+'</div>'+
      placeParagraph(t,cues,i)+jump+'</div>';
  };
  const note=row.body?'<p class="placeNote">笔记　<bdi>'+esc(short(row.body,160))+'</bdi></p>':'';
  const hasClue=cues[0]>0||cues[2]>0;
  const legend='<p class="placeLegend">粗体是选区。'+
    (hasClue?'下划线提示哪处保留了旧版附近的措辞。':'')+
    '切换位置后仍需确认。</p>';
  modal("对读 "+row.choices.length+" 个位置",legend+print(text[0],0)+note+
    text.slice(1).map((t,i)=>print(t,i+1)).join(""),[["返回核对",closeModal,"soft","backPlaces"]],"placesView");
  $("modalContent").querySelectorAll("[data-visit]").forEach(b=>b.onclick=()=>{
    const i=Number(b.dataset.visit);
    if(rowAt()!==row||!Number.isInteger(i)||i<0||i>=row.choices.length||
       row.chosen!==chosenAt||canSeePlaces(row)!==info)return;
    closeModal();
    if(i!==row.chosen)selectAlternate(i);
    $("focus").focus({preventScroll:true});
  });
  $("modalHeading").tabIndex=-1;
  $("modalHeading").focus({preventScroll:true});
  // A short viewport can otherwise retain the scroll position of
  // the index or the browser's initial dialog focus.
  $("modalContent").scrollTop=0;
}
function compareLink(container,row){
  const head=container.querySelector(".refine h3");
  if(!head||container.querySelector("#seePlaces")||!canSeePlaces(row))return;
  const button=document.createElement("button");
  button.type="button";
  button.id="seePlaces";
  button.className="textLink";
  button.textContent="对读 "+row.choices.length+" 处";
  button.onclick=()=>openPlaces(row);
  head.replaceChildren(button);
}
