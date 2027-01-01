// The review number identifies a printed section, not a person's identity.
// Expose a second choice only when the outline and the actual printed
// headings agree. Never add a candidate or change an automatic decision.
const reviewedPairs=new WeakMap();
function numberedOwner(book,z){
  const chapter=partAt(book,z);
  const p=book.pages[z.page],line=p.lines.findLastIndex(v=>v<=z.start);
  if(!["reply","report"].includes(chapter)||line<0)return 0;
  const map=reportIndex(book);
  if(!map)return 0;
  const labels=JSON.parse(citation.reviewLabels(map,z.page,line));
  const reply=chapter==="reply";
  if(!Array.isArray(labels)||!(reply?labels.length===2:labels.length===1||labels.length===2))return 0;
  const clean=s=>s.replace(/\s+/gu,"").replace(/[：:]$/u,"");
  const printed=([page,k])=>{
    const v=book.pages[page],lo=v?.lines?.[k],hi=v?.lines?.[k+1]??v?.text?.length;
    if(!v||v.rotation||v.dynamic||!Number.isInteger(lo)||!Number.isInteger(hi)||hi-lo>100||
        page>z.page||page===z.page&&k>=line||z.page-page>8)return "";
    return clean(describe(v,lo,hi));
  };
  if(reply&&!/^authorresponse$/iu.test(printed(labels[0])))return 0;
  if(!reply&&labels.length===2&&!/^publicreviews?$/iu.test(printed(labels[0])))return 0;
  const label=labels.at(-1);
  const name=printed(label),value=name.match(/^reviewer#([1-9][0-9]?)\(publicreview\)$/iu);
  if(!value||clean(label[2]).toLowerCase()!==name.toLowerCase())return 0;
  return Number(value[1])*(reply?-1:1);
}
function readReviewPair(book,r){
  const {a,b}=book,x=r.from;
  const plain=z=>z&&!z.parts&&!z.pin&&!z.patch&&!z.tail&&Number.isInteger(z.start)&&Number.isInteger(z.end);
  if(!plain(x)||r.type!=="Highlight"||r.readerLocked||r.readerHold||r.replies?.length||r.replyTo||
    r.marginSource||r.rebuiltText||r.pictureText||r.penPictures||r.strokes||r.components||r.invalidTargets||
    r.brokenEdit||r.status==="unsupported"||r.patch||r.reason==="duplicate"||r.paper?.blocked||
    r.choices?.length!==2||book.isDemo||book.readOnly||a.signed||b.signed||b.outputUnavailable||
    publicationAlerts.has(r)||noteCitations.has(r)||citationBlocked.has(r)||visualMark(r))return;
  const ok=(d,z)=>plain(z)&&!d.pages[z.page]?.rotation&&!d.pages[z.page]?.dynamic&&!uncertainAt(d.pages[z.page],z);
  if(!ok(a,x)||!r.choices.every(c=>c.exact&&["quote","block"].includes(c.evidence)&&ok(b,c.to)&&
     !b.existing.some(mark=>mark.page===c.to.page)&&validTarget(b,r,c.to)))return;
  const owner=numberedOwner(a,x);
  if(owner<=0)return;
  const [u,v]=r.choices.map(c=>c.to);
  if(spanKey(u)===spanKey(v))return;
  const quote=clipText(a,x),words=[clipText(b,u),clipText(b,v)];
  if(!words.every(s=>citationText(s)===citationText(quote)))return;
  const result=reviewDestination(owner,numberedOwner(b,u),numberedOwner(b,v),quote,...words);
  if(result!==1&&result!==2)return;
  const home=result-1,other=1-home;
  const h=r.choices[home].to,g=r.choices[other].to;
  if(g.page<h.page||g.page===h.page&&g.start<=h.end)return;
  guardedOutput(r,false);
  return {r,owner,home,other,h,g,quote};
}
function reviewPair(book,r){
  if(!book||r?.choices?.length!==2||!r?.from||r.body!==r.originalBody)return;
  const memo=reviewedPairs.get(r);
  if(memo&&memo.session===book&&memo.choices===r.choices&&
     memo.left===r.choices[0]&&memo.right===r.choices[1])return memo.value;
  let value;
  try{value=readReviewPair(book,r)}catch{return}
  reviewedPairs.set(r,{session:book,choices:r.choices,left:r.choices[0],right:r.choices[1],value});
  return value;
}
// The group shortcut has additional guards. A user can still deliberately
// choose either passage one at a time on the proof sheet.
function pendingReviews(book){
  if(!book||book.rows.length>1800)return [];
  const candidates=[];
  for(const row of book.rows){
    if(row.action||row.manual||row.readerLocked||row.readerHold||
        row.body?.length>2500||row.choices?.length!==2)continue;
    const item=reviewPair(book,row);
    if(!item)continue;
    if(row.body&&/[0-9]/u.test(row.body)){
      const values=citationAmounts(row.body);
      if(!values||values.length)continue;
    }
    if(book.rows.some(u=>u!==row&&(u.action==="keep"&&spanKey(chosen(u))===spanKey(item.h)||
        u.choices?.some(c=>spanKey(c.to)===spanKey(item.h)))))continue;
    candidates.push(item);
  }
  return candidates;
}
async function confirmReviewSet(book,items){
  if(!items.length||book!==project||exporting)return;
  const apply=$("reviewApply");
  if(!apply||!$("modal").open)return;
  const live=()=>book===project&&!exporting&&$("modal").open&&$("reviewApply")===apply;
  const intact=()=>items.every(e=>!e.r.action&&book.rows[e.r.index]===e.r&&
    e.r.choices[e.home]?.to===e.h&&e.r.body===e.r.originalBody&&!e.r.manual);
  const reject=()=>{
    if(!live())return;
    $("reviewWarning").textContent="有标记未能逐字核实。这次没有选入任何批注，请返回校样逐条查看。";
    apply.disabled=true;
  };
  try{
    if(!intact())return reject();
    for(const item of items){
      const {r,h}=item,x=r.from;
      const target=readReviewPair(book,r);
      if(!target||target.h!==h||!validTarget(book.b,r,h))return reject();
      const old=await book.a.grid(x.page),now=await book.b.grid(h.page);
      if(!live())return;
      const quad=quadFrom(book.b,h,now);
      if(!book.a.core.reversible(old,x.start,x.end)||!book.b.core.reversible(now,h.start,h.end)||
        !shapeHits(book.a,old,x,r.quad)||!safeQuad(quad)||!shapeHits(book.b,now,h,quad))return reject();
    }
    if(!live())return;
    const pending=new Set(pendingReviews(book));
    if(!intact()||!items.every(item=>pending.has(item)))return reject();
  }catch{return reject()}
  const pick=new Map(items.map(item=>[item.r,item.home]));
  closeModal();mode="all";resetSearch();active=items[0].r.index;
  applyRows([...pick.keys()],r=>{
    const idx=pick.get(r);
    r.manual=!r.preselect||idx!==0;
    r.chosen=idx;r.secondPage=false;r.action="keep";
  },false);
}
function reviewPanel(book){
  const items=pendingReviews(book);
  if(book!==project||!items.length||exporting)return;
  modal("把批注留在审稿原文",
    '<p class="reviewPrompt">同一句话在新版出现两次。勾选后，批注只放在同编号的审稿原文上。要标作者回复中的引文，请回到校样选择另一处。</p>'+
    '<label id="reviewAll"><input type="checkbox" id="reviewEvery">全选这组原文</label>'+
    '<div id="reviewList"></div><p id="reviewWarning" role="status">仅按稿面编号和标题对应，无法核实审稿人身份。保存后可整组撤销。</p>',
    [["返回",closeModal],["选入原文",null,"primary","reviewApply"]],"reviewSheet");
  const all=$("reviewEvery"),apply=$("reviewApply"),list=$("reviewList");
  let busy=false;
  const picked=()=>items.filter((_,i)=>checks[i].checked);
  const refresh=()=>{
    const n=picked().length;
    apply.disabled=!n||busy;
    all.checked=n===items.length;all.indeterminate=n>0&&n<items.length;
    apply.textContent=n?"选入原文 · "+n+" 条":"选入原文";
  };
  const checks=items.map(({r,owner,h,g,quote})=>{
    const holder=editionText("label","reviewLine","");
    const input=editionText("input","","");input.type="checkbox";input.onchange=refresh;
    const text=editionText("span","reviewText","");
    const page="审稿人 #"+owner+"　旧稿 "+(r.from.page+1)+" 页";
    const title=editionText("span","reviewOwner",page+" · 第 "+(r.index+1)+" 条");
    text.append(title,editionText("bdi","",short(citationText(quote),190)));
    const destination=editionText("span","reviewDestination","");
    destination.append(editionText("strong","","新稿 "+(h.page+1)+" 页 · 原文"),
      editionText("span","","回复转引 "+(g.page+1)+" 页"));
    text.append(destination);
    if(r.body||r.author)text.append(editionText("bdi","reviewMemo",(r.author?short(r.author,48)+"　":"")+short(r.body||"",165)));
    holder.append(input,text);list.append(holder);return input;
  });
  all.onchange=()=>{if(busy)return;for(const box of checks)box.checked=all.checked;refresh()};
  apply.onclick=()=>{
    if(busy||!picked().length)return;
    busy=true;apply.disabled=all.disabled=true;for(const box of checks)box.disabled=true;
    apply.textContent="核对字形…";
    void confirmReviewSet(book,picked());
  };
  refresh();
}
