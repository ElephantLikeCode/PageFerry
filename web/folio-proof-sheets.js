// A local comparison for ordinary documents. The words on each side must
// be taken straight from the page. The existing selection, status, chapter,
// risk policy and output are all independent of this optional view.
function pageMargin(r){
  if(!project||!r||!originalCandidate(r)||r.type!=="Highlight"||!r.from||r.strokes||
     !r.choices[0]?.exact||r.choices.length!==1||r.changedHeading||r.patch||
     r.folioWitness||plateFor(r)||marginNote(r)||r.status==="unsupported")return;
  const a=r.from,b=chosen(r);
  const sides=(book,x)=>{
    if(!x||x.parts||x.tail||x.patch||x.pin||!checkSpan(book,x)||
       x.end-x.start<10||x.end-x.start>260)return;
    const p=book.pages[x.page];
    if(!p?.offsets||p.uncertain?.length||p.rotation||p.dynamic||p.raw.length>80000)return;
    const start=p.offsets[x.start],end=p.offsets[x.end];
    if(!Number.isInteger(start)||!Number.isInteger(end)||end<=start||
      p.offsets[x.start-1]===start||p.offsets[x.end-1]===end)return;
    const mark=p.raw.slice(start,end).trim().replace(/\s+/gu," ");
    const prev=p.raw.slice(Math.max(0,start-320),start).trim();
    const next=p.raw.slice(end,end+320).trim();
    return {p,start,end,prev,mark,next};
  };
  const x=sides(project.a,a),y=sides(project.b,b);
  if(!x||!y||!x.mark||x.mark!==y.mark)return;
  function nearby(side){
    const prop=side<0?"prev":"next",u=x[prop],v=y[prop];
    if(u===v||u.length<12||v.length<12)return;
    const raw=pageVariant(u,v,side);
    if(!raw)return;
    const pair=JSON.parse(raw);
    const near=side<0?"tail":"lead",far=side<0?"lead":"tail";
    const proof=[pair.original,pair.revised];
    // A bounded middle and a shared, complete outer word sequence suppress
    // page-edge clipping and a different paragraph at the same position.
    const plain=t=>t.replace(/…/gu,"").trim();
    const outer=plain(proof[0][far]),other=plain(proof[1][far]);
    const agreed=side<0?outer.slice(-10)===other.slice(-10):outer.slice(0,10)===other.slice(0,10);
    if(!agreed||outer.length<10||other.length<10)return;
    const nonempty=proof.filter(w=>w.marked.trim());
    if(!nonempty.length)return;
    for(const [i,t]of proof.entries()){
      if(t[near].includes("…")||plain(t[near]).length>108||t.marked.length>86||t.marked.includes("…"))return;
      if(!t.marked.trim())continue;
      const s=i?y:x;
      if(paperEdit(s.p.raw,s.start,s.end,t.lead,t.marked,t.tail,side).length!==2)return;
    }
    return pair;
  }
  const earlier=nearby(-1),later=nearby(1);
  if(!earlier&&!later)return;
  return {earlier,later,quote:x.mark,local:true};
}
function paperLink(container,r,clue){
  // Only offer the link for a cue the desk already displays. A warning is
  // still useful even when a second location cannot be verified.
  if(!clue||!r||r.byRule||r.manual||!["number","cue"].includes(clue.kind))return;
  let facts;
  try{facts=pageMargin(r)}catch{return}
  if(!facts)return;
  // Do not attach a numeric change to an unrelated nearby edit.
  if(clue.kind==="number"){
    const payload=clue.text.split("　").at(-1);
    const [a,b]=payload.split(" → ");
    const pair=[facts.earlier,facts.later].find(e=>e&&a&&b&&
      e.original.marked.includes(a)&&e.revised.marked.includes(b));
    if(!pair)return;
    facts.preferred=pair===facts.earlier?-1:1;
  }
  const b=document.createElement("button");
  b.type="button";b.id="viewChange";b.textContent="在原页看改动";
  b.className="otherCitation";b.setAttribute("aria-haspopup","dialog");
  const from=project,y=chosen(r);
  b.addEventListener("click",()=>{
    if(!b.isConnected||project!==from||rowAt()!==r||chosen(r)!==y||!originalCandidate(r))return;
    showComparison(r,null,facts);
  });
  container.append(b);
}

// Optional reading view. The inputs are chosen by the normal review desk.
// No model state or pixels are used in deciding whether to transfer a mark.
function sheetComparison(r,plate,edit,nearby){
  const owner=project,hit=chosen(r),source=r.from;
  if(!owner||!hit||!source||rowAt()!==r||!$("modal")?.open)return;
  const root=$("modalContent"),desk=$("modal"),pairs=$("readingPairs");
  if(!pairs||!root.contains(pairs))return;
  const node=(tag,id,word,cls)=>{
    const n=document.createElement(tag);
    if(id)n.id=id;
    if(word!==undefined)n.textContent=word;
    if(cls)n.className=cls;
    return n;
  };
  function group(n,name){
    n.setAttribute("role","group");n.setAttribute("aria-label",name);return n;
  }
  function button(id,label,fn){
    const b=node("button",id,label);b.type="button";b.addEventListener("click",fn);return b;
  }
  function toggle(b,state){b.setAttribute("aria-pressed",String(state))}
  // Close callbacks from a preceding PDF may arrive after the next comparison
  // opened. Tie all async work to this DOM instance and both selections.
  const current=()=>desk.open&&pairs.isConnected&&owner===project&&r===rowAt()&&
    chosen(r)===hit&&r.from===source&&(plate?plateFor(r)?.note===plate:!!edit&&(edit.local?originalCandidate(r):marginNote(r)===edit));
  const nav=node("div","readingBar");
  const modes=group(node("div","spreadModes"),"选一种对读方式");
  const text=button("returnExcerpt","文字对照",()=>choose(false));
  const pages=button("compareSheets","对照原页",()=>choose(true));
  modes.append(text,pages);
  const mag=button("spreadZoom","放大到两倍",()=>{if(focused)useChange(null);else resize(!large)});
  mag.setAttribute("aria-controls","spreadPair");
  nav.append(modes,mag);
  const content=node("div","compareInk");
  content.append(pairs,$("readingLimit"));
  const panel=node("div","comparePaper");
  const papers=group(node("div","spreadPair"),"核对两版 PDF");
  const switches=group(node("div","paperSwitch"),"切换所看的版本");
  const note=node("div","editionNote");
  const muted=node("div","paperKey");
  const oldKey=node("span","","旧稿选区","old");
  const nextKey=node("span","","新稿位置","new");
  muted.append(oldKey,nextKey,node("span","","仅预览，未修改原件。"));
  panel.append(switches,papers,muted);
  const caption=r.body||"";
  if(caption||r.replies?.length){
    const addNote=(label,body)=>{
      const text=node("p","",body);text.dir="auto";
      const line=node("div");line.append(node("b","",label),text);note.append(line);
    };
    if(caption)addNote("原笔记",caption);
    for(const reply of r.replies||[])addNote("回复",reply.body||"");
  }else note.hidden=true;
  const message=node("div","readingStamp",r.byRule?"已自动迁移":r.action==="keep"?"已确认":r.action==="skip"?"已跳过":"");
  message.hidden=!message.textContent;
  nav.append(message);
  if(plate){
    const primary=[...pairs.children].filter(s=>s.querySelector("mark"));
    pairs.prepend(...primary);
  }
  root.replaceChildren(nav,note,content,panel);
  const back=$("editionBack");if(back)back.textContent="回到批注";
  // A deliberate one-item confirmation, delegated to the original control.
  // No multi-select here. Visiting an entry alone must leave it unchanged.
  const canKeep=()=>current()&&!exporting&&!owner.readOnly&&!owner.b.signed&&
    !owner.b.outputUnavailable&&!r.action&&!r.byRule&&!r.manual&&
    r.status!=="unsupported"&&r.reason!=="duplicate"&&r.type==="Highlight"&&
    r.choices.length===1&&originalCandidate(r)&&!!$("keep")&&!$("keep").disabled;
  if(canKeep()){
    const decision=node("div","reviewThis");
    const label=$("readingLimit");
    const confirm=button("reviewOne","确认这条",()=>{
      if(!canKeep())return;
      const control=$("keep");
      if(!control||!control.isConnected||!control.closest("#decision"))return;
      confirm.disabled=true;
      closeModal();
      control.click();
    });
    decision.append(label,confirm);content.append(decision);
  }
  let large=false,active=0,started=false,open=false;
  const narrow=window.matchMedia("(max-width:670px)");
  const drawn=[];
  const jobs=new Set();
  let disposed=false;
  function drop(){
    if(disposed)return;
    disposed=true;watch.disconnect();
    narrow.removeEventListener("change",layout);
    window.removeEventListener("resize",layout);
    for(const job of jobs){try{job.cancel()}catch{}}
    for(const v of drawn){v.paper.width=1;v.paper.height=1}
    jobs.clear();
  }
  const watch=new MutationObserver(()=>{if(!current())drop()});
  watch.observe(desk,{attributes:true,attributeFilter:["open"]});
  watch.observe(root,{childList:true});
  function select(i){
    if(!current())return;
    active=i;
    layout();
  }
  function centre(v){
    if(!v.target||!v.frame.clientWidth||!open)return;
    const point=focused?.map[v.i];
    const {x,y}=point||v.target;
    const frame=v.frame,c=v.paper;
    // Keep both occurrences legible on a narrow screen. Size the crop from
    // the marked run, with a little surrounding paper on either side.
    if(point){
      const lineH=Math.max(1,...point.boxes.map(b=>b[3]-b[1]));
      const spread=Math.max(...point.boxes.map(b=>b[2]))-Math.min(...point.boxes.map(b=>b[0]));
      const width=Math.max(frame.clientWidth,Math.min(
        frame.clientWidth*5,20*c.width/lineH,(frame.clientWidth-38)*c.width/Math.max(1,spread)));
      c.style.width=Math.round(width)+"px";
    }else c.style.removeProperty("width");
    frame.scrollLeft=Math.round(x*c.clientWidth-frame.clientWidth/2);
    // Leave more of the plate visible above a figure caption.
    frame.scrollTop=Math.round(y*c.clientHeight-frame.clientHeight*(point ? .48 : plate ? .72 : .42));
  }
  function layout(){
    if(!current())return;
    for(const v of drawn){
      v.block.hidden=narrow.matches&&v.i!==active;
      toggle(v.tab,active===v.i);
      if(!v.block.hidden)centre(v);
    }
    switches.hidden=!narrow.matches;
  }
  function resize(value){
    if(!current())return;
    large=value;papers.classList.toggle("closer",large);
    toggle(mag,large);mag.textContent=large?"适合页宽":"放大两倍";
    layout();
  }
  function newSide(i,book,at){
    const label=(i?"修订稿":"旧稿")+" · 第 "+(at.page+1)+" 页";
    const tab=button(i?"viewLater":"viewEarlier",label,()=>select(i));
    switches.append(tab);
    const block=node("figure","","","readingPage");
    block.append(node("figcaption","",label));
    const frame=node("div","","","sheetViewport");
    frame.setAttribute("role","region");
    frame.setAttribute("aria-label",label+"，可滚动");
    frame.tabIndex=0;
    const paper=node("canvas");
    paper.setAttribute("role","img");
    paper.setAttribute("aria-label",label+(i?"，蓝色显示候选位置":"，黄色显示原高亮"));
    paper.hidden=true;
    const info=node("p","","正在显示"+label+"…","sheetWait");
    info.setAttribute("role","status");
    block.append(frame);frame.append(info,paper);papers.append(block);
    const view={block,i,book,at,tab,frame,paper,info,label};
    drawn.push(view);
  }
  // Each trace starts at the two independently measured physical pages.
  // Never look for just "not" or "20" in a document and draw a guessed mark.
  function printedOffset(p,raw){
    let left=0,right=p.offsets.length;
    while(left<right){
      const mid=(left+right)>>>1;
      if(p.offsets[mid]<raw)left=mid+1;else right=mid;
    }
    return left;
  }
  async function pinpoint(view,piece,side){
    const {book,at}=view,p=book.pages[at.page];
    if(!p?.offsets||!view.view||p.rotation||p.uncertain?.length||!piece?.marked?.trim())return;
    const pos=paperEdit(p.raw,p.offsets[at.start],p.offsets[at.end],
      piece.lead,piece.marked,piece.tail,side);
    if(pos.length!==2)return;
    const [first,last]=pos;
    const start=printedOffset(p,first),end=printedOffset(p,last);
    if(start<0||end<=start||end>p.text.length||p.offsets[start]!==first||
       p.offsets[end]<last||side<0&&end>at.start||side>0&&start<at.end||
       p.text.slice(start,end)!==norm(piece.marked)||
       p.raw.slice(first,last).replace(/\s+/gu," ")!==piece.marked.trim().replace(/\s+/gu," "))return;
    const grid=await book.grid(at.page);
    if(!current()||!book.core.reversible(grid,start,end))return;
    const q=quadFrom(book,{page:at.page,start,end},grid);
    if(!validShape(q)||q.length>32)return;
    const geo=viewQuads(view.view,q);
    const [l,t,u,b]=viewportBounds(geo);
    const {width:w,height:h}=view.view;
    if(!(l>0&&u<=w&&t>0&&b<=h&&u>l&&b>t))return;
    const boxes=[];
    for(let i=0;i<geo.length;i+=8)boxes.push(viewportBounds(geo.slice(i,i+8)));
    return {boxes,x:(l+u)*.5/w,y:(t+b)*.5/h};
  }
  function drawTrace(v,trace){
    const ctx=v.paper.getContext("2d");
    ctx.save();
    ctx.strokeStyle="#ad3825";
    ctx.lineWidth=Math.max(3,Math.round(v.paper.width/390));
    ctx.lineJoin="round";
    for(const [l,t,u,b] of trace.boxes){
      ctx.beginPath();
      ctx.moveTo(l-3,b+3);ctx.lineTo(u+3,b+3);ctx.stroke();
    }
    ctx.restore();
  }
  const jumpBar=group(node("div","printedChanges"),"放大并定位到原页中的改动，仅供查看");
  const jumpTo=[];
  let focused=null;
  function useChange(where){
    if(!current())return;
    if(narrow.matches&&where&&!where.map[active]&&where.map[1-active])active=1-active;
    focused=where;
    for(const tab of jumpTo)toggle(tab.button,tab===where);
    resize(!!where);
  }
  function titlePiece(piece){
    const letters=Array.from(piece.marked.trim());
    return letters.length>25?letters.slice(0,25).join("")+"…":letters.join("");
  }
  async function changes(){
    if(!current()||disposed||!drawn.every(v=>v.view))return;
    for(const change of nearby){
      try{
        const parts=[change.left,change.right];
        const map=[];
        for(const v of drawn){
          if(!current()||disposed)return;
          map.push(await pinpoint(v,parts[v.i],change.side));
        }
        if(!current()||disposed)return;
        if(!map.some(Boolean)||map.some((a,i)=>!a&&parts[i].marked.trim()))continue;
        for(const v of drawn)if(map[v.i])drawTrace(v,map[v.i]);
        const [was,now]=parts.map(titlePiece);
        const label=was&&now?was+" → "+now:was?"删去 "+was:"加入 "+now;
        const entry={map,side:change.side};
        const jump=button("",label,()=>useChange(focused===entry?null:entry));
        jump.dir="auto";jump.setAttribute("aria-label","在原页上定位 "+label);
        jump.setAttribute("aria-controls","spreadPair");toggle(jump,false);
        entry.button=jump;jumpTo.push(entry);jumpBar.append(jump);
      }catch{
        if(!current()||disposed)return;
      }
    }
    if(jumpTo.length){
      jumpBar.prepend(node("span","","定位改动"));
      papers.before(jumpBar);
      layout();
    }
    panel.dataset.traced=String(jumpTo.length);
  }
  async function draw(v){
    const alive=()=>!disposed&&current()&&v.frame.isConnected;
    if(!alive())return;
    const q=v.i?await destination(v.book,v.at,r):r.quad;
    if(!alive())return;
    if(!validShape(q))throw Error("shape");
    const pg=await v.book.doc.getPage(v.at.page+1);
    if(!alive())return;
    const natural=pg.getViewport({scale:1});
    if(!(natural.width>0&&natural.height>0&&natural.width<50000&&natural.height<50000))throw Error("bounds");
    const scale=Math.min(2048/natural.width,3020/natural.height,4.5);
    const view=pg.getViewport({scale}),coords=viewQuads(view,q);
    const [l,t,u,b]=viewportBounds(coords);
    if(![l,t,u,b].every(Number.isFinite)||!(u>l&&b>t&&u>=0&&b>=0&&l<view.width&&t<view.height))throw Error("coordinates");
    const canvas=v.paper;
    canvas.width=Math.max(1,Math.ceil(view.width));
    canvas.height=Math.max(1,Math.ceil(view.height));
    const ctx=canvas.getContext("2d",{alpha:false});
    const {pdf}=await engine();
    if(!alive())return;
    const task=pg.render({canvasContext:ctx,canvas,viewport:view,
      annotationMode:pdf.AnnotationMode.DISABLE,background:"rgb(255,255,255)"});
    jobs.add(task);
    try{await task.promise}finally{jobs.delete(task)}
    if(!alive())return;
    paintQuads(ctx,coords,v.i?"rgba(91,165,241,.58)":"rgba(255,193,54,.73)");
    v.view=view;
    v.target={x:(l+u)*.5/view.width,y:(t+b)*.5/view.height};
    v.info.hidden=true;canvas.hidden=false;canvas.dataset.ready="yes";
    centre(v);
  }
  async function render(){
    // Limit concurrent page renders, including mobile devices.
    for(const v of drawn){
      if(!current()||disposed)return;
      try{await draw(v)}
      catch{
        if(!current()||disposed)return;
        v.info.textContent=v.label+"未能显示。可返回文字对照，或到原文件查看。";
        v.info.dataset.failed="yes";
      }
    }
    if(current()&&!disposed){
      await changes();
      if(current()&&!disposed&&edit?.local&&jumpTo.length&&open&&!large)useChange(jumpTo.find(t=>t.side===edit.preferred)||jumpTo[0]);
    }
  }
  function choose(sheets){
    if(!current())return;
    open=sheets;
    desk.classList.toggle("editionSheets",sheets);
    toggle(pages,sheets);toggle(text,!sheets);
    panel.hidden=!sheets;content.hidden=sheets;
    note.hidden=sheets||!note.childElementCount;
    message.hidden=sheets||!message.textContent;
    mag.hidden=!sheets;
    root.scrollTop=0;
    if(!sheets)return;
    if(!started){
      started=true;
      newSide(0,owner.a,source);newSide(1,owner.b,hit);
      resize(false);
      void render();
    }else layout();
  }
  narrow.addEventListener("change",layout);
  window.addEventListener("resize",layout);
  choose(!!edit?.local);
  $("modalHeading").tabIndex=-1;
  $("modalHeading").focus({preventScroll:true});
  root.scrollTop=0;
}
