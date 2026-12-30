// Manual retrieval only. There is no call to the matcher, to applyRows,
// or to a save action from here. Returned spans use the printed offsets.
const quoteDashes=new WeakMap();
function physicalDashes(p){
  const cached=quoteDashes.get(p);
  if(cached)return cached;
  const indexes=[];
  if(p.offsets&&p.raw&&p.text.length<=240000){
    for(const m of p.text.matchAll(/[-‐]/gu)){
      const i=m.index;
      if(i<2||!/^[a-z]{2}[-‐][a-z]{2}$/.test(p.text.slice(i-2,i+3)))continue;
      const a=p.offsets[i],b=p.offsets[i+1];
      if(!(a>=0&&b>a&&b-a<=64))continue;
      if(/^[-‐][ \t]*\r?\n[ \t]*$/.test(p.raw.slice(a,b)))indexes.push(i);
    }
  }
  const cuts=new Int32Array(indexes);
  quoteDashes.set(p,cuts);
  return cuts;
}
const quoteClean=s=>s.replace(/\s+/gu," ").replace(/[\u0000-\u001f\u007f\ufffd\u202a-\u202e\u2066-\u2069]/gu,"□").trim();
function quoteBoundary(p,v){
  return Number.isInteger(v)&&v>=0&&v<=p.text.length&&
    !(v>0&&v<p.text.length&&(p.offsets[v]===p.offsets[v-1]||
      (p.text.charCodeAt(v)&0xfc00)===0xdc00));
}
function makeQuote(row){
  const s=row.from;
  if(!s||s.parts||s.tail||s.patch||s.pin||!SUPPORTED.includes(row.type)||
    row.strokes||row.issue||row.readerHold||row.readerLocked||row.brokenEdit||
    row.patch||row.replyTo||row.components||row.action)return;
  const p=project.a.pages[s.page];
  if(!p?.offsets||!p.raw||p.text.length>240000||s.end-s.start<8||s.end-s.start>440||
    !quoteBoundary(p,s.start)||!quoteBoundary(p,s.end))return;
  const indexes=physicalDashes(p);
  if(indexes.length>8192)return;
  const omit=new Set(indexes);
  // Don't lose the dash at a selection boundary, e.g. a prefix "multi-".
  omit.delete(s.end-1);
  const view=(a,b)=>{
    let text="";
    for(let k=a;k<b;k++)if(!omit.has(k))text+=p.text[k];
    return text;
  };
  const raw=p.text.slice(s.start,s.end);
  const plain=view(s.start,s.end);
  const holes=[...raw.matchAll(/[\u0000-\u001f\u007f\ufffd]/gu)];
  if(plain.length<8||/[\u202a-\u202e\u2066-\u2069]/u.test(raw)||holes.length>1)return;
  if(holes.length){
    const i=plain.search(/[\u0000-\u001f\u007f\ufffd]/u);
    if(plain.length<32||i<8||plain.length-i-1<8)return;
  }
  return {raw,plain,page:s.page,damaged:!!holes.length,
    left:view(Math.max(0,s.start-88),s.start).slice(-72),
    right:view(s.end,Math.min(p.text.length,s.end+88)).slice(0,72),
    src:quoteClean(clipText(project.a,s))};
}
function quotedSpans(book,row,q){
  const found=new Map(),empty=new Int32Array();
  let seen=0,total=0,limited=false;
  for(const [page,p]of book.pages.entries()){
    total+=p.text.length;
    if(total>5000000){limited=true;break}
    if(!p.offsets||!p.raw||p.text.length>240000){limited=true;continue}
    const cuts=physicalDashes(p);
    const variants=[[q.raw,empty]];
    if(cuts.length>8192)limited=true;
    else if(cuts.length||q.raw!==q.plain)variants.push([q.plain,cuts]);
    for(const [v,dashes]of variants){
      const out=locateEngine(p.text,dashes,v,q.left,q.right);
      if(out.length>=405)limited=true;
      for(let i=0;i<out.length;i+=5){
        if(++seen>500)break;
        const s={page,start:out[i],end:out[i+1]};
        if(!quoteBoundary(p,s.start)||!quoteBoundary(p,s.end)||!validTarget(book,row,s))continue;
        const k=spanKey(s),left=out[i+2],right=out[i+3];
        const flags=out[i+4]|(v!==q.raw?1:0);
        if(!found.has(k))found.set(k,{s,left,right,flags});
      }
      if(seen>500)break;
    }
    if(seen>500){limited=true;break}
  }
  const list=[...found.values()].sort((a,b)=>
    Math.min(b.left,b.right)-Math.min(a.left,a.right)||
    (b.left+b.right)-(a.left+a.right)||
    Math.abs(q.page-a.s.page)-Math.abs(q.page-b.s.page)||a.s.page-b.s.page||a.s.start-b.s.start);
  return {list:list.slice(0,40),limited:limited||list.length>40};
}
function bindPrintedSearch(row,book,busy,open,clear){
  const q=makeQuote(row);
  if(!q?.src)return;
  const bar=$("needle").closest(".findBar");
  const fragment='<div class="quoteTools"><button class="textLink" id="findSource">用旧版选区查找</button>'+
    '<bdi dir="auto">'+esc(short(q.src,100))+'</bdi></div>';
  bar.insertAdjacentHTML("afterend",fragment);
  const element=$("findSource");
  listen("findSource",()=>{
    if(!element.isConnected||row!==rowAt())return;
    if(busy()){
      setText("positionText","请先退出分段框选，或返回前段，再用旧版选区查找。");
      return;
    }
    clear();
    const {list,limited}=quotedSpans(book,row,q);
    const message=(list.length?"找到 "+list.length+" 处，请点一处预览。":"没有找到完整选区。试试上方的关键词查找，或点选起止位置。")+
      (limited?"仅检查或显示了部分结果。":"")+
      (q.damaged?"旧版有一个字无法读取（□），请对照原页。":"")+
      (list.some(v=>v.flags&1)?"拼合行末断词后，仍需核实连字符。":"");
    hide("hits",false);
    setText("positionText",message);
    put("hits",list.map(({s,flags},i)=>{
      const p=book.pages[s.page];
      const label=(flags&1?" · 断词":"")+(flags&2?" · 缺字":"");
      return '<button data-quote-hit="'+i+'"><b>第 '+(s.page+1)+' 页'+label+'</b><bdi dir="auto">'+
        esc(quoteClean(describe(p,s.start-32,s.start)))+' <mark>'+esc(quoteClean(clipText(book,s)))+'</mark> '+
        esc(quoteClean(describe(p,s.end,s.end+32)))+'</bdi></button>';
    }).join(""));
    const hits=$("hits");
    hits.scrollTop=0;
    if(!list.length)hide("hits");
    hits.onclick=e=>{
      const hit=e.target.closest("[data-quote-hit]");
      if(!hit||busy()||!element.isConnected||row!==rowAt())return;
      const item=list[+hit.dataset.quoteHit];
      if(!item||!validTarget(book,row,item.s))return;
      hide("hits");open(item.s,item.flags);
    };
  });
}
