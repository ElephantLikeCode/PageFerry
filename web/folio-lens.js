// A receipt lives only as long as these output bytes. The second outline comes
// from reading the finished PDF, not from the suggested destination or a text box.
const proofReceipts=new WeakMap();

function proofSpreads(bytes){
  const saved=proofReceipts.get(bytes);
  if(!saved)return [];
  const list=[];
  for(const [i,row] of project.rows.entries()){
    const p=saved.get(row);
    if(!p||!safeQuad(row.quad)||!safeQuad(p.points)||row.patch||row.strokes||
       !["Highlight","Underline","StrikeOut","Squiggly"].includes(row.type))continue;
    list.push({row,number:i+1,before:{page:row.page,points:row.quad},after:p});
  }
  return list;
}

function mountLens(items,source,result,enginePDF,jump,stopFull,edit){
  if(!items.length)return ()=>{};
  const tools=$("proofPage").closest(".proofTools");
  const sheet=$("proofArea").closest(".viewSheet");
  const launch=document.createElement("button");
  launch.id="showLens";launch.className="textLink";
  launch.textContent="逐条对读";
  launch.setAttribute("aria-controls","lensBook");
  $("proofFlip").before(launch);
  const book=document.createElement("section");
  book.id="lensBook";
  book.setAttribute("aria-label","对读两份 PDF 中的标记");
  book.hidden=true;
  book.innerHTML='<div class="lensNav">'+
    '<div class="lensPager"><button class="quiet" id="lensPrev" aria-label="上一条标记">‹</button>'+
    '<select id="lensMark" aria-label="选择要对读的标记"></select>'+
    '<button class="quiet" id="lensNext" aria-label="下一条标记">›</button></div>'+
    '<button class="textLink" id="lensPage">返回整页</button>'+
    '</div><div class="lensPrint">'+
    '<div class="lensRuler" role="group" aria-label="取景位置">'+
    '<button class="textLink" aria-pressed="true" data-end="0">全段</button>'+
    '<button class="textLink" aria-pressed="false" data-end="1">首行左端</button>'+
    '<button class="textLink" aria-pressed="false" data-end="2">首行右端</button>'+
    '<button class="textLink" aria-pressed="false" data-end="3">末行右端</button></div>'+
    '<div class="lensPair"><figure><figcaption id="lensOldTitle"></figcaption><div id="lensOld"></div></figure>'+
    '<figure><figcaption id="lensNewTitle"></figcaption><div id="lensNew"></div></figure></div>'+
    '<div class="lensMeta"><p id="lensStatus" role="status" aria-atomic="true"></p>'+
    '<button class="textLink" id="lensEdit">回到这条批注</button></div>'+
    '<p id="lensNote" dir="auto" hidden></p>'+
    '<p class="lensHint">这里按原样显示两份 PDF 的单页文字标记。两边的缩放和换行可能不同，其他批注请看整页。</p></div>';
  sheet.after(book);
  const options=$("lensMark");
  const controls=[...book.querySelectorAll("[data-end]")];
  for(const [i,item] of items.entries()){
    const text=String(markTitle(item.row)).replace(/\s+/g," ").trim();
    const title=Array.from(text.slice(0,120)).slice(0,40).join("");
    const name=(i+1)+" / "+items.length+"　"+title+(text.length>title.length?"…":"");
    options.add(new Option(name,String(i)));
  }
  let serial=0,slot=0,end=0;
  const jobs=new Set();
  function clear(){
    serial++;
    for(const job of jobs)job.cancel();
    jobs.clear();
  }
  async function see(doc,mark,id,current){
    const slot=$(id),canvas=document.createElement("canvas");
    slot.replaceChildren(canvas);
    canvas.setAttribute("role","img");
    canvas.setAttribute("aria-labelledby",id+"Title");
    const pg=await doc.getPage(mark.page+1);
    if(!current())return;
    const view=pg.getViewport({scale:1});
    const q=new Float64Array(viewQuads(view,mark.points));
    const windowBox=printedMarkWindow(view.width,view.height,q,end,slot.clientWidth<355);
    if(windowBox.length!==4)throw Error("本条的标记范围无法放大。");
    const [x,y,w,h]=windowBox;
    const pixels=Math.min(1920,Math.max(680,slot.clientWidth*2.3));
    const scale=Math.min(9,pixels/w,2480/h);
    if(!(scale>0))throw Error("本页无法放大。");
    canvas.width=Math.max(1,Math.ceil(w*scale));
    canvas.height=Math.max(1,Math.ceil(h*scale));
    const job=pg.render({canvas,canvasContext:canvas.getContext("2d",{alpha:false}),
      viewport:pg.getViewport({scale}),annotationMode:enginePDF.AnnotationMode.ENABLE,
      transform:[1,0,0,1,-x*scale,-y*scale],background:"rgb(255,255,255)"});
    jobs.add(job);
    try{
      await job.promise;
      if(current())canvas.dataset.ready="yes";
    }finally{jobs.delete(job)}
  }
  async function look(){
    clear();
    const token=serial;
    const current=()=>serial===token&&book.isConnected&&!book.hidden;
    const item=items[slot];
    options.value=String(slot);
    $("lensPrev").disabled=slot===0;
    $("lensNext").disabled=slot+1===items.length;
    const single=item.before.points.length===8&&item.after.points.length===8;
    if(single&&end===3)end=2;
    controls[3].hidden=single;
    controls[1].textContent=single?"左端":"首行左端";
    controls[2].textContent=single?"右端":"首行右端";
    for(const b of controls)b.setAttribute("aria-pressed",String(+b.dataset.end===end));
    setText("lensOldTitle","旧稿　·　第 "+(item.before.page+1)+" 页");
    setText("lensNewTitle","待保存副本　·　第 "+(item.after.page+1)+" 页");
    setText("lensStatus","正在读取两份 PDF…");
    setText("lensNote",item.row.body||"");
    hide("lensNote",!item.row.body);
    $("modalContent").scrollTop=0;
    try{
      await Promise.all([see(source,item.before,"lensOld",current),see(result,item.after,"lensNew",current)]);
      if(!current())return;
      setText("lensStatus","清单第 "+item.number+" 项　·　"+kindTitle(item.row)+
        (item.row.byRule?"　·　自动带入":""));
    }catch(e){
      if(!current())return;
      clear();
      $("lensOld").replaceChildren();$("lensNew").replaceChildren();
      setText("lensStatus","此处无法对读，请返回整页核对。"+reportError(e));
    }
  }
  function move(to){
    if(to<0||to>=items.length)return;
    slot=to;
    void look();
  }
  for(const control of controls)control.onclick=()=>{end=+control.dataset.end;void look()};
  listen("lensPrev",()=>move(slot-1));
  listen("lensNext",()=>move(slot+1));
  options.onchange=()=>move(+options.value);
  listen("lensEdit",()=>edit(items[slot].row));
  listen("lensPage",()=>{
    clear();book.hidden=true;tools.hidden=false;sheet.hidden=false;
    $("lensOld").replaceChildren();$("lensNew").replaceChildren();
    jump(items[slot].after.page);
    launch.focus({preventScroll:true});
  });
  launch.onclick=()=>{
    const active=stopFull();
    const hit=items.findIndex(x=>x.after.page===active);
    if(items[slot].after.page!==active)slot=hit<0?0:hit;
    tools.hidden=true;sheet.hidden=true;book.hidden=false;
    options.focus({preventScroll:true});
    void look();
  };
  return clear;
}
