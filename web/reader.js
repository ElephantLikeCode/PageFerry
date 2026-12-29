// PDF adapter. The alignment engine receives only normalized pages and offsets,
// never a source path, comment, page label, answer key or a filename.
const SUPPORTED=["Highlight","Underline","StrikeOut","Squiggly"];
const localizedKind={Highlight:"高亮",Underline:"下划线",StrikeOut:"删除线",Squiggly:"波浪线",
  Text:"便签",Ink:"手写",Drawing:"图形",Stamp:"图章",FreeText:"文本框",Circle:"椭圆",Square:"矩形",Line:"直线",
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
  const lines=[],offsets=[],grid=[],uncertain=[],opening=[0,0,0];
  let marginX=null;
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
      if(lines.length<=3){
        const i=lines.length-1;
        opening[i]|=has&&Math.abs(ey-y)>5*Math.abs(ex-x)?2:
          has&&Math.abs(ex-x)>5*Math.abs(ey-y)?1:4;
        if(i===0){
          if(marginX===null)marginX=x;
          else if(Math.abs(marginX-x)>.5)opening[i]|=4;
        }
      }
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
  return {text,lines,raw,opening,marginX,offsets:new Uint32Array(offsets),uncertain,grid:keep?new Float64Array(grid):null};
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
// Non-contiguous manual selections are indices in a single PDF glyph map.
// A saved decision cannot inject coordinates or turn such a pick into a
// batch-approved one. A single contiguous selection uses the normal span.
function validParts(book,s){
  if(!checkSpan(book,s)||!Array.isArray(s.parts)||s.parts.length<2||s.parts.length>128||
     Object.keys(s).some(k=>!["page","start","end","parts","tail"].includes(k)))return false;
  const m=book.pages[s.page].offsets;
  let prior=-1;
  for(const part of s.parts){
    if(!Array.isArray(part)||part.length!==2)return false;
    const [start,end]=part;
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<=prior||start>=end||end>s.end||
       start<s.start||m[start]===m[start-1]||m[end]===m[end-1])return false;
    prior=end;
  }
  return s.parts[0][0]===s.start&&prior===s.end;
}
function coveredSpan(book,page,grid,boxes){
  if(!safeQuad(boxes)||boxes.length>8*256)return null;
  const runs=JSON.parse(book.core.coveredRuns(grid,new Float64Array(boxes)));
  if(!runs.length)return null;
  const span={page,start:runs[0].start,end:runs.at(-1).end};
  if(runs.length>1){
    span.parts=runs.map(t=>[t.start,t.end]);
    if(!validParts(book,span))return null;
  }
  return span;
}
const onePageText=(book,s)=>s?.parts&&validParts(book,s)?
  s.parts.map(([l,r])=>describe(book.pages[s.page],l,r)).join(" … "):s?.patch?
    (book.patches?.get(s.patch)?.label||""):checkSpan(book,s)?describe(book.pages[s.page],s.start,s.end):"";
const clipText=(book,s)=>onePageText(book,s)+(s?.tail?"\n"+onePageText(book,s.tail):"");
const rangePages=s=>(s.page+1)+(s.tail?"–"+(s.tail.page+1):"");
const halfKey=s=>s?.parts?"parts/"+s.page+"/"+JSON.stringify(s.parts):
  s?.patch?["fixed",s.page,s.patch].join("/"):s?.pin?[s.page,"note",s.x,s.y].join("/"):s?[s.page,s.start,s.end].join("/"):"";
const spanKey=s=>halfKey(s)+(s?.tail?"/"+halfKey(s.tail):"");
const safeQuad=q=>validShape(q)&&q.length<=8*2000;
function quadFrom(book,s,grid){
  if(!checkSpan(book,s))return [];
  if(s.parts&&!validParts(book,s))return [];
  const q=(s.parts||[[s.start,s.end]]).flatMap(([l,r])=>{
    const points=JSON.parse(book.core.quadPoints(grid,l,r));
    return points.length?points:[NaN];
  });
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
  const paper=item.pfPaper||null;
  const exact=Array.from(item.pfQuad||item.quadPoints||[]);
  const anchored=safeQuad(exact);
  const icon=type==="Text"||type==="Caret";
  const quad=anchored?exact:icon&&paper?.rect?.length===4?rectQuad(paper.rect):item.rect?rectQuad(item.rect):[];
  return {id:item.id,page,type,anchored,quad,color:colors,paper,persistentName:item.pfName,
    author:readText(item.titleObj)||tidy(paper?.author||""),body:readText(item.contentsObj)||tidy(paper?.body||""),subject:tidy(item.pfSubject||readText(item.subjectObj)),
    modified:item.modificationDate||"",created:item.creationDate||"",replyTo:paper?.parent||item.inReplyTo||null,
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
async function createBook(file,role,progress,signal,paths=false) {
  const {core,load}=await engine();
  if(!file||file.size===0)throw Error("请选择完整的 PDF 文件。");
  if(file.size>250*1024*1024)throw Error("单份 PDF 请控制在 250 MB 以内，较大的文件可以先分章处理。");
  const bytes=new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  if(!new TextDecoder("latin1").decode(bytes.subarray(0,1024)).includes("%PDF-"))throw Error("文件不是可识别的 PDF，请检查后重选。");
  const task=load(bytes,paths);
  const book={core,task,bytes,file,role,pages:[],rows:[],names:new Map(),existing:[],empty:[],failed:[],cache:new Map(),memory:0};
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
      const allMarks=await page.getAnnotations({intent:"any"});
      for(const item of allMarks)if(item.pfName){
        const key=item.pfName;
        book.names.set(key,(book.names.get(key)||0)+1);
      }
      const annots=allMarks.filter(a=>!skipTypes.has(a.subtype));
      let data;
      try { data=await page.getTextContent({disableNormalization:true}); }
      catch { data={items:[],styles:{}};book.failed.push(index) }
      const keep=role==="old"?annots.length>0:index<50;
      const map=mapText(data,keep);
      const {grid,...light}=map;
      light.dynamic=allMarks.some(x=>skipTypes.has(x.subtype)&&x.subtype!=="Link"&&x.subtype!=="Popup");
      light.view=page.view.slice();light.rotation=page.rotate;light.unit=page.userUnit;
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
      if(row.replyTo&&all.has(row.replyTo)&&row.type==="Text"&&row.paper?.role!=="Group") {
        let root=all.get(row.replyTo);
        const seen=new Set([row.id]);
        while(root&&root.replyTo&&!seen.has(root.id)){
          seen.add(root.id);
          root=all.get(root.replyTo);
        }
        if(root&&!seen.has(root.id)&&(writableType(root.type)||root.type==="Caret"||sheetKind(root.type))){root.replies.push(row);continue}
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
const validHalf=(book,s,first)=>checkSpan(book,s)&&
  Object.keys(s).every(k=>k==="page"||k==="start"||k==="end"||k==="parts"||first&&k==="tail")&&
  (!Object.hasOwn(s,"parts")||validParts(book,s));
function validTarget(book,r,s){
  if(!s)return false;
  if(r.brokenEdit)return false;
  if(s.patch)return validPatch(book,r,s);
  if(r.type==="Caret")return false;
  if(r.strokes)return false;
  if(r.type==="Text")return pinBounds(book,s).length===4&&!s.tail&&!s.parts;
  if(!validHalf(book,s,true))return false;
  if(s.parts&&!SUPPORTED.includes(r.type))return false;
  if(!Object.hasOwn(s,"tail"))return true;
  return !!s.tail&&s.tail.page===s.page+1&&SUPPORTED.includes(r.type)&&validHalf(book,s.tail,false);
}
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
// Both documents must have a recurring publisher title with the same
// wording. It can remove a title veto, never qualify a match by itself.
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
// PDF extraction order can place a vertical marginal version stamp before
// the actual title. A vertical heading on its own is no exemption. Require
// matching document identifiers, an explicit version and an unchanged
// suffix apart from a formatted date. This never promotes an uncertain hit.
function marginEdition(page,title){
  const axis=page.opening;
  if(!axis||axis[0]!==2||axis[1]!==1||axis[2]!==1||
     page.marginX==null||!page.view)return "";
  const [l,,r]=page.view;
  if(r<=l||page.marginX<l||page.marginX>r||Math.min(page.marginX-l,r-page.marginX)>.09*(r-l))return "";
  const cleaned=title.replace(/\s+(?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}|\d{4}[-.]\d{1,2}[-.]\d{1,2})$/iu,"");
  const m=cleaned.match(/^(.{8,}?\d(?:\s*[-,]?\s*(?:v|rev\.?|version|版本)\s*))\d+(?:\.\d+){0,3}(\s*\[[^\[\]]{2,48}\])?$/iu);
  if(!m||(m[1].match(/\d/g)||[]).length<4)return "";
  return m[1]+(m[2]||"");
}
const pageLabel=(pg,i)=>normalizeSpaces(describe(pg,pg.lines[i],pg.lines[i+1]));
// A revision label can occupy a line of its own. Keep title, language,
// following heading and repetition as independent checks. A bare "edition"
// suffix is insufficient (e.g. a school or regional edition).
const versionLabels=new WeakMap();
function versionLine(book,pg,label){
  if(!pg.lines[3]||book.pages.length<6)return "";
  const kind=/^(?:(?:first|second|third|fourth|revised|updated|\d+(?:st|nd|rd|th)) edition|(?:final |first |second |revised )?draft)$/iu.test(label)?"en":
    /^(?:内部|试行|正式|公开)?(?:初稿|新稿|修订稿|终稿|草稿|定稿|修订版|第[零一二三四五六七八九十0-9]+版)$/u.test(label)?"zh":"";
  if(!kind)return "";
  // Bilingual editions often print a different label for each script.
  // Count against all headings in that script, including unrecognised
  // lines, and still require at least four examples of the exact label.
  let counts=versionLabels.get(book);
  if(!counts){
    counts={labels:new Map(),en:0,zh:0};
    for(const p of book.pages){
      if(!p.lines[2])continue;
      const t=pageLabel(p,1);
      if(/\p{Script=Han}/u.test(t))counts.zh++;
      if(/\p{Script=Latin}/u.test(t))counts.en++;
      counts.labels.set(t,(counts.labels.get(t)||0)+1);
    }
    versionLabels.set(book,counts);
  }
  const n=counts.labels.get(label)||0;
  return n>=4&&n*3>=counts[kind]*2?kind:"";
}
// An opening section may now be the second on the page. Require a
// reciprocal swap of two *unique* section labels, an unchanged selected
// owner, and the same raw span from that owner through the quote.
function retainedSection(p,x,q,y,i,l,r){
  if(!i||Math.min(l.length,r.length)<4)return false;
  const locate=pg=>{
    const hits=[];
    for(let k=i;k+1<pg.lines.length;k++){
      const t=pageLabel(pg,k);
      if(t===l||t===r)hits.push([t,k]);
      if(hits.length>2)return null;
    }
    return hits.length===2&&hits[0][0]!==hits[1][0]?hits:null;
  };
  const witness=(pg,s)=>{
    const labels=locate(pg);
    if(!labels)return null;
    const last=labels.findLast(([,k])=>pg.lines[k+1]<=s.start);
    if(!last)return null;
    const [name,k]=last;
    if(s.start-pg.lines[k+1]<22||s.start-pg.lines[k]>600)return null;
    return {name,span:normalizeSpaces(describe(pg,pg.lines[k],s.end))};
  };
  const a=witness(p,x),b=witness(q,y);
  return a&&b&&a.name===b.name&&a.span===b.span;
}
// Two templates can retain every word below a changed department, role
// or time period. Test the shared beginning of the body independently
// of the length or the uniqueness of either local context window.
function headingConflict(a,x,b,y){
  if(!x||!y||x.pin||y.pin||x.parts||y.parts||y.tail||x.tail)return null;
  const p=a.pages[x.page],q=b.pages[y.page];
  // Only compare aligned, complete heading lines followed by the same
  // opening passage. Don't infer heading text from arbitrary page breaks.
  const line=pageLabel;
  for(let i=0;i<3;i++){
    const u=p.lines[i+1],v=q.lines[i+1];
    if(!u||!v||u>x.start||v>y.start)return null;
    const l=line(p,i),r=line(q,i);
    if(!l||!r||l.length>160||r.length>160)return null;
    if(l===r)continue;
    if(!/\p{Letter}/u.test(l+r))return null;
    const n=Math.min(52,p.text.length-u,q.text.length-v);
    if(n<22||p.text.slice(u,u+n)!==q.text.slice(v,v+n)){
      // Another label may have changed directly below the numbered
      // heading. Never let the second change conceal the first one.
      if(renumberCandidate(l,r))return [l,r];
      return null;
    }
    if(!i){
      const old=editionHeader(a,p,l);
      if(old&&old===editionHeader(b,q,r))continue;
      const stamp=marginEdition(p,l);
      if(stamp&&stamp===marginEdition(q,r))continue;
    }
    if(i===1&&p.lines[3]<=x.start&&q.lines[3]<=y.start&&line(p,0).length>=6&&
       line(p,2).length>=4&&line(p,2)===line(q,2)){
      const kind=versionLine(a,p,l);
      if(kind&&kind===versionLine(b,q,r))continue;
    }
    if(retainedSection(p,x,q,y,i,l,r))return null;
    return [l,r];
  }
  return null;
}
// Normalization is used for search only. Stronger positional evidence is
// checked against the actual selected PDF characters and their surroundings
// before it can make a decision. A single missing page invalidates uniqueness.
function verifyWitness(a,src,b,dst,reason){
  const p=a.pages[src.page],q=b.pages[dst.page];
  if(a.failed.length||b.failed.length||p.uncertain.length||q.uncertain.length||dst.tail)return false;
  const raw=(pg,i,j)=>normalizeSpaces(describe(pg,i,j));
  if(reason==="sheet")return p.raw===q.raw;
  if(reason==="bracket"||reason==="run"||reason==="intact_block"){
    let l=44,r=44;
    if(reason==="run"||reason==="intact_block"){
      const limit=reason==="run"?96:256;
      l=0;r=0;
      while(l<limit&&l<src.start&&l<dst.start&&p.text[src.start-1-l]===q.text[dst.start-1-l])l++;
      while(r<limit&&src.end+r<p.text.length&&dst.end+r<q.text.length&&p.text[src.end+r]===q.text[dst.end+r])r++;
      if(reason==="intact_block"&&(l<56||r<56||l+r<160))return false;
      if(l<18||r<18||l+r<64||uncertainAt(p,{start:src.start-l,end:src.end+r})||
         uncertainAt(q,{start:dst.start-l,end:dst.end+r}))return false;
    }
    const window=(pg,s)=>raw(pg,s.start-l,s.end+r);
    const mark=describe(p,src.start,src.end);
    // The center itself must be a complete glyph run, with raw case,
    // punctuation and internal spacing intact in the full witness.
    const one=(pg,s)=>(s.start===0||pg.offsets[s.start]!==pg.offsets[s.start-1])&&
      (s.end===pg.text.length||pg.offsets[s.end]!==pg.offsets[s.end-1]);
    return !!mark&&one(p,src)&&one(q,dst)&&
      mark===describe(q,dst.start,dst.end)&&window(p,src)===window(q,dst);
  }
  if(reason==="wrap_context")return raw(p,src.start-36,src.end+36)===raw(q,dst.start-36,dst.end+36);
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
  const rows=editorialRows(a,stackPens(a,b));
  const results=await dispatchCore(a,b,rows.map(r=>r.from),progress,signal);
  const plans=await surfacePlans(a,b,rows,progress,signal);
  const marked=await checkLineNumbers(a,b,rows,results,signal);
  const physical=physicalWitness(a,b,signal);
  const inserted=insertedFolio(a,b,signal);
  const claims=[];
  const existing=new Map();
  for(const item of b.existing) {
    if(!existing.has(item.page))existing.set(item.page,[]);
    existing.get(item.page).push(item);
  }
  for(const [i,row] of rows.entries()) {
    signal?.throwIfAborted();
    Object.assign(row,plans.get(row)||results[i]||verdict(row.issue==="shape"?"unsupported":"missing",row.issue||"unmapped"));
    // The core returns review until the raw PDF has independently
    // confirmed the provisional witness. Keep every later veto.
    if(row.status==="review"&&(row.reason==="contents_pair"||row.reason==="context_pair"||row.reason==="reading_pair")){
      const y=row.choices[0]?.to;
      if(row.from&&y&&row.choices[0].exact&&row.risks.length&&
         row.risks.every(k=>["short","scope","many","weak"].includes(k))&&
         verifyNeighborhood(a,row.from,b,y,row.reason)){
        row.status="same";row.risks=[];
      }else row.reason=row.risks[0]||"unverified";
    }
    if(marked.has(i)&&!row.patch){
      const to=marked.get(i);
      const lead={to,exact:true,evidence:"line_number"};
      row.choices=[lead,...row.choices.filter(c=>spanKey(c.to)!==spanKey(to))];
      row.status="same";row.reason="line_number";row.risks=[];
    }else if(row.status==="review"&&row.choices[0]?.exact&&row.risks.length&&row.from&&
       !row.issue&&row.anchored&&SUPPORTED.includes(row.type)&&
       validTarget(b,row,row.choices[0].to)){
      if(row.risks.every(k=>["scope","weak","short","many"].includes(k))&&
         interline(a,row.from,b,row.choices[0].to)){
        row.status="same";row.reason="interline";row.risks=[];
      }else if(!row.patch&&!row.brokenEdit&&!row.replyTo&&!row.strokes&&
         row.risks.every(k=>["scope","weak","short","many"].includes(k))&&
         await printedHeading(a,row.from,b,row.choices[0].to)){
        row.status="same";row.reason="printed_title";row.risks=[];
      }
    }
    verifyEdge(row,b);
    if(lineJoin(a,row,b)){
      row.reason="soft_break";row.status="same";row.risks=[];
      row.choices[0].exact=true;row.choices[0].evidence="soft_break";
    }else if(await wordBreakProof(a,row,b)){
      row.reason="printed_break";row.status="same";row.risks=[];
      row.choices[0].exact=true;row.choices[0].evidence="printed_break";
    }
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
      source:row.patch?"page/"+row.id:spanKey(row.from),dest:spanKey(target),status:row.status,reason:row.reason,exact:!!top?.exact,
      incomplete:!!b.failed.length,uncertain:row.issue==="geometry",duplicate:false,
      equivalent:true,risks:row.risks
    };
    claims.push(fact);
    if(!target)continue;
    if(!validTarget(b,row,target))throw Error("发现越界的候选位置，已停止处理。");
    if(row.patch){if(row.strokes&&row.reason==="ink_choose")fact.exact=false;continue;}
    fact.uncertain||=uncertainAt(b.pages[target.page],target)||(!!target.tail&&uncertainAt(b.pages[target.tail.page],target.tail));
    if(["sheet","bracket","run","intact_block","reflow","folio","passage","window","heading","index_entry","wrap_context"].includes(row.reason)&&
       !verifyWitness(a,row.from,b,target,row.reason)){
      if(!fact.uncertain&&await physical(row,top)){
        row.reason=fact.reason="printed_sheet";
      }else{
        row.reason=fact.reason=row.reason==="sheet"?"short":"unverified";
        row.status=fact.status="review";row.risks=fact.risks=[row.reason];
      }
    }
    if(row.status==="review"&&row.anchored&&!row.issue&&fact.exact&&!fact.uncertain&&
       row.risks.length&&row.risks.every(k=>["scope","short","weak","many"].includes(k))&&
       await inserted(row,target)){
      row.reason=fact.reason="numbered_insert";
      row.status=fact.status="same";row.risks=fact.risks=[];
      row.sameQuadKey=spanKey(target);
    }
    if(row.status==="same"&&fact.exact&&!fact.uncertain){
      row.changedHeading=row.reason==="numbered_insert"?null:headingConflict(a,row.from,b,target);
      if(row.changedHeading&&row.from&&target&&["aligned","context_pair","contents_pair","bracket","intact_block","run"].includes(row.reason)){
        const p=a.pages[row.from.page],q=b.pages[target.page];
        for(let i=0;i<3;i++){
          if(p.lines[i+1]==null||q.lines[i+1]==null||
             pageLabel(p,i)!==row.changedHeading[0]||pageLabel(q,i)!==row.changedHeading[1])continue;
          if(printedRenumber(a,row.from,b,target,i)){
            row.changedHeading=null;
            row.reason=fact.reason="contents_pair";
          }
          break;
        }
      }
      if(row.changedHeading&&row.from&&target&&numberedBookPart(a,row.from,b,target)){
        row.changedHeading=null;
        row.reason=fact.reason="chapter_case";
      }
      if(row.changedHeading&&row.anchored&&!row.issue&&SUPPORTED.includes(row.type)){
        const proof=await publicationHeading(a,row.from,b,target,row.changedHeading)||
          (!row.patch&&!row.brokenEdit&&!row.strokes&&!row.replyTo&&row.choices.length===1&&
           (await datedPaper(a,row.from,b,target,row.changedHeading)?"preprint_date":
            await runningDate(a,row.from,b,target,row.changedHeading)?"running_date":"")||"");
        if(proof){
          row.changedHeading=null;
          row.reason=fact.reason=proof;
        }
      }
      if(row.changedHeading&&await inserted(row,target)){
        row.changedHeading=null;
        row.reason=fact.reason="numbered_insert";
        row.sameQuadKey=spanKey(target);
      }
      if(row.changedHeading){
        row.reason=fact.reason="heading_change";
        row.status=fact.status="review";
        row.risks=fact.risks=["heading_change"];
      }
    }
    if(row.status==="same"&&!fact.uncertain){
      const g=await b.grid(target.page);
      fact.uncertain=!b.core.reversible(g,target.start,target.end);
    }
    fact.equivalent=row.reason==="soft_break"||row.reason==="printed_break"||normalizeSpaces(clipText(a,row.from))===normalizeSpaces(clipText(b,target));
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
  const reviews=await wholePageOwners(a,b,rows,claims,signal);
  if(reviews?.length!==rows.length)throw Error("核对条数不一致。请重新打开文件。");
  for(const [i,row] of rows.entries()){
    Object.assign(row,reviews[i]);
    if(!row.preselect)row.chosen=-1;
  }
  await keepMatchedQuads(a,b,rows,signal);
  await findEditedFields(a,b,rows,signal);
  a.programSource=b.programSource=null;
  a.programChecks?.clear();
  progress?.(rows.length,rows.length,"geometry");
  let names=[];
  try{names=await nameProposals(a,b,rows,signal)}
  catch{signal?.throwIfAborted()}
  return {a,b,rows,names};
}
async function compareFiles(before,after,progress,signal){
  let a,b;
  try{
    a=await createBook(before,"old",(i,n)=>progress?.("old",i,n),signal);
    if(!a.rows.length)throw Object.assign(Error("旧版里没有找到独立批注。请检查新旧顺序，或导出一份保留批注的 PDF。"),{tryLayer:true});
    b=await createBook(after,"new",(i,n)=>progress?.("new",i,n),signal);
    await checkOutputMode(b);
    signal?.throwIfAborted();
    progress?.("match",0,a.rows.length);
    return await matchBooks(a,b,(i,n,stage)=>progress?.(stage||"match",i,n),signal);
  } catch (err){await a?.destroy();await b?.destroy();throw err}
}
const chosen=r=>r.choices[r.chosen]?.to;
async function destination(b,s,r){
  if(r?.sameQuadKey&&r.sameQuadKey===spanKey(s)&&!s.tail)return r.quad;
  if(s?.patch){
    const item=b.patches?.get(s.patch);
    if(!item||s.page!==item.to.page)throw Error("页内标记与原件不一致。");
    return item.quad;
  }
  if(s?.pin===true){const box=pinBounds(b,s);if(box.length!==4)throw Error("便签位置超出页面。");return rectQuad(box)}
  if(!checkSpan(b,s))throw Error("目标文字范围无效。");
  const grid=await b.grid(s.page);
  const q=quadFrom(b,s,grid);
  if(!q.length)throw Error("这段文字的坐标无效，请改选清楚的文字。");
  return q;
}
