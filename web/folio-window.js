// Explicit review of one small, aligned highlight. The target keeps
// text offsets. Never accept PDF coordinates from a progress file.
const paperWindows=new WeakMap();
function oldWindow(book,row,span){
  const v=paperWindows.get(span);
  return v&&v.row===row&&v.book===book&&!span.tail&&!span.parts&&
    spanKey(span)===v.id?v.rect:null;
}
function eligibleWindow(a,b,r){
  if(!a||!b||r.type!=="Highlight"||!r.anchored||r.strokes||r.patch||
    r.replyTo||r.components||r.brokenEdit||r.readerLocked||r.readerHold||
    r.transformedQuad||r.sameQuadKey||r.issue||!safeQuad(r.quad)||r.quad.length!==8)return false;
  const s=r.from,p=a.pages[r.page],q=b.pages[r.page];
  if(!s||s.page!==r.page||s.parts||s.tail||s.patch||s.pin||s.end-s.start<3||
    s.end-s.start>64||!p?.offsets||!q?.offsets||!p.raw||!q.raw||!equalView(p,q)||
    p.rotation||q.rotation||p.unit!==q.unit||!inBounds(q,r.quad))return false;
  const [x,y,right,top]=viewportBounds(r.quad);
  if(top-y<5||top-y>60||right-x<5||right-x>480)return false;
  // A copy already carrying the same note or an overlapping highlight
  // must go through normal duplicate review.
  return !b.existing.some(item=>item.page===r.page&&item.type===r.type&&
    (item.body&&item.body===r.body||item.quad?.some((_,i,t)=>i%8===0&&
      t[i]<right&&t[i+2]>x&&t[i+1]>y&&t[i+5]<top)));
}

function windowInk(data){
  const lum=new Int32Array(data.length/4);
  for(let i=0;i<lum.length;i++){
    const p=4*i;
    lum[i]=(data[p]+2*data[p+1]+data[p+2]+2)>>2;
  }
  return lum;
}
async function checkedWindow(origin,row,active){
  const {a,b}=origin;
  if(!active()||!eligibleWindow(a,b,row))return;
  const page=row.page,rect=new Float64Array(row.quad);
  const read=async book=>{
    const grid=await book.grid(page);
    if(!active())return;
    const hit=JSON.parse(book.core.selectGlyphs(grid,rect));
    const {start,end}=hit,p=book.pages[page],s={page,start,end};
    if(!hit.used||hit.holes||hit.missed||end-start!==hit.used||!checkSpan(book,s)||
      end-start<3||end-start>64||uncertainAt(p,s)||!quoteBoundary(p,start)||
      !quoteBoundary(p,end)||!quoteBoundary(p,end-1))return;
    let text="";
    for(let i=start;i<end;i++){
      const c=p.raw.slice(p.offsets[i],p.offsets[i+1]).trim();
      if(c.length!==1)return;
      text+=/[\u0000-\u001f\u007f]/u.test(c)?"\ufffd":c;
    }
    return {slice:grid.slice(start*8,end*8),text,s};
  };
  const old=await read(a);
  if(!old||spanKey(old.s)!==spanKey(row.from))return;
  const next=await read(b);
  if(!next||!validTarget(b,row,next.s)||!checkQuads(b,next.s,rect))return;
  // A nearby change to the neighbouring sentence is for the reader
  // to evaluate. Only compare the visible area around the old box.
  const left=await captureLine(a,page,rect);
  if(!left||!active())return;
  const right=await captureLine(b,page,rect);
  if(!right||!active()||right.w!==left.w||right.h!==left.h)return;
  if(!windowEngine(old.text,next.text,old.slice,next.slice,rect,left.w,left.h,
    windowInk(left.data),windowInk(right.data)))return;
  const {s}=next;
  paperWindows.set(s,{book:b,row,rect:Array.from(rect),id:spanKey(s)});
  return {s,left,right,missing:(old.text+next.text).includes("\ufffd")};
}

function windowPicture(canvas,raster){
  canvas.width=raster.w;
  const [x,top,r,bottom]=raster.frame;
  const pad=Math.max(18,(bottom-top)*0.8);
  const offset=Math.max(0,Math.floor(top-pad));
  const y=top-offset,t=bottom-offset;
  canvas.height=Math.min(raster.h,Math.ceil(bottom+pad))-offset;
  canvas.getContext("2d").putImageData(new ImageData(raster.data,raster.w,raster.h),0,-offset);
  const ctx=canvas.getContext("2d");
  ctx.strokeStyle="#00635c";ctx.lineWidth=2;
  ctx.strokeRect(x-2,y-2,r-x+4,t-y+4);
}

function bindWindowPreview(row,book,busy,draw,clear){
  const origin=project;
  if(origin.readOnly||row.action||!eligibleWindow(origin.a,book,row))return;
  const mark=clipText(origin.a,row.from);
  if(row.status==="same"&&!/[+×−÷=±√∑∫^⁰-⁹²³₀-₉⌈-⌋]/u.test(mark))return;
  $("needle").closest(".findBar").insertAdjacentHTML("afterend",
    '<div class="quoteTools"><button class="textLink" id="lookupWindow">对照旧框</button>'+
    '<bdi>同页核对短公式与符号</bdi></div>');
  const button=$("lookupWindow"),panel=button.closest(".findTools");
  const card=document.createElement("section");
  card.className="windowPair";card.id="windowPair";card.hidden=true;
  $("targetCanvas").before(card);
  let serial=0;
  const cancel=()=>{serial++;button.disabled=false;card.hidden=true;card.replaceChildren()};
  for(const event of ["input","click"])panel.addEventListener(event,cancel,{capture:true});
  panel.addEventListener("keydown",e=>{if(e.key==="Enter")cancel()},{capture:true});
  $("targetCanvas").addEventListener("pointerdown",cancel,{capture:true});
  listen("lookupWindow",async()=>{
    if(busy()){
      setText("positionText","请先退出分段框选，或返回前段，再对照旧框。");
      return;
    }
    const n=++serial;
    const current=()=>n===serial&&project===origin&&rowAt()===row&&button.isConnected;
    clear();
    hide("hits");button.disabled=true;
    setText("positionText","正在核对相邻笔画及原框内的字符…");
    let result;
    try{result=await checkedWindow(origin,row,current)}
    catch{if(current())setText("positionText","未能核对印刷画面。可以手动点选。");return}
    finally{if(current())button.disabled=false}
    if(!current())return;
    if(!result){
      setText("positionText","位置、文字或画面未能对齐。请搜词或在下方点选。");
      return;
    }
    const {left,right,s,missing}=result;
    setText("positionText","请比较第 "+(s.page+1)+" 页两处绿框内的符号。");
    card.innerHTML='<div><figure><figcaption>旧版 · 原批注</figcaption><canvas aria-label="旧版原框"></canvas></figure>'+
      '<figure><figcaption>新版 · 同一位置</figcaption><canvas aria-label="新版预览"></canvas></figure></div>'+
      '<p>'+(missing?"有一个符号无法读出。":"")+'请看原图，留意括号、上下标和相邻行。</p>'+
      '<button class="soft" id="tryWindow">在新版预览原框</button>';
    const note=quoteClean(row.body||"");
    if(note){
      const line=document.createElement("p");
      line.className="windowNote";
      line.textContent="原笔记　"+short(note,96);
      card.querySelector("div").after(line);
    }
    const pictures=card.querySelectorAll("canvas");
    windowPicture(pictures[0],left);
    windowPicture(pictures[1],right);
    card.classList.toggle("windowWide",left.w>left.h*1.8);
    card.hidden=false;$("modalContent").scrollTop=0;
    $("tryWindow").focus({preventScroll:true});
    listen("tryWindow",async()=>{
      if(!current()||busy())return;
      cancel();await draw(s.page,s);
      if(button.isConnected&&!$("usePick").disabled)$("usePick").focus({preventScroll:true});
    });
  });
}

// Bind a saved request to fresh evidence from the two original PDFs.
// A missing or unprintable match returns to the review queue.
async function restoreWindows(record,origin,changes){
  let count=0;
  for(const [i,data]of record.rows.entries()){
    if(!Object.hasOwn(data,"originalBox"))continue;
    const change=changes[i],r=origin.rows[i];
    if(record.format!=="pageferry/4"||data.originalBox!==true||data.manual!==true||
       data.byRule||!data.to||data.to.parts||data.to.tail||data.to.pin||data.to.patch){
      throw Error("旧框选择不完整，请重新核对。");
    }
    const fresh=await checkedWindow(origin,r,()=>project===origin).catch(()=>null);
    if(project!==origin)return 0;
    if(!fresh||spanKey(fresh.s)!==spanKey(data.to)){
      Object.assign(change,{choices:r.choices.filter(c=>c.evidence!=="manual"),
        chosen:-1,manual:false,byRule:false,secondPage:false,action:""});
      count++;
      continue;
    }
    change.choices=[{to:fresh.s,exact:false,evidence:"manual"},
      ...change.choices.filter(c=>c.evidence!=="manual"&&spanKey(c.to)!==spanKey(fresh.s))];
    change.chosen=0;
  }
  return count;
}
