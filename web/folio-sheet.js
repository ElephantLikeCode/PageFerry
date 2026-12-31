// A reading pass never chooses a location. It presents single candidates
// in document order. No decision reaches the project until the reader has
// voted on each item in the sheet and seen the list of pending changes.
const sheetReasons=new Map([
  ["slot","请核对选区和前后文"],["scope","请核对所在章节"],
  ["surrounding","请核对前后文"],["typography","请核对印法"],
  ["heading_change","附近的标题不同"],["nearby_prose","请核对相邻的句子"]
]);
const sheetRisks=new Set(["scope","surrounding","typography","heading_change","revision","nearby_prose"]);
function sheetCandidates(book,rows){
  if(project!==book||book.readOnly||abort||exporting||book.a.count+book.b.count>1200||
     book.b.failed.length||book.b.outputUnavailable||book.b.signed)return [];
  const occupied=new Set(),shared=new Set();
  for(const r of book.rows){
    if(!SUPPORTED.includes(r.type)||!chosen(r)||r.action==="drop")continue;
    const key=spanKey(chosen(r));
    if(occupied.has(key))shared.add(key);
    occupied.add(key);
  }
  const blocked=new Set(book.b.existing.map(m=>m.page));
  const list=[];
  for(const r of rows){
    if(r.type!=="Highlight"||r.choices.length!==1||!cutPending(r)||r.byRule||
       r.readerHold||r.readerLocked||r.paper?.blocked||r.paper?.role||
       r.transformedQuad||r.sameQuadKey||r.body?.length>1000||!sheetReasons.has(r.reason)||
       r.risks.some(t=>!sheetRisks.has(t))||book.rows[r.index]!==r)continue;
    const x=r.from,y=chosen(r);
    if(!wrapSource(book.a,r,book.b)||!validTarget(book.b,r,y)||
       shared.has(spanKey(y))||blocked.has(y.page)||book.b.inkStamps.has(y.page)||
       reviewMove(book.a,x,book.b,y)||prefixPreview(r))continue;
    const u=proofWindow(book.a,x),v=proofWindow(book.b,y);
    if(!u||!v||u[1]!==clipText(book.a,x)||v[1]!==clipText(book.b,y)||
       [u,v].some(parts=>parts[1].length>320||parts[0].length+parts[2].length<36))continue;
    const heading=r.changedHeading||wrapAlert(book.a,r,book.b,y);
    if((heading||r.reason==="heading_change")&&(!Array.isArray(heading)||heading.length!==2||
       !heading.every(s=>typeof s==="string"&&s.trim()&&s.length<=210)))continue;
    const clues=heading||null;
    const key=JSON.stringify([r.index,spanKey(x),spanKey(y),r.body,r.reason,r.risks,u,v,clues]);
    list.push({r,key,first:r.choices[0],u,v,clues});
  }
  return list;
}

// The review library returns half-open UTF-16 offsets into each original
// snippet. Escape each piece independently, including every changed word.
function sheetText(a,b,region){
  const parts=proofSheets.passages(a,b,region);
  const display=s=>esc(s.replace(/([-‐])\r?\n/gu,"$1↵").replace(/\s+/gu," "))
    .replace(/[-‐]↵/gu,c=>'<span class="proofDash">'+c+'</span>');
  const lines=[a,b].map((s,i)=>{
    if(!parts.length)return display(s);
    const [lo,hi,paired,...spans]=parts[i];
    let result=lo?"…":"",pos=lo;
    if(paired){
      for(let j=0;j<spans.length;j+=2){
        result+=display(s.slice(pos,spans[j]))+"<mark>"+display(s.slice(spans[j],spans[j+1]))+"</mark>";
        pos=spans[j+1];
      }
    }
    return result+display(s.slice(pos,hi))+(hi<s.length?"…":"");
  });
  lines.partial=a!==b&&(!parts.length||!parts[0][2]);
  return lines;
}
function sheetExcerpt({r,u,v,clues}){
  const left=sheetText(u[0],v[0],-1),right=sheetText(u[2],v[2],1);
  const middle=sheetText(u[1],v[1],0);
  const headings=clues&&sheetText(clues[0],clues[1],0);
  return '<div class="proofSpread">'+[r.from,chosen(r)].map((x,i)=>
    '<article><h3>'+(i?"新版":"旧版")+'<span>第 '+(x.page+1)+' 页</span></h3>'+
    (headings?'<p class="proofHeading"><bdi>'+headings[i]+'</bdi></p>':"")+
    '<p class="proofText"><bdi>'+left[i]+'<u>'+middle[i]+'</u>'+right[i]+'</bdi></p></article>'
  ).join("")+'</div>'+(left.partial||right.partial?
    '<p class="proofFaint">部分前后文无法对齐，未标出全部差异。请看原页。</p>':"");
}

function presentSheet(run,stack){
  const {book,items}=run;
  const current=proofSheets.current(stack);
  const sheet=items.slice(run.offset,run.offset+8);
  const at=sheet.findIndex(t=>t.r.index===current);
  const count=proofSheets.count(stack),later=run.offset+sheet.length<items.length;
  let stamp=-1;
  const valid=()=>stamp===modalToken&&$("modal").open&&project===book&&!exporting&&!abort;
  const cancel=()=>{
    closeModal();
    toast("这组候选已变化，未应用本组选择。请重新打开改动总览。");
  };
  const control=(label,fn,kind,id)=>[label,e=>{
    if(!valid()||e?.detail>1)return;
    fn();
  },kind,id];
  const previous=control("上一步",()=>{
    if(proofSheets.back(stack))presentSheet(run,stack);
  },"soft","proofBack");
  const redraw=()=>{
    stamp=modalToken;
    $("modalHeading").tabIndex=-1;
    $("modalHeading").focus({preventScroll:true});
    $("modalContent").scrollTop=0;
  };
  function unchanged(){
    const check=sheetCandidates(book,sheet.map(t=>t.r));
    return check.length===sheet.length&&check.every((t,i)=>
      t.r===sheet[i].r&&t.key===sheet[i].key&&t.first===sheet[i].first);
  }
  if(at<0){
    const finish=()=>{
      if(!unchanged()){cancel();return}
      const selected=Array.from(proofSheets.finish(stack,sheet.map(t=>t.r.index)));
      const picked=sheet.filter(t=>selected.includes(t.r.index)).map(t=>t.r);
      if(selected.length!==count||picked.length!==count){cancel();return}
      if(picked.length)applyRows(picked,r=>r.action="keep",picked.includes(rowAt()));
      run.offset+=sheet.length;
      if(later){
        openSheetAt(run);
      }else{
        closeModal();closeSide();
        toast(count?"本组确认 "+count+" 条，可一次撤销。":"本组没有写入新的批注。");
      }
    };
    const label=count?"确认这 "+count+" 条"+(later?"并继续":""):later?"下一组":"完成";
    const body='<p class="proofLead">已选 '+count+' 条，另有 '+(sheet.length-count)+
      ' 条留在待办。'+(count?"确认后可按组撤销。":"")+'</p>'+
      '<ol class="proofReceipt">'+sheet.map((t,i)=>{
        const yes=proofSheets.choice(stack,i)===1,y=chosen(t.r);
        return '<li><span>第 '+(t.r.index+1)+' 条</span><bdi>'+esc(t.v[1])+'</bdi><span>'+
          (yes?"选入第 "+(y.page+1)+" 页":"稍后")+'</span></li>';
      }).join("")+'</ol>';
    modal("核对本组选择",body,[previous,control(label,finish,"primary","proofApply")],"proofDesk");
    redraw();return;
  }
  const entry=sheet[at],r=entry.r;
  const choose=take=>{
    if(!proofSheets.mark(stack,r.index,take)){cancel();return}
    presentSheet(run,stack);
  };
  const jump=()=>{
    if(!unchanged()){cancel();return}
    closeModal();closeSide();resetSearch();mode="all";setView("spread");navigate(r.index);
    $("focus").focus({preventScroll:true});
  };
  const inspect=()=>{
    if(!count){jump();return}
    modal("离开这组对读？",'<p>本组已选的 '+count+' 条尚未确认。转到原页会清空本组选择。</p>',[
      ["继续对读",()=>presentSheet(run,stack),"soft","proofStay"],
      ["放弃本组，看原页",jump,"primary","proofLeave"]
    ]);
  };
  const controls=[control("看原页",inspect,"textLink","proofPage")];
  if(at>0)controls.push(previous);
  controls.push(control("稍后",()=>choose(false),"soft","proofLater"),
    control("选入",()=>choose(true),"primary","proofChoose"));
  const body='<div class="proofLead"><strong>批注 '+(r.index+1)+'</strong>　'+
    (entry.clues?"附近的标题不同":sheetReasons.get(r.reason))+
    (r.body?'<p class="proofMemo">笔记　<bdi>'+esc(r.body)+'</bdi></p>':"")+'</div>'+
    sheetExcerpt(entry)+
    '<p class="proofKey">下划线是选区。橙色提示用词差异，↵ 表示断词换行。<br>本组已选 '+
    count+' 条，读完再确认。中途关闭会清空本组选择。</p>';
  modal("连续对读　"+(run.offset+at+1)+" / "+items.length,body,controls,"proofDesk");
  redraw();
}
function openSheetAt(run){
  const ids=run.items.slice(run.offset,run.offset+8).map(t=>t.r.index);
  const stack=proofSheets.openSheet(ids);
  if(proofSheets.current(stack)!==ids[0]){
    closeModal();toast("本组待办已变化。请重新打开改动总览。");return;
  }
  presentSheet(run,stack);
}
function openProofDemo(){
  const items=sheetCandidates(project,project.rows);
  if(items.length)openSheetAt({book:project,items,offset:0});
  else openCutDesk();
}
function offerPageProofs(book,rows){
  const items=sheetCandidates(book,rows);
  if(!items.length)return;
  const button=document.createElement("button");
  button.id="readThese";button.type="button";button.className="textLink";
  button.textContent="连续对读 "+items.length+" 条 →";
  button.onclick=()=>openSheetAt({book,items,offset:0});
  $("modalContent").querySelector(".slipLead").append("　",button);
  return button;
}
function offerSheets(shown,current){
  if(!["all","wrap","check","edit"].includes(current))return;
  const book=project,items=sheetCandidates(book,shown.map(v=>v.r));
  if(!items.length)return;
  const box=$("slipLaunch"),button=document.createElement("button");
  button.id="openProofSheets";button.type="button";
  button.textContent="连续对读 "+items.length+" 条 →";
  button.onclick=()=>openSheetAt({book,items,offset:0});
  const label=document.createElement("small");
  label.textContent="仅含候选位置唯一的高亮，每组最多 8 条。";
  box.append(button,label);box.hidden=false;
}
