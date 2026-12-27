// PDF adapter. The alignment engine receives only normalized pages and offsets,
// never a source path, comment, page label, answer key or a filename.
const SUPPORTED=["Highlight","Underline","StrikeOut","Squiggly"];
const localizedKind={Highlight:"高亮",Underline:"下划线",StrikeOut:"删除线",Squiggly:"波浪线",
  Text:"便签",Ink:"手写",Stamp:"图章",FreeText:"文本框",Circle:"椭圆",Square:"矩形",Line:"直线",
  Caret:"插字符",Polygon:"多边形",PolyLine:"折线",FileAttachment:"附件",Redact:"密文标记"};
const norm=t=>t.normalize("NFKC").toLowerCase().replace(/[\s\u00ad\u200b\u2060\ufeff]+/gu,"");
function viewportBounds(quad){
  let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
  for(let i=0;i<quad.length;i+=2){
    l=Math.min(l,quad[i]);r=Math.max(r,quad[i]);b=Math.min(b,quad[i+1]);t=Math.max(t,quad[i+1]);
  }
  return [l,b,r,t];
}
const rectQuad=([l,b,r,t])=>[l,t,r,t,l,b,r,b];
const validShape=arr=>arr?.length>0&&arr.length%8===0&&arr.every(Number.isFinite);
const readText=obj=>tidy(obj?.str||"");
const describe=({text,raw,offsets},a,b)=>{
  if(!offsets||!raw)return text.slice(a,b);
  const lo=Math.max(0,a), hi=Math.min(text.length,b);
  if(hi<=lo)return "";
  let end=hi;
  while(end<text.length&&offsets[end]===offsets[hi-1])end++;
  return raw.slice(offsets[lo],offsets[end]).trim();
};

// Rebuild a reverse map using the glyph transform (not the average word
// width). Temporary item positions never leave this process.
function mapText(content,keep=true) {
  let text="",raw="",prev=null,breakLine=true,space=false;
  const lines=[],offsets=[],grid=[],uncertain=[];
  for(const it of content.items) {
    if(!it.str?.trim()){
      space = space||!!it.str;
      if(it.hasEOL)breakLine=true;
      continue;
    }
    const style=content.styles[it.fontName]||{};
    const rtl=it.dir==="rtl"||it.dir==="ttb"||style.vertical;
    const has=it.pf?.length;
    let source=has?it.pf:[];
    if(!has) {
      const [, ,vx,vy,x,y]=it.transform;
      const dx=it.width/Math.max(1,[...it.str].length);
      let sx=x;
      for(const c of it.str){source.push([c,sx,y,sx+dx,y,vx,vy]);sx+=dx}
    }
    let pos=0;
    for(const [ch,x,y,ex,ey,vx,vy] of source){
      const t=norm(ch);
      if(!t){space=true;continue}
      const found=it.str.indexOf(ch,pos);
      if(found>=pos) {
        if(/\s/u.test(it.str.slice(pos,found)))space=true;
        pos=found+ch.length;
      }
      let em=Math.hypot(vx,vy);
      if(prev) {
        const [rx,ry,ux,uy]=prev;
        const h=Math.hypot(ux,uy)||em||1;
        const up=((x-rx)*ux+(y-ry)*uy)/h;
        const along=((x-rx)*uy-(y-ry)*ux)/h;
        if(Math.abs(up)>.53*Math.max(h,em)||along< -Math.max(h,em)*1.3||along>4.3*h)breakLine=true;
        else if(along>h*.16)space=true;
      }
      if(breakLine){
        if(lines.at(-1)!==text.length)lines.push(text.length);
        if(text.length)raw+="\n";
      }else if(space)raw+=" ";
      breakLine=false;space=false;
      // Many fonts expose the bounding box of all diacritics. Limit the ink
      // height so adjacent tightly set lines remain distinct.
      const asc=Math.min(.985,Math.max(.70,style.ascent||.82));
      const desc=Math.min(-.12,Math.max(-.27,style.descent||-.18));
      if(rtl||!has||em<.05||!Number.isFinite(x+y+ex+ey+vx+vy)||t.includes("\ufffd")||/[\uE000-\uF8FF]/u.test(t)){
        uncertain.push(text.length);
      }
      for(let k=0;k<t.length;k++){
        offsets.push(raw.length);
        if(keep)grid.push(x,y,ex,ey,vx,vy,asc,desc);
      }
      text+=t;
      raw+=ch;
      prev=[ex,ey,vx,vy];
    }
    if(it.hasEOL)breakLine=true;
    else if(/\s$/u.test(it.str))space=true;
  }
  offsets.push(raw.length);
  return {text,lines,raw,offsets:new Uint32Array(offsets),uncertain,grid:keep?new Float64Array(grid):null};
}
function uncertainAt(map,span) {
  return map.uncertain.some(k=>k>=span.start&&k<span.end)||
    (span.start>0&&map.offsets[span.start]===map.offsets[span.start-1])||
    (span.end<map.text.length&&map.offsets[span.end]===map.offsets[span.end-1]);
}
const plainPages=book=>({pages:book.pages.map(({text,lines})=>({text,lines}))});
function checkSpan(book,s){
  return !!s&&Number.isInteger(s.page)&&Number.isInteger(s.start)&&Number.isInteger(s.end)
    &&s.start>=0&&s.end>s.start&&s.end<=book.pages[s.page]?.text.length;
}
const clipText=(book,s)=>checkSpan(book,s)?describe(book.pages[s.page],s.start,s.end)+(s.tail?"\n"+clipText(book,s.tail):""):"";
const rangePages=s=>(s.page+1)+(s.tail?"–"+(s.tail.page+1):"");
const spanKey=s=>s?.pin?[s.page,"note",s.x,s.y].join("/"):s?[s.page,s.start,s.end].join("/")+(s.tail?"/"+spanKey(s.tail):""):"";
const safeQuad=q=>validShape(q)&&q.length<=8*2000;
function quadFrom(book,s,grid){
  if(!checkSpan(book,s))return [];
  const q=JSON.parse(book.core.quadPoints(grid,s.start,s.end));
  if(!safeQuad(q))return [];
  for(let i=0;i<q.length;i+=8){
    const area=Math.abs((q[i+2]-q[i])*(q[i+5]-q[i+1])-(q[i+3]-q[i+1])*(q[i+4]-q[i]));
    if(!(area>.0001))return [];
  }
  return q;
}
function noteFrom(item,page) {
  const type=item.subtype;
  const colors=item.color?.length===3?Array.from(item.color,x=>x/255):[1,.79,.12];
  const exact=Array.from(item.pfQuad||item.quadPoints||[]);
  const anchored=safeQuad(exact);
  const quad=anchored?exact:item.rect?rectQuad(item.rect):[];
  return {id:item.id,page,type,anchored,quad,color:colors,
    author:readText(item.titleObj),body:readText(item.contentsObj),subject:tidy(item.pfSubject||readText(item.subjectObj)),
    modified:item.modificationDate||"",created:item.creationDate||"",replyTo:item.inReplyTo||null,
    opacity:item.pfOpacity??(typeof item.opacity==="number"?item.opacity:1),replies:[]};
}
function traceMark(book,row,map) {
  if(row.type==="Text")return "standalone";
  if(!SUPPORTED.includes(row.type))return "shape";
  if(!safeQuad(row.quad)||!map.text)return "no_text";
  const trace=JSON.parse(book.core.selectGlyphs(map.grid,new Float64Array(row.quad)));
  if(!trace.used)return "unmapped";
  if(trace.holes||trace.missed)return "fragment";
  const span={page:row.page,start:trace.start,end:trace.end};
  row.from=span;
  if(!row.anchored||uncertainAt(map,span))return "geometry";
  return "";
}
const skipTypes=new Set(["Link","Popup","Widget","Screen","RichMedia","Sound","Movie","3D"]);
async function createBook(file,role,progress,signal) {
  const {core,load}=await engine();
  if(!file||file.size===0)throw Error("请选择完整的 PDF 文件。");
  if(file.size>250*1024*1024)throw Error("单份 PDF 请控制在 250 MB 以内，较大的文件可以先分章处理。");
  const bytes=new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  if(!new TextDecoder("latin1").decode(bytes.subarray(0,1024)).includes("%PDF-"))throw Error("文件不是可识别的 PDF，请检查后重选。");
  const task=load(bytes);
  const book={core,task,bytes,file,role,pages:[],rows:[],existing:[],empty:[],failed:[],cache:new Map(),memory:0};
  book.destroy=async()=>{book.cache.clear();await task.destroy().catch(()=>{})};
  book.store=(index,grid)=>{
    if(!grid||book.cache.has(index))return;
    while(book.cache.size>0&&book.memory+grid.byteLength>28*1024*1024){
      const k=book.cache.keys().next().value;
      book.memory-=book.cache.get(k).byteLength;
      book.cache.delete(k);
    }
    book.cache.set(index,grid);
    book.memory+=grid.byteLength;
  };
  book.grid=async index=>{
    if(book.cache.has(index))return book.cache.get(index);
    const page=await book.doc.getPage(index+1);
    const map=mapText(await page.getTextContent({disableNormalization:true}));
    if(map.text!==book.pages[index].text) throw Error("页面文本前后不一致，请先在阅读器里检查这个文件。");
    book.store(index,map.grid);
    return map.grid;
  };
  const abort=()=>{void book.destroy()};
  signal?.addEventListener("abort",abort,{once:true});
  try{
    const doc=book.doc=await task.promise;
    const records=[];
    book.count=doc.numPages;
    if(doc.numPages>3500)throw Error("这本文件超过 3500 页。请按章节拆分后再核对。");
    let units=0;
    for(let index=0;index<doc.numPages;index++){
      signal?.throwIfAborted();
      progress?.(index+1,doc.numPages);
      const page=await doc.getPage(index+1);
      const annots=(await page.getAnnotations({intent:"any"})).filter(a=>!skipTypes.has(a.subtype));
      let data;
      try { data=await page.getTextContent({disableNormalization:true}); }
      catch { data={items:[],styles:{}};book.failed.push(index) }
      const keep=role==="old"?annots.length>0:index<50;
      const map=mapText(data,keep);
      const {grid,...light}=map;
      light.view=page.view.slice();
      units+=light.text.length;
      if(units>14000000)throw Error("这两版的文字量较大，请按章节拆分后再试。");
      book.pages.push(light);
      if(!light.text)book.empty.push(index);
      if(role==="new"&&grid)book.store(index,grid);
      for(const item of annots){
        const row=noteFrom(item,index);
        if(role==="old"){
          row.issue=traceMark(book,row,map);
          records.push(row);
        }else book.existing.push(row);
      }
      page.cleanup();
      if(index%6===5)await nextPaint();
    }
    const all=new Map(records.map(r=>[r.id,r]));
    for(const row of records) {
      if(row.replyTo&&all.has(row.replyTo)&&row.type==="Text") {
        let root=all.get(row.replyTo);
        const seen=new Set([row.id]);
        while(root&&root.replyTo&&!seen.has(root.id)){
          seen.add(root.id);
          root=all.get(root.replyTo);
        }
        if(root&&!seen.has(root.id)&&writableType(root.type)){root.replies.push(row);continue}
      }
      book.rows.push(row);
    }
    book.rows.sort((a,b)=>a.page-b.page||((a.from?.start??1e10)-(b.from?.start??1e10)));
    return book;
  }catch(e){
    await book.destroy();
    if(signal?.aborted)signal.throwIfAborted();
    if(e.name==="PasswordException")throw Error("这份 PDF 需要密码。请先自行打开并另存一份可编辑的副本。");
    if(e.name==="InvalidPDFException")throw Error("PDF 结构不完整，无法读取。请重新导出为保留批注的 PDF。");
    throw e;
  }finally{signal?.removeEventListener("abort",abort)}
}

// Use a separate worker for CPU-bound matching so the reader can always cancel.
async function dispatchCore(src,dst,spans,progress,signal){
  if(!spans.length)return [];
  const coreSource=await resource("module");
  const handler=async function(event){
    try{
      const {source,a,b,inputs}=event.data;
      const url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
      const core=await import(url);
      const old=core.prepare(JSON.stringify(a)), next=core.prepare(JSON.stringify(b));
      if(!core.valid(old)||!core.valid(next))throw Error("文字索引无效，请重新读取文档。");
      const results=[];
      for(const span of inputs){
        const result=span?JSON.parse(core.resolve(old,next,span.page,span.start,span.end)):null;
        if(result){
          if(result.reason==="interval"||result.reason==="outside"){
            result.boundaries=JSON.parse(core.boundaries(old,next,span.page,span.start,span.end));
          }
          if(result.reason==="surrounding"||result.reason==="addition"){
            const point=result.choices[0].to;
            result.frame=JSON.parse(core.frame(old,span.page,span.start,span.end));
            result.choices[0].frame=JSON.parse(core.frame(next,point.page,point.start,point.end));
          }
          result.label=core.section(old,span.page,span.start,span.end);
          for(const item of result.choices){
            const z=item.to;if(item.continuation)z.tail=item.continuation;item.label=core.section(next,z.page,z.start,z.end);
          }
        }
        results.push(result);
        if(results.length%8===0)postMessage({done:results.length});
      }
      postMessage({results});
    }catch(error){ postMessage({error:error.message}) }
  };
  const srcURL=jsURL("onmessage=("+handler.toString()+");");
  let w;
  try {
    w=new Worker(srcURL);
    return await new Promise((resolve,reject)=>{
      signal?.throwIfAborted();
      const cancel=()=>reject(signal.reason);
      signal?.addEventListener("abort",cancel,{once:true});
      w.onerror=()=>reject(Error("离线计算模块未启动，请用新版 Chrome 或 Edge 重新打开。"));
      w.onmessage=({data})=>{
        if(data.done){progress?.(data.done,spans.length);return}
        signal?.removeEventListener("abort",cancel);
        if(data.error)reject(Error(data.error));else resolve(data.results);
      };
      w.postMessage({source:coreSource,a:plainPages(src),b:plainPages(dst),inputs:spans},[coreSource.buffer]);
    });
  } finally {w?.terminate();URL.revokeObjectURL(srcURL)}
}
const verdict=(status,reason)=>({status,reason,risks:[],choices:[]});
const writableType=kind=>SUPPORTED.includes(kind)||kind==="Text";
function pinBounds(book,s) {
  if(!(s?.pin===true&&Number.isInteger(s.page)&&book.pages[s.page]&&Number.isFinite(s.x)&&Number.isFinite(s.y)))return [];
  return JSON.parse(book.core.noteBounds(new Float64Array(book.pages[s.page].view),s.x,s.y));
}
const validTarget=(book,r,s)=>r.type==="Text"?pinBounds(book,s).length===4&&!s.tail:
  checkSpan(book,s)&&s.pin!==true&&(!s.tail||(s.tail.page===s.page+1&&checkSpan(book,s.tail)&&!s.tail.tail&&!s.tail.pin));
// Soft wraps between Han characters have no word-spacing semantics. Keep
// explicit spaces, case changes and joins inside Latin identifiers visible.
const normalizeSpaces=t=>t.replace(/(?<=\p{Script=Han})\n(?=\p{Script=Han})/gu,"").replace(/[\n\t ]+/g," ").trim();
// The compact search index elides spaces. Reject a projected edge in
// the middle of a changed word, code or number using the original glyphs.
function verifyEdge(row,b){
  if(row.reason!=="addition")return;
  const [narrow,wide]=row.choices;
  const s=narrow.to,p=b.pages[s.page];
  const split=i=>{const off=p.offsets[i];
    return /[\p{Script=Latin}\p{Number}_]$/u.test(p.raw.slice(Math.max(0,off-2),off))&&
      /^[\p{Script=Latin}\p{Number}_]/u.test(p.raw.slice(off,off+2));
  };
  if((s.start!==wide.to.start&&split(s.start))||(s.end!==wide.to.end&&split(s.end))){
    row.choices[0]=wide;row.choices[1]=narrow;
    row.status="changed";row.reason="slot";row.risks=row.risks.filter(k=>k!=="addition");
    delete row.frame;delete narrow.frame;
  }
}
// Only the running book title may differ by an explicit release number.
// This exception is restricted to a passage with independently unique
// left AND right anchors. A one-off chapter, account or date is not a title.
const runningEditions=new WeakMap();
function editionHeader(book,page,title){
  if(book.pages.length<6||title.length>180||!page.lines[1])return "";
  const name=title.match(/^(.{12,}?(?:\bRelease|\bVersion|版本)\s*)[0-9]+(?:\.[0-9]+){1,3}$/iu)?.[1];
  if(!name)return "";
  let counts=runningEditions.get(book);
  if(!counts){
    counts=new Map();
    for(const p of book.pages){
      if(!p.lines[1])continue;
      const t=normalizeSpaces(describe(p,0,p.lines[1]));
      counts.set(t,(counts.get(t)||0)+1);
    }
    runningEditions.set(book,counts);
  }
  return (counts.get(title)||0)*3>=book.pages.length*2?name:"";
}
// Normalization is used for search only. Stronger positional evidence is
// checked against the actual selected PDF characters and their surroundings
// before it can make a decision. A single missing page invalidates uniqueness.
function verifyWitness(a,src,b,dst,reason){
  const p=a.pages[src.page],q=b.pages[dst.page];
  if(a.failed.length||b.failed.length||p.uncertain.length||q.uncertain.length||dst.tail)return false;
  const raw=(pg,i,j)=>normalizeSpaces(describe(pg,i,j));
  if(reason==="sheet")return p.raw===q.raw;
  if(reason==="reflow")return normalizeSpaces(p.raw)===normalizeSpaces(q.raw);
  if(reason==="folio"){
    const x=p.lines.at(-1),y=q.lines.at(-1);
    return /^[0-9]{1,5}$/.test(describe(p,x,p.text.length))&&
      /^[0-9]{1,5}$/.test(describe(q,y,q.text.length))&&raw(p,0,x)===raw(q,0,y);
  }
  if(reason==="passage"||reason==="window"){
    const n=reason==="window"?64:88;
    if(raw(p,src.start-n,src.end+n)!==raw(q,dst.start-n,dst.end+n))return false;
    const oldHead=raw(p,0,p.lines[1]),newHead=raw(q,0,q.lines[1]);
    if(oldHead===newHead)return true;
    if(reason!=="passage"||src.start-n<=p.lines[1]||dst.start-n<=q.lines[1])return false;
    const title=editionHeader(a,p,oldHead);
    return !!title&&title===editionHeader(b,q,newHead);
  }
  if(reason==="heading"){
    const title=(pg,s)=>describe(pg,pg.lines.findLast(k=>k<=s.start),s.start);
    const prefix=/^[0-9]{1,3}(?:\.[0-9]{1,3})+$/u;
    return prefix.test(title(p,src))&&prefix.test(title(q,dst))&&
      raw(p,src.end,src.end+72)===raw(q,dst.end,dst.end+72);
  }
  if(reason==="index_entry"){
    const entry=(pg,s)=>{
      const i=pg.lines.findLastIndex(v=>v<=s.start);
      return [i-1,i,i+1].map(k=>raw(pg,pg.lines[k],pg.lines[k+1]??pg.text.length)
        .replace(/(?:\. *){5,}[0-9]{1,5}$/u,"").trim());
    };
    return JSON.stringify(entry(p,src))===JSON.stringify(entry(q,dst));
  }
  return false;
}
async function matchBooks(a,b,progress,signal) {
  const rows=a.rows;
  const results=await dispatchCore(a,b,rows.map(r=>r.from),progress,signal);
  const claims=[];
  const existing=new Map();
  for(const item of b.existing) {
    if(!existing.has(item.page))existing.set(item.page,[]);
    existing.get(item.page).push(item);
  }
  for(const [i,row] of rows.entries()) {
    signal?.throwIfAborted();
    Object.assign(row,results[i]||verdict(row.issue==="shape"?"unsupported":"missing",row.issue||"unmapped"));
    verifyEdge(row,b);
    row.index=i;
    row.chosen=0;
    row.action="";
    row.originalBody=row.body;
    const top=row.choices[0],target=top?.to;
    if(i%12===0) {
      progress?.(i,rows.length,"geometry");
      await nextPaint();
    }
    const fact={
      source:spanKey(row.from),dest:spanKey(target),status:row.status,reason:row.reason,exact:!!top?.exact,
      incomplete:!!b.failed.length,uncertain:row.issue==="geometry",duplicate:false,
      equivalent:true,risks:row.risks
    };
    claims.push(fact);
    if(!target)continue;
    if(!validTarget(b,row,target))throw Error("发现越界的候选位置，已停止处理。");
    fact.uncertain||=uncertainAt(b.pages[target.page],target)||(!!target.tail&&uncertainAt(b.pages[target.tail.page],target.tail));
    if(["sheet","reflow","folio","passage","window","heading","index_entry"].includes(row.reason)&&
       !verifyWitness(a,row.from,b,target,row.reason)){
      row.reason=fact.reason=row.reason==="sheet"?"short":"unverified";
      row.status=fact.status="review";row.risks=fact.risks=[row.reason];
    }
    if(row.status==="same"&&!fact.uncertain){
      const g=await b.grid(target.page);
      fact.uncertain=!b.core.reversible(g,target.start,target.end);
    }
    fact.equivalent=normalizeSpaces(clipText(a,row.from))===normalizeSpaces(clipText(b,target));
    for(const twin of existing.get(target.page)||[]){
      if(twin.type!==row.type||twin.body!==row.body||!safeQuad(twin.quad))continue;
      if(!twin.range){
        const grid=await b.grid(target.page);
        twin.range=JSON.parse(b.core.selectGlyphs(grid,new Float64Array(twin.quad)));
      }
      if(twin.range.start===target.start&&twin.range.end===target.end){
        fact.duplicate=true;
        break
      }
    }
  }
  const reviews=JSON.parse(a.core.reconcile(JSON.stringify(claims)));
  if(reviews?.length!==rows.length)throw Error("核对条数不一致。请重新打开文件。");
  for(const [i,row] of rows.entries()){
    Object.assign(row,reviews[i]);
    if(!row.preselect)row.chosen=-1;
  }
  progress?.(rows.length,rows.length,"geometry");
  return {a,b,rows};
}
async function compareFiles(before,after,progress,signal){
  let a,b;
  try{
    a=await createBook(before,"old",(i,n)=>progress?.("old",i,n),signal);
    if(!a.rows.length)throw Error("旧版里没有找到独立批注。请确认两个文件顺序正确，并从阅读器导出保留批注的版本。已经印在页面上的颜色无法直接读取。");
    b=await createBook(after,"new",(i,n)=>progress?.("new",i,n),signal);
    progress?.("match",0,a.rows.length);
    return await matchBooks(a,b,(i,n,stage)=>progress?.(stage||"match",i,n),signal);
  } catch (err){await a?.destroy();await b?.destroy();throw err}
}
const chosen=r=>r.choices[r.chosen]?.to;
async function destination(b,s){
  if(s?.pin===true){const box=pinBounds(b,s);if(box.length!==4)throw Error("便签位置超出页面。");return rectQuad(box)}
  if(!checkSpan(b,s))throw Error("目标文字范围无效。");
  const grid=await b.grid(s.page);
  const q=quadFrom(b,s,grid);
  if(!q.length)throw Error("这段文字的坐标无效，请改选清楚的文字。");
  return q;
}
