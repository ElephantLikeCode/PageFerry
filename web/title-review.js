// A title comparison remains a reader decision. Keep this cache and every
// pending choice strictly local to the two open files, even after an undo.
const frontReviewFacts=new WeakMap();
function testTitleItem(loaded,r,left,right,key,scoped=false){
  const {a,b}=loaded,x=r.from,y=chosen(r),first=r.choices[0];
  if(scoped){
    if(!coverClaim(loaded,r))return;
  }else if(!frontRecheck(r)||r.risks?.length)return;
  if(r.choices.length!==1||!first.exact||
     first.readingChoice||r.readerLocked||r.readerHold||r.changedHeading||
     r.invalidTargets||r.sameQuadKey||r.transformedQuad||r.frame||first.frame||
     r.paper?.role||r.paper?.blocked||r.byRule||!wrapSource(a,r,b)||
     !typeEligible(a,r,b,y)||!equalView(a.pages[0],b.pages[0])||
     b.inkStamps.has(0)||b.existing.some(t=>t.page===0)||
     !reportIndex(a)||!reportIndex(b)||partAt(a,x)||partAt(b,y)||reviewMove(a,x,b,y)||
     wrapAlert(a,r,b,y)||!articleExclusive(loaded.rows,r))return;
  const before=frontSlice(a,left,x,key),after=frontSlice(b,right,y,key);
  if(!before||!after)return;
  const raw=frontPageText.reviewTitle(before,after);
  if(!raw)return;
  const ticket=JSON.parse(raw);
  if(ticket.before<40||ticket.after<40||Math.max(ticket.before,ticket.after)<64||
     !ticket.original||!ticket.revised||ticket.original===ticket.revised||
     !ticket.source||!ticket.target)return;
  const quote=clipText(a,x),originalBody=r.body||"";
  if(!quote||quote.length>360||originalBody.length>640||
     [quote,originalBody].some(t=>/[\u0000-\u0008\u000e-\u001f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f]/u.test(t)))return;
  frontReviewFacts.set(r,{ticket,scoped,quote,first,originalBody,x:spanKey(x),y:spanKey(y),a,b});
}
function currentTitleGroup(){
  if(!project||project.readOnly||project.b.signed||project.b.outputUnavailable||
     project.rows.length>1800)return [];
  const checks=[];
  let identity;
  for(const r of project.rows){
    const fact=frontReviewFacts.get(r);
    if(!fact)continue;
    const reason=fact.scoped?"scope":"surrounding";
    if(fact.scoped&&(!coverClaim(project,r)||prefixPreview(r)||excerptChange(r)))continue;
    if(r.action||r.manual||r.byRule||!originalCandidate(r)||!r.from||
       fact.a!==project.a||fact.b!==project.b||r.choices.length!==1||
       fact.first!==r.choices[0]||!fact.first.exact||r.readerLocked||r.readerHold||
       fact.x!==spanKey(r.from)||fact.y!==spanKey(chosen(r))||
       r.status!=="review"||r.reason!==reason||!frontWarnings.has(r)||
       (r.body||"")!==fact.originalBody||r.risks?.length!==1||r.risks[0]!==reason||
       !articleExclusive(project.rows,r)||!typeEligible(project.a,r,project.b,chosen(r)))continue;
    const t=fact.ticket;
    if(!identity)identity=t;
    else if(["source","target","original","revised"].some(k=>identity[k]!==t[k]))return [];
    checks.push({r,fact});
  }
  return checks;
}
function refreshCoverTitle(){
  let count=0;
  try{count=currentTitleGroup().length}catch{}
  hide("titlePrompt",!count);
  if(count)setText("compareTitle","对照题名，核对 "+count+" 条摘要高亮");
}
function showTitleDifference(node,one,two){
  // Highlight one range only. Never split a surrogate pair or hide the
  // unchanged ends. The full titles stay visible and copyable.
  const token=s=>s.match(/[\p{Script=Latin}\p{Number}\p{Mark}]+|\s+|./gu)||[];
  const a=token(one),b=token(two);
  let left=0,right=0;
  while(left<a.length&&left<b.length&&a[left]===b[left])left++;
  while(a.length-right>left&&b.length-right>left&&a[a.length-1-right]===b[b.length-1-right])right++;
  const middle=document.createElement("mark");
  middle.textContent=a.slice(left,a.length-right).join("");
  node.dir="auto";node.append(document.createTextNode(a.slice(0,left).join("")));
  if(middle.textContent)node.append(middle);
  node.append(document.createTextNode(a.slice(a.length-right).join("")));
}
function openCoverTitle(){
  let refs;
  try{refs=currentTitleGroup()}catch{return}
  if(!refs.length){refreshCoverTitle();return}
  const source=project,ticket=refs[0].fact.ticket;
  const show=fn=>()=>{if(project===source)fn()};
  const checked=[];
  const update=()=>{
    const tally=checked.filter(c=>c.checked).length,all=$("titleAll");
    all.indeterminate=tally>0&&tally<checked.length;
    all.checked=tally>0&&tally===checked.length;
    $("titleApply").disabled=!tally;
    setText("titleApply",tally?"确认这 "+tally+" 条":"确认所选");
  };
  const commit=show(()=>{
    const selected=refs.filter((v,i)=>checked[i].checked);
    if(!selected.length)return;
    const live=new Map(currentTitleGroup().map(({r,fact})=>[r,fact]));
    if(selected.some(({r,fact})=>live.get(r)!==fact)){
      closeModal();paint();toast("选区有变化，请重新核对题名。");return;
    }
    const picked=selected.map(({r})=>r);
    closeModal();closeSide();applyRows(picked,r=>r.action="keep",picked.includes(rowAt()));
  });
  modal("论文题名变了",
   '<div class="titlePairs"><div><b>旧稿题名</b><p id="titleBefore"></p><span id="stampBefore"></span></div>'+
   '<div><b>修订稿题名</b><p id="titleAfter"></p><span id="stampAfter"></span></div></div>'+
   '<p class="titleHint">请先核实两稿的题名。下方高亮与相邻原文一致，只勾选仍适用的笔记。确认后可以整批撤销。</p>'+
   '<label class="titleToggle"'+(refs.length===1?' hidden':'')+'><input id="titleAll" autocomplete="off" type="checkbox">选中下列 '+refs.length+' 条</label>'+
   '<div id="titleItems"></div>',
   [["返回",closeModal,"soft","titleBack"],["确认所选",commit,"primary","titleApply"]],"titleDialog");
  showTitleDifference($("titleBefore"),ticket.original,ticket.revised);
  showTitleDifference($("titleAfter"),ticket.revised,ticket.original);
  setText("stampBefore",ticket.source);setText("stampAfter",ticket.target);
  const container=$("titleItems");
  for(const {r,fact}of refs){
    const label=document.createElement("label"),control=document.createElement("input");
    const line=document.createElement("span"),marker=document.createElement("b");
    const quote=document.createElement("bdi"),comment=document.createElement("small");
    marker.textContent=String(r.index+1).padStart(2,"0")+" · 第 1 页";
    control.type="checkbox";control.autocomplete="off";control.checked=false;
    control.addEventListener("change",update);
    quote.textContent=fact.quote;
    comment.dir="auto";comment.textContent=fact.originalBody||"没有附加笔记";
    line.append(marker,quote,comment);label.append(control,line);container.append(label);
    checked.push(control);
  }
  $("titleAll").onchange=e=>{
    for(const c of checked)c.checked=e.target.checked;
    update();
  };
  update();
}
document.getElementById("compareTitle").addEventListener("click",openCoverTitle);
