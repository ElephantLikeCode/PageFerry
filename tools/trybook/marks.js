
// This is a separate offline exercise. The answer table is never passed to
// compareFiles or writeCopy. All generated annotations are synthetic records.
;(()=>{
"use strict";
const $=id=>document.getElementById(id);
const cases=[
 ["same","原页","页序和内容都不变","专门检查提取和写回。同页复制在这里应当表现最好。"],
 ["insert","插页","在开头插入一页","原页整体后移一页。检查有批注的页能否自动跟上。"],
 ["order","换序","把章节调个顺序","先排偶数页，再排奇数页。只有一页时改为在末尾添一页。"],
 ["mixed","删重页","删页与复制页放在一起","按标记页轮流抽掉一页、留两份、保留原页。只有一张标记页时复制它。"],
 ["raster","转图片","把每一页重新印成图片","正文看得见，文字层会消失。页码和纸张大小不变。按坐标搬的工具可能更占优势。"]
];
const nameOf=t=>({Highlight:"高亮",Underline:"下划线",StrikeOut:"删除线",Squiggly:"波浪线",Ink:"手写",
  Line:"线段",Polygon:"多边形",PolyLine:"折线",Square:"矩形",Circle:"圆形",Text:"便签",FreeText:"文本框"})[t]||"其他";
const markup=new Set(["Highlight","Underline","Squiggly","StrikeOut"]);
const kinds=new Set([...markup,"Ink","Line","Polygon","PolyLine","Square","Circle","Text","FreeText"]);
const idOf=i=>"PF-Q-"+String(i+1).padStart(6,"0");
const update=(id,t)=>{$(id).textContent=t};
const display=(id,on)=>{$(id).hidden=!on};
const el=(name,cls,t)=>{
  const x=document.createElement(name);if(cls)x.className=cls;if(t!=null)x.textContent=t;return x;
};
const fail=t=>{throw new Error(t)};
const isArray=(v,n=2)=>Array.isArray(v)&&v.length>=n&&v.length%2===0&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7);
const boxOf=pts=>{
 const area=[Infinity,Infinity,-Infinity,-Infinity];
 for(let i=0;i<pts.length;i+=2){
   area[0]=Math.min(area[0],pts[i]);area[1]=Math.min(area[1],pts[i+1]);
   area[2]=Math.max(area[2],pts[i]);area[3]=Math.max(area[3],pts[i+1]);
 }
 return area;
};
const squared=(s,j)=>s.map(x=>Math.round(x*j)/j);
const pdfFile=(u,n)=>new File([u],n+".pdf",{type:"application/pdf"});
let runtimeLib;
function key(k){return runtimeLib.PDFName.of(k)}
function readObj(d,k){return d?.lookup?.(key(k))}
function readName(n){try{return n?.decodeText?.()||""}catch{return ""}}
function arrayVal(o,limit=1000000){
 if(!(o instanceof runtimeLib.PDFArray)||o.size()>limit)return null;
 return o.asArray().map((_,j)=>o.lookup(j)?.asNumber?.());
}
function marksAt(page,p,source=false){
 const src=readObj(page.node,"Annots");
 if(!src)return {rows:[],excluded:0};
 if(!(src instanceof runtimeLib.PDFArray))fail("有一页的批注列表无法读取。请先用阅读器另存一份副本。");
 const rows=[];
 let excluded=0;
 for(let i=0;i<src.size();i++){
   try{
     const d=src.lookup(i);
     if(!(d instanceof runtimeLib.PDFDict)){excluded++;continue}
     const type=readName(readObj(d,"Subtype"));
     if(["Link","Widget","Popup"].includes(type))continue;
     const flags=readObj(d,"F")?.asNumber?.()||0;
     if(!kinds.has(type)||readObj(d,"IRT")||(flags&35)||readObj(d,"OC")){excluded++;continue}
     const box=arrayVal(readObj(d,"Rect"),4);
     if(!isArray(box,4)||box[0]===box[2]||box[1]===box[3]){excluded++;continue}
     const button=readName(readObj(d,"Contents")).trim(),ident=readName(readObj(d,"NM")).trim();
     // The practice copy has its own font and synthetic ID, never an
     // extracted name, appearance stream or rich-text fragment. Flag
     // unsupported source boxes before assigning the test IDs. When
     // scoring other tools, judge their actual placements independently.
     if(source&&type==="FreeText"){
       const intent=readName(readObj(d,"IT"));
       const normal=readObj(readObj(d,"AP"),"N");
       if(![0,4].includes(flags)||!button||!["","FreeText","FreeTextTypeWriter"].includes(intent)||
          !(normal instanceof runtimeLib.PDFRawStream)||!readObj(d,"DA")||
          (readObj(d,"Rotate")?.asNumber?.()??0)!==0||
          ["A","AA","LE","ExData","FS","RT","State","StateModel"].some(k=>readObj(d,k))){
         excluded++;continue;
       }
     }
     const identifiers=[button,ident].filter(x=>/^PF-Q-\d{6}$/.test(x));
     if(identifiers.length===2&&button!==ident){excluded++;continue}
     const id=identifiers[0]||"";
     let data=[],valid=true;
     if(type==="Ink"){
       const list=readObj(d,"InkList");
       if(!(list instanceof runtimeLib.PDFArray)||!list.size()||list.size()>50000)valid=false;
       else for(let j=0;j<list.size();j++){
         const line=arrayVal(list.lookup(j));
         if(!isArray(line)){valid=false;break}
         data.push(line);
       }
     }else{
       const quad=markup.has(type),line=type==="Line",shape=type==="Polygon"||type==="PolyLine";
       const pts=quad||line||shape?arrayVal(readObj(d,quad?"QuadPoints":line?"L":"Vertices")):box;
       if(!isArray(pts,4)||quad&&pts.length%8!==0||line&&pts.length!==4)valid=false;
       else data=[pts];
     }
     if(!valid){excluded++;continue}
     const c=arrayVal(readObj(d,"C"),4);
     const color=c?.length===3&&c.every(x=>Number.isFinite(x)&&x>=0&&x<=1)?c:
        (type==="Highlight"||type==="Text"?[1,.87,.24]:[.88,.16,.15]);
     let w=readObj(readObj(d,"BS"),"W")?.asNumber?.();
     w=Number.isFinite(w)&&w>0&&w<=32?w:1.5;
     rows.push({page:p,id,type,box:boxOf(box),data,color,w});
   }catch{excluded++}
 }
 return {rows,excluded};
}
function drawMark(book,page,m){
 const {PDFHexString:Hex}=runtimeLib;
 const kids=book.context,kind=m.type;
 const text=Hex.fromText(m.id);
 const t={Type:"Annot",Subtype:kind,F:4,P:page.ref,T:Hex.fromText("Reader"),NM:text,Contents:text,Rect:m.box,C:m.color};
 if(markup.has(kind))t.QuadPoints=m.data[0];
 else if(kind==="Text")t.Name="Note";
 else if(kind==="FreeText"){
   // Use only controlled ASCII tokens and this exercise's sequential ID.
   // No string, resource or stream from the user's annotation goes here.
   const [l,b,r,y]=m.box,width=r-l,height=y-b;
   const size=Math.max(.1,Math.min(11,width/7.7,height*.7));
   const n=size.toFixed(3);
   const font=kids.register(kids.obj({Type:"Font",Subtype:"Type1",BaseFont:"Helvetica",Encoding:"WinAnsiEncoding"}));
   const style="/QF "+n+" Tf 0.05 0.28 0.54 rg";
   const paint="q BT "+style+" 1 0 0 1 0 "+(height-size).toFixed(3)+" Tm ("+m.id+") Tj ET Q";
   const form=kids.flateStream(paint,{Type:"XObject",Subtype:"Form",BBox:[0,0,width,height],Resources:{Font:{QF:font}}});
   delete t.C;
   t.BS={W:0,S:"S"};t.Border=[0,0,0];t.DA=runtimeLib.PDFString.of(style);
   t.AP={N:kids.register(form)};
 }
 else{
   if(kind==="Ink")t.InkList=m.data;
   if(kind==="Line")t.L=m.data[0];
   if(kind==="Polygon"||kind==="PolyLine")t.Vertices=m.data[0];
   t.BS={W:m.w,S:"S"};t.Border=[0,0,m.w];
 }
 page.node.addAnnot(kids.register(kids.obj(t)));
}
function orderFor(n,active,mode){
 const raw=Array.from({length:n},(_,i)=>i);
 if(mode==="insert")return [-1,...raw];
 if(mode==="order")return n===1?[0,-1]:[...raw.filter(k=>k%2===1),...raw.filter(k=>k%2===0)];
 if(mode==="mixed"){
    const selected=[...active];
    const copies=new Map(selected.map((p,i)=>[p,selected.length===1?2:[0,2,1][i%3]]));
    const once=raw.filter(i=>copies.get(i)!==0);
    return [...once,...once.filter(i=>copies.get(i)===2)];
 }
 return raw;
}
function paper(p){
 for(const k of ["Annots","AA","PresSteps","B","Thumb","Trans","Dur","PieceInfo","Metadata","StructParents"])p.node.delete(key(k));
}
async function duplicate(src,order,signal){
 const out=await runtimeLib.PDFDocument.create({updateMetadata:false});
 // Use one copy per page. The writer must not alias the annotation arrays
 // on the intentionally repeated leaves.
 const pages=await out.copyPages(src,order.filter(i=>i>=0));
 let j=0;
 for(const k of order){
   signal.throwIfAborted();
   if(k<0){
     const pg=out.addPage([560,745]);
     pg.drawText("FIELD NOTES",{x:48,y:550,size:34});
     pg.drawText("New edition   /   Page order exercise",{x:50,y:477,size:14});
   }else{
     const pg=pages[j++];
     if(pg.ref===undefined)fail("页面复制没有完整结束。");
     paper(pg);out.addPage(pg);
   }
 }
 return out;
}
function rulesFor(m){
 if(!m.length)fail("没有读到可单独移动的批注。请用阅读器导出带批注的 PDF，或者先试页面上的样本。");
 if(m.length>999999)fail("这份文件的标记超出练习编号范围，请按章试用。");
}
async function openStudy(source,note,signal){
 if(!source.size||source.size>250*1024*1024)fail("请选一份不超过 250 MB 的 PDF。");
 const bytes=new Uint8Array(await source.arrayBuffer());
 if(!new TextDecoder("latin1").decode(bytes.subarray(0,1024)).includes("%PDF-"))fail("文件头无法识别，请换一份 PDF。");
 runtimeLib=(await engine()).lib;
 let doc;
 try{doc=await pdfForWriting(bytes)}
 catch(err){fail(err.message.replace(/^新版/,"这份文件").replace("请改用单独批注文件或未签名的工作副本","请选择未签名的工作副本"))}
 const n=doc.getPageCount();
 if(!n||n>3500)fail("请用 1 至 3500 页的文档，较大的文件可按章试。");
 if(doc.catalog.has(key("OCProperties")))fail("文件含有可切换图层，制成练习稿可能改变底图。请先导出固定图层的副本。");
 const rows=[],active=new Set();
 let skipped=0;
 for(let p=0;p<n;p++){
   signal.throwIfAborted();
   const page=doc.getPage(p);
   const ann=readObj(page.node,"Annots");
   if(ann instanceof runtimeLib.PDFArray){
     for(let j=0;j<ann.size();j++)if(readName(readObj(ann.lookup(j),"Subtype"))==="Redact")
       fail("发现尚未应用的遮盖标记。请先在原阅读器完成脱敏，练习功能不会去掉这些遮盖。");
   }
   const list=marksAt(page,p,true);
   if(list.rows.length)active.add(p);
   for(const m of list.rows){m.id=idOf(rows.length);m.index=rows.length;rows.push(m)}
   skipped+=list.excluded;paper(page);
   if(p%22===0){note("读取独立批注",p,n);await nextPaint()}
 }
 rulesFor(rows);
 note("生成带编号的练习稿",0,1);
 const raw=await duplicate(doc,orderFor(n,active,"same"),signal);
 const all=raw.getPages();
 for(const m of rows)drawMark(raw,all[m.page],m);
 const old=await raw.save({useObjectStreams:false,addDefaultPage:false});
 const ready=await rawCheck(old,signal);
 if(ready.excluded||ready.rows.length!==rows.length||ready.n!==n||
    ready.rows.some((m,j)=>m.id!==rows[j].id||m.type!==rows[j].type||m.page!==rows[j].page||!nearPath(m.data,rows[j].data,.0005)))
    fail("练习稿未能原样保存所有测试位置，已停止。");
 return {raw:doc,old,n,active,rows,skipped,name:source.name,remember:[],recent:new Map(),issues:new Map()};
}
async function rawCheck(bytes,signal){
 const doc=await runtimeLib.PDFDocument.load(bytes.slice(),{updateMetadata:false});
 let excluded=0;const rows=[];
 for(const [k,p]of doc.getPages().entries()){
   signal.throwIfAborted();
   const t=marksAt(p,k);
   for(const q of t.rows)rows.push(q);
   excluded+=t.excluded;
 }
 return {n:doc.getPageCount(),rows,excluded};
}
function canvasFor(w,h){
 const c=document.createElement("canvas");
 c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c;
}
async function documentJob(bytes,fn){
 const {load}=await engine();
 const task=load(bytes);
 task.onPassword=()=>{task.destroy().catch(()=>{})};
 try{return await fn(await task.promise)}
 finally{await task.destroy().catch(()=>{})}
}
async function printSheets(study,note,signal){
 const {pdf}=await engine();
 const copy=await runtimeLib.PDFDocument.create({updateMetadata:false});
 await documentJob(study.old,async doc=>{
   for(let i=0;i<doc.numPages;i++){
     signal.throwIfAborted();
     note("把页面印成图片",i,doc.numPages);
     const p=await doc.getPage(i+1),v=p.view;
     const view=p.getViewport({scale:1,rotation:0});
     if(p.userUnit!==1||Math.abs(v[0])>.001||Math.abs(v[1])>.001||p.rotate!==0)
       fail("转图片暂只测无旋转、原点在左下角的普通页面，其他四组仍可使用。");
     const scale=Math.min(120/72,1800/Math.max(view.width,view.height));
     const port=p.getViewport({scale,rotation:0}),c=canvasFor(port.width,port.height);
     try{
       const ctx=c.getContext("2d",{alpha:false});
       await p.render({canvasContext:ctx,viewport:port,annotationMode:pdf.AnnotationMode.DISABLE}).promise;
       const jpeg=await new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.83));
       if(!jpeg)fail("图片生成未完成，请换一份较小的文档。");
       const im=await copy.embedJpg(await jpeg.arrayBuffer());
       copy.addPage([view.width,view.height]).drawImage(im,{x:0,y:0,width:view.width,height:view.height});
     }finally{c.width=1;c.height=1;p.cleanup()}
   }
 });
 return copy;
}
async function exercise(study,mode,note,signal){
 const layout=orderFor(study.n,study.active,mode);
 if(layout.length>3500)fail("换页后超过 3500 页。请选其他情况或用较短的文件。");
 const n=layout.length;
 note("制作一份没有批注的新版",0,1);
 const book=mode==="raster"?await printSheets(study,note,signal):await duplicate(study.raw,layout,signal);
 const bytes=await book.save({useObjectStreams:false,addDefaultPage:false});
 if(bytes.length>250*1024*1024)fail("这版文件超过 250 MB，请换短一点的文件。");
 const plain=await rawCheck(bytes,signal);
 if(plain.n!==n||plain.rows.length||plain.excluded)fail("生成的练习页数或批注数不符，已停止。");
 const indices=new Map();
 layout.forEach((p,i)=>{if(p>=0){if(!indices.has(p))indices.set(p,[]);indices.get(p).push(i)}});
 return {mode,layout,bytes,indices,scores:[],exported:null,control:null};
}
async function runNative(study,work,note,signal){
 // Same opt-in policy as the application. Only the two PDFs enter it.
 const s=await compareFiles(pdfFile(study.old,"reader"),pdfFile(work.bytes,"new"),
   (t,k,n)=>note(({match:"查找对应位置",geometry:"核实标记坐标",old:"读取练习旧版",new:"读取练习新版"})[t]||"页渡正在核对",k,n),signal);
 try{
   signal.throwIfAborted();
   let kept=0;
   for(const r of s.rows){
     if(r.batch&&!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact){
       r.action="keep";r.byRule=true;kept++;
     }
   }
   if(!kept)return {rows:[],excluded:0};
   const out=await writeCopy(s,(k,n)=>note("写回练习副本",k,n));
   signal.throwIfAborted();
   const subset=await rawCheck(out,signal);
   if(subset.n!==work.layout.length)fail("试迁副本页数有变化，已停止。");
   work.exported=out;
   return subset;
 }finally{await s.a.destroy();await s.b.destroy()}
}

// Actually write and reopen the coordinate-only control. Page-number
// offsets, gestures and bodies are not supplied by the ground-truth map.
async function runControl(study,work,note,signal){
 note("按相同页码制作对照副本",0,1);
 signal.throwIfAborted();
 const book=await runtimeLib.PDFDocument.load(work.bytes.slice(),{updateMetadata:false});
 const pages=book.getPages();
 let attached=0;
 for(const mark of study.rows){
   if(mark.page<pages.length){drawMark(book,pages[mark.page],mark);attached++}
   if(attached%500===499){await nextPaint();signal.throwIfAborted()}
 }
 const out=await book.save({useObjectStreams:false,addDefaultPage:false});
 signal.throwIfAborted();
 const marks=await rawCheck(out,signal);
 if(marks.n!==pages.length||marks.excluded||marks.rows.length!==attached)
    fail("同页副本写入不完整。");
 work.control=out;
 return marks;
}
