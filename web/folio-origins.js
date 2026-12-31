// A read-only index over the current choice and its printed headings.
// Recompute on each opening. No index entry supplies a new candidate,
// changes the selected one or participates in deciding what to export.
const originVisits=new WeakSet();
function originHint(row){
  if(!row||row.type!=="Highlight"&&!lineKind(row))return;
  const record=row.choices[row.chosen],target=record?.to;
  if(!row.from||row.from.tail||target?.tail)return;
  if(!target){
    if(row.chosen===-1&&canSeePlaces(row)&&row.choices.some(c=>c.exact&&
        reviewMove(project.a,row.from,project.b,c.to))&&repeatedProse(row)){
      return {kind:"pending",text:"新版有多处相同的段落，候选前的标题需核对"};
    }
    return;
  }
  const change=reviewMove(project.a,row.from,project.b,target);
  const note={
    entered_reply:partAt(project.a,row.from)==="report"?"旧版是审稿意见，候选前有作者回复标题":"新版位置前有作者回复标题",
    left_reply:"旧版选区在作者回复里",
    changed_reviewer:"两版标出的审稿人编号不同",
    changed_advice:"有一版的标题是给作者的建议",
    repeated_reply:"作者回复之后又出现同一审稿人的标题",
    repeated_report:"旧版同一审稿人的标题出现了两次"
  };
  if(change&&note[change.change]){
    return {kind:"between",text:note[change.change],change};
  }
  if(!record.exact||record.evidence==="manual")return;
  const current=partAt(project.b,target);
  const reply=name=>name==="reply"||name==="possible";
  if(row.choices.length<2||row.choices.length>12)return;
  for(const item of row.choices){
    if(item===record||!item.exact||item.evidence==="manual"||!item.to||item.to.tail)continue;
    const other=item.to,role=partAt(project.b,other);
    if(!role||reply(current)===reply(role))continue;
    const pair=reviewMove(project.b,target,project.b,other);
    if(!pair?.after.length)continue;
    const quote=sharedQuotation(row,other);
    // A common word can recur across dozens of sections. Without a
    // heading at both ends, require shared prose around all three marks.
    if((!current||!pair.before.length)&&!quote)continue;
    const where=target.page===other.page?"同页另一处":"第 "+(other.page+1)+" 页";
    const here="新版第 "+(target.page+1)+" 页"+(current?"的"+reportNames[current]:"");
    return {kind:"twice",text:here+"有这段文字。"+where+"的"+reportNames[role]+"里也有。",
            change:pair,other,quote};
  }
}
function sourceLine(hint){
  return '<span class="indexOrigin">'+esc(hint.text)+'</span>';
}
function sourceCaption(box,active,rows){
  if(active!=="origins")return;
  const n=rows.filter(t=>t.origin.kind==="twice").length;
  const pending=rows.filter(t=>t.origin.kind==="pending").length;
  const status=document.createElement("p");
  status.className="sourceCaption";
  status.textContent=[
    rows.length>n+pending?"两版标题不同 "+(rows.length-n-pending)+" 条":"",
    pending?"多处待选 "+pending+" 条":"",
    n?"新版多处引用 "+n+" 条":""
  ].filter(Boolean).join("，")+"。点一条核对上下文和标题。只列出已识别的线索。";
  box.prepend(status);
}
function seeOrigin(row){
  if(rowAt()!==row)return;
  const mark=originHint(row);
  if(!mark)return;
  if(mark.kind==="pending"){openPlaces(row);return}
  const label=row.byRule?"已迁移位置":row.action==="keep"?"已确认位置":"当前候选";
  let pair;
  if(mark.kind==="between"){
    pair=bookHeadings(row,mark.change);
    pair[0].label="旧版批注";
    pair[1].label=label;
  }else{
    pair=[chosen(row),mark.other].map((pos,i)=>{
      const chain=i?mark.change.after:mark.change.before;
      return {doc:project.b,pos,label:i?"另一处":label,
              part:letterStart(mark.change,chain),chain};
    });
  }
  void compareLetterHeads(row,pair);
}
function addOriginLinks(head,row){
  const mark=originHint(row);
  const reading=followingClue(row);
  if(!mark&&!reading&&!originVisits.has(row))return;
  const bar=document.createElement("div");
  bar.className="sourceLinks";
  const link=(text,act)=>{
    const button=document.createElement("button");
    button.type="button";button.className="textLink";
    button.textContent=text;button.onclick=act;bar.append(button);
  };
  // Keep existing specialised compare, spelling and collision controls.
  const view=head.parentElement;
  if(mark?.kind==="pending"&&!view.querySelector("#seePlaces")){
    link("对读候选段落",()=>seeOrigin(row));
  }else if(mark&&mark.kind!=="pending"&&!view.querySelector(".letterSource")&&
     !(row.byRule&&originalCandidate(row)&&mark.kind==="twice"&&view.querySelector(".otherCitation"))){
    const hint=document.createElement("span");
    hint.textContent=mark.text;
    bar.append(hint);
    const title=mark.change.before.length?"对照新版两处标题":"查看另一处标题";
    if(!mark.quote)link(mark.kind==="between"?"对照标题原页":title,()=>seeOrigin(row));
  }
  if(reading)link("看后一句",()=>seeFollowing(row));
  if(mark?.quote){
    link("三处对读",()=>compareQuoteText(row));
    // Keep the original action (including the ability to send a mark
    // back for review). Only group it with the other reading controls.
    const options=view.querySelector("#seePlaces");
    if(options&&automaticPlace(row)){
      options.textContent="核对自动选择";
      bar.append(options);
    }
  }
  if(originVisits.has(row)){
    link("回到出处清单",()=>{
      if(rowAt()===row&&project?.rows[row.index]===row)openOverview(row);
    });
  }
  if(bar.childElementCount)head.after(bar);
}

// Keep three separate ranges. Positions in a PDF are UTF-16 offsets.
// The MoonBit counts are scalar lengths of matching non-space runs.
function originExcerpt(book,span){
  if(!span||span.tail||span.pin||span.patch||span.parts||!checkSpan(book,span))return;
  const p=book.pages[span.page],a=p.offsets?.[span.start],b=p.offsets?.[span.end];
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>p.raw.length||b-a>681)return;
  const marked=clipText(book,span);
  if(!marked)return;
  // A grid offset can include the white space after a word. Use the
  // actual visible interval for painting and keep its surrounding gap.
  const found=p.raw.indexOf(marked,a);
  if(found!==a||a+marked.length>b)return;
  const right=a+marked.length;
  let lo=Math.max(0,a-464),hi=Math.min(p.raw.length,right+464);
  if(lo>0&&p.raw.charCodeAt(lo)>=0xdc00&&p.raw.charCodeAt(lo)<=0xdfff)lo++;
  if(hi<p.raw.length&&p.raw.charCodeAt(hi-1)>=0xd800&&p.raw.charCodeAt(hi-1)<=0xdbff)hi--;
  return [p.raw.slice(lo,a),marked,p.raw.slice(right,hi)];
}
function sharedQuotation(row,other){
  const target=chosen(row);
  if(!target||spanKey(target)===spanKey(other))return;
  const parts=[originExcerpt(project.a,row.from),originExcerpt(project.b,target),originExcerpt(project.b,other)];
  if(!parts.every(Boolean))return;
  const counts=quotedContext(parts.flat());
  if(counts.length===4)return {parts,counts};
}
// Underline the first word whose letters differ, looking outwards from
// the selection. Do not manufacture a difference at a clipped edge.
function quoteSide(value){
  return [...value.replace(/[\t\n\r \u00a0\u2009\u202f\u3000]+/gu," ")];
}
function quoteTurn(chars,length,back){
  const word=c=>!!c&&/^[a-zA-Z0-9\u00c0-\u024f]$/u.test(c);
  const step=back?-1:1;
  for(let k=back?chars.length-1:0;k>=0&&k<chars.length;k+=step){
    if(chars[k]===" ")continue;
    if(length-- > 0)continue;
    let lo=k,hi=k+1;
    if(word(chars[k])){
      while(lo>0&&word(chars[lo-1]))lo--;
      while(hi<chars.length&&word(chars[hi]))hi++;
    }
    return [lo,hi];
  }
}
function quoteParts({parts,counts}){
  const lines=parts.map(([a,s,b])=>[quoteSide(a),s,quoteSide(b)]);
  const changes=parts.map(()=>[[],null,[]]);
  for(const [side,col] of [[0,0],[2,1]]){
    for(const i of [1,2]){
      const n=counts[2*(i-1)+col];
      const a=quoteTurn(lines[0][side],n,side===0);
      const b=quoteTurn(lines[i][side],n,side===0);
      if(!a||!b)continue;
      changes[0][side].push(a);changes[i][side].push(b);
    }
  }
  return {lines,changes};
}
function printedFragment(p,chars,changes,back,full){
  const step=c=>!!c&&/^[a-zA-Z0-9\u00c0-\u024f]$/u.test(c);
  let start=back&&!full?Math.max(0,chars.length-72):0;
  let end=!back&&!full?Math.min(chars.length,72):chars.length;
  while(start&&start>chars.length-95&&step(chars[start-1])&&step(chars[start]))start--;
  while(end<95&&step(chars[end-1])&&step(chars[end]))end++;
  if(start>0)p.append("…");
  let at=start;
  while(at<end){
    const active=i=>changes.some(([lo,hi])=>i>=lo&&i<hi);
    const altered=active(at);
    let next=at+1;
    while(next<end&&active(next)===altered)next++;
    const text=chars.slice(at,next).join("");
    if(altered){
      const edge=document.createElement("u");
      edge.textContent=text;p.append(edge);
    }else p.append(text);
    at=next;
  }
  if(end<chars.length)p.append("…");
}
function quoteParagraph(entry,[lead,mark,tail],edits,full){
  const p=document.createElement("p"),word=document.createElement("mark");
  p.dir="auto";
  printedFragment(p,lead,edits[0],true,full);
  word.textContent=mark.replace(/\r?\n/gu,"↵");
  p.append(word);
  printedFragment(p,tail,edits[2],false,full);
  entry.append(p);
}
function compareQuoteText(row){
  if(rowAt()!==row)return;
  const mark=originHint(row);
  if(!mark?.quote)return;
  const {counts}=mark.quote;
  const {lines,changes}=quoteParts(mark.quote);
  const label=row.byRule?"自动迁移位置":row.action==="keep"?"已确认位置":"当前候选";
  const choices=[["回到批注",closeModal,"soft"]];
  choices.unshift(["查看新版标题",()=>seeOrigin(row),"quiet"]);
  modal("三处对读",'<p class="originIntro">同一处划线，在新版有两种上下文。对照原笔记，看看它该跟着哪一段。</p>'+
    '<div class="originTexts"></div>'+
    '<p class="originFoot">高亮是选区，↵ 表示换行。下划线标出向两边对读时先遇到的差异。字数按较长的片段计算，不计空白。</p>',
    choices,"originDialog");
  const box=$("modalContent").querySelector(".originTexts");
  appendOriginNote(box,row);
  const spans=[row.from,chosen(row),mark.other];
  for(let i=0;i<3;i++){
    const entry=document.createElement("section"),h=document.createElement("h3");
    const pos=spans[i],title=reportNames[partAt(i?project.b:project.a,pos)];
    const tag=i===0?"旧版":i===1?label:"另一处";
    h.textContent=tag+" · 第 "+(pos.page+1)+" 页"+(title?"　"+title:"");
    entry.append(h);
    if(i){
      const lengths=document.createElement("small");
      lengths.textContent="选区外连续相同　前 "+counts[2*i-2]+" 字，后 "+counts[2*i-1]+" 字";
      entry.append(lengths);
    }
    quoteParagraph(entry,lines[i],changes[i],false);box.append(entry);
  }
  $("modalContent").scrollTop=0;
}

// This clue concerns an adjacent reading only, never a destination.
function followingClue(row){
  if(!project||!row?.from||row.action==="skip"||row.manual||row.patch||
     row.strokes||row.type!=="Highlight"&&!lineKind(row))return null;
  const c=row.choices?.[row.chosen];
  if(!c?.exact||!c.to)return null;
  const a=originExcerpt(project.a,row.from),b=originExcerpt(project.b,c.to);
  if(!a||!b||a[1]!==b[1]||a[2]===b[2])return null;
  const v=followingMeasure(a[2],b[2]);
  return v.length===4?{kind:"number",text:"后一句　"+v[0]+" → "+v[1],values:v}:null;
}
function seeFollowing(row){
  if(rowAt()!==row)return;
  const clue=followingClue(row);
  if(!clue)return;
  const choices=[["回到批注",closeModal,"soft"]];
  if(originHint(row)?.quote)choices.unshift(["三处对读",()=>compareQuoteText(row),"quiet"]);
  modal("后一句的数字变了",'<div class="originTexts"></div>'+
    '<p class="originFoot">只对照选区之后的短句，按标点截取。请回到原页核实读数和单位。</p>',
    choices,"originDialog");
  const box=$("modalContent").querySelector(".originTexts");
  appendOriginNote(box,row);
  for(const [i,label] of ["旧版","新版"].entries()){
    const section=document.createElement("section"),h=document.createElement("h3");
    const p=document.createElement("p"),mark=document.createElement("mark");
    const value=clue.values[i],sentence=clue.values[2+i];
    h.textContent=label+" · 第 "+((i?chosen(row):row.from).page+1)+" 页";
    p.dir="auto";
    const offset=sentence.indexOf(value);
    if(offset>=0&&offset===sentence.lastIndexOf(value)){
      mark.textContent=value;
      p.append(sentence.slice(0,offset),mark,sentence.slice(offset+value.length));
    }else p.textContent=sentence;
    section.append(h,p);box.append(section);
  }
}
function appendOriginNote(box,row){
  if(!row.body)return;
  const note=document.createElement("p"),text=document.createElement("bdi");
  note.className="originNote";text.textContent=short(row.body,240);
  note.append("笔记　",text);box.append(note);
}

// This built-in example is synthetic. Never replace an open document.
async function tideExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#tidelog")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const [old,now]=TIDE_FILES.map((s,i)=>new File([from64(s)],
      i?"潮位校样 · 修订版.pdf":"潮位校样 · 初稿.pdf",{type:"application/pdf"}));
    await begin(old,now,true);
    if(project?.isDemo&&project.rows.length===1&&!dirty){
      carryReady();
      compareQuoteText(rowAt());
    }
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#tidelog")window.addEventListener("load",tideExample,{once:true});
window.addEventListener("hashchange",tideExample);
