// An optional margin proof for the bundled two-note exercise only.
// The page on the left and both small extracts come from the PDF that
// will be saved. Never paint proposed positions as if they were saved.
const proofPageShell=__SHEET__;
function isLeaf(book){
  if(!book?.isDemo||!studyPapers.has(book.a.file)||book.rows.length!==2||book.readOnly||book.b.signed||book.b.outputUnavailable)return false;
  const expected=[["median error"],["significant after adjustment","not significant after adjustment"]];
  return book.rows.every((r,i)=>r.index===i&&r.type==="Highlight"&&r.author==="澜"&&
    r.status!=="unsupported"&&!r.readerLocked&&!r.readerHold&&
    r.choices.length===expected[i].length&&r.from.page===1&&
    clipText(book.a,r.from).trim()===expected[i][0]&&
    r.choices.every((c,j)=>c.to?.page===2&&c.evidence!=="manual"&&clipText(book.b,c.to).trim()===expected[i][j]));
}
function addLeafLink(box){
  if(!isLeaf(project))return;
  const go=editionText("button","","看校样");go.id="leafReopen";go.type="button";
  go.title="在论文上预览两条批注";go.onclick=paperLeaf;
  box.before(go);
}
function paperLeaf(){
  const session=project;
  if(!isLeaf(session)||$("leafWindow")||$("modal").open||abort||exporting)return;
  const root=document.createElement("dialog");
  root.id="leafWindow";root.setAttribute("aria-labelledby","leafTitle");
  root.innerHTML=proofPageShell;
  document.body.appendChild(root);
  const q=id=>root.querySelector("#leaf"+id);
  const frame=root.querySelector(".leafFrame");
  function busy(value){for(const t of [frame,...root.querySelectorAll(".leafCut")])t.setAttribute("aria-busy",value)}
  const radios=[...root.querySelectorAll("input[type=radio]")];
  const save=q("Download"),count=q("Count");
  let version=0,live=true,original=false,ready=null,waiting=false;
  const valid=()=>live&&project===session&&isLeaf(session)&&root.open;
  const total=()=>session.rows.filter(row=>row.action==="keep").length;
  const viewBefore=q("Before"),viewAfter=q("After");
  function describe(){
    const k=total();
    count.textContent=k?"已选 "+k+" 条。"+(session.rows.some(r=>!r.action)?"未选的留在旧稿。":"正文不变。"):
      session.rows.every(r=>r.action==="skip")?"两条都留在旧稿。":"选择后即可预览新稿中的高亮。";
    q("Caption").textContent=original?"旧稿第 2 页 · 2 条批注":"新稿第 3 页 · "+k+" 条批注";
    viewBefore.setAttribute("aria-pressed",String(original));
    viewAfter.setAttribute("aria-pressed",String(!original));
    q("Page").setAttribute("aria-label",q("Caption").textContent);
    save.textContent=k?"另存新稿 PDF · "+k+" 条":"另存 PDF 副本";
    save.disabled=!k||!ready||waiting;
    for(const [i,r] of session.rows.entries()){
      const note=q("Memo"+i);
      const edited=r.originalBody!==undefined&&r.body!==r.originalBody;
      q("Who"+i).textContent="批注人　"+r.author;
      q("Origin"+i).textContent=edited?"已改笔记":"旧稿笔记";
      note.textContent=r.body||"";
      for(const el of radios.filter(r=>r.name==="leaf"+i)){
        el.checked=r.action==="skip"?el.value==="-1":r.action==="keep"?r.chosen===Number(el.value):false;
      }
    }
  }
  function present(id,from,x,y,w,h){
    const surface=q(id);
    surface.width=w*3;surface.height=h*3;
    surface.getContext("2d").drawImage(from,x*3,y*3,w*3,h*3,0,0,w*3,h*3);
  }
  async function printPage(doc,index,n){
    const p=await doc.getPage(index),viewport=p.getViewport({scale:3});
    const sheet=document.createElement("canvas");
    if(viewport.width!==1836||viewport.height!==2376)throw new Error("样例尺寸不符。");
    const annotations=await p.getAnnotations({intent:"display"});
    if(annotations.filter(a=>a.subtype==="Highlight").length!==n)throw new Error("未能核对样例批注的数量。");
    sheet.width=viewport.width;sheet.height=viewport.height;
    const {pdf}=await engine();
    await p.render({canvasContext:sheet.getContext("2d"),viewport,annotationMode:pdf.AnnotationMode.ENABLE}).promise;
    return sheet;
  }
  async function update(){
    if(!valid())return;
    const turn=++version;
    ready=null;waiting=true;busy("true");describe();
    const isCurrent=()=>valid()&&turn===version;
    let task;
    try{
      const k=total();
      const data=k?await writeCopy(session,()=>{}):null;
      if(!isCurrent())return;
      let doc=session.b.doc;
      if(data){
        const {load}=await engine();task=load(data);doc=await task.promise;
      }
      if(!isCurrent())return;
      const page=await printPage(doc,3,k);
      if(!isCurrent())return;
      const sheet=original?await printPage(session.a.doc,2,2):page;
      if(!isCurrent())return;
      present("Page",sheet,20,29,572,734);
      present("Cut0",page,145,173,138,20);
      present("Cut1",page,163,535,165,20);
      ready=data;waiting=false;
      busy("false");
      describe();
    }catch(error){
      if(!isCurrent())return;
      count.textContent="没有生成预览。可切到逐条对读重试。";
      for(const id of ["Page","Cut0","Cut1"])q(id).width=0;
      save.disabled=true;busy("false");
    }finally{if(task)await task.destroy().catch(()=>{})}
  }
  function exit(){
    if(!live)return;
    live=false;version++;ready=null;
    if(root.open)root.close();
    root.remove();
    if(project===session)$("leafReopen")?.focus({preventScroll:true});
  }
  function choose(evt){
    const input=evt.target;
    if(!valid()||!input.checked||!radios.includes(input))return;
    const idx=input.name==="leaf0"?0:1,selected=Number(input.value),r=session.rows[idx];
    if(selected!==-1&&!r.choices[selected])return;
    original=false;
    applyRows([r],row=>{
      if(selected!==-1){
        row.chosen=selected;row.secondPage=false;row.manual=!row.preselect||selected!==0;
      }
      row.action=selected===-1?"skip":"keep";
    },false);
    void update();
  }
  root.addEventListener("keydown",evt=>evt.stopPropagation());
  root.addEventListener("cancel",evt=>{evt.preventDefault();exit()});
  root.addEventListener("close",exit);
  root.addEventListener("change",choose);
  q("Close").onclick=exit;
  q("Own").onclick=()=>{exit();$("restart").click()};
  viewBefore.onclick=()=>{if(!original){original=true;void update()}};
  viewAfter.onclick=()=>{if(original){original=false;void update()}};
  save.onclick=()=>{
    if(!valid()||waiting||!ready||!total())return;
    saveBlob(ready,"application/pdf","潮位观测-修订稿-"+total()+"条批注.pdf");
    count.textContent="副本已生成。点 PDF 中的高亮可读笔记。";
  };
  root.showModal();
  q("Close").focus({preventScroll:true});
  void update();
}
async function previewStudy(clicked=false){
  if(!clicked&&location.hash!=="#leaf"&&!(location.hash===""&&__LEAF_COVER__))return;
  if(!project)await openReadingStudy(true);
  if(isLeaf(project))paperLeaf();
}
for(const event of ["load","hashchange"])window.addEventListener(event,()=>void previewStudy());
document.getElementById("leafLaunch").onclick=()=>void previewStudy(true);
