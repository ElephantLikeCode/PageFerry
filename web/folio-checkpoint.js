// The independent text check never chooses a span or a vote.
// Only the three classification integers cross this boundary.
const proofKinds=["原字相同","断词写法不同","其他差异"];
function shapeOfProof(u,v){
  try{
    const delta=selectionDelta(u[1],v[1]);
    return delta===0||delta===1?delta:2;
  }catch{return 2}
}
function offerProofGroups(book,items,box,all,label){
  const groups=proofKinds.map((_,kind)=>items.filter(e=>e.delta===kind));
  const counts=groups.map(g=>g.length);
  const many=counts.filter(Boolean).length>1;
  all.dataset.counts=counts.join(",");
  // Keep one entry when the page contains just one kind of difference.
  box.append(all);
  if(many){
    const sorted=document.createElement("div");
    sorted.className="splitProofs";
    sorted.setAttribute("role","group");
    sorted.setAttribute("aria-label","只对读所选的一组");
    const title=document.createElement("span");title.textContent="分开读";sorted.append(title);
    groups.forEach((members,kind)=>{
      if(!members.length)return;
      const link=document.createElement("button");
      link.type="button";link.id="proofKind"+kind;
      link.textContent=proofKinds[kind]+" "+members.length;
      link.onclick=()=>openSheetAt({book,items:members,offset:0,lane:kind});
      sorted.append(link);
    });
    box.append(sorted);
  }
  const ambiguous=items.some(t=>t.r.choices.length>1);
  label.textContent=(many?"":("本组"+proofKinds[items[0].delta]+"。"))+
    "只按选区分组，请核对前后文。"+(ambiguous?"多处同词时先看首个候选。":"")+"每次最多确认 8 条。";
  box.append(label);box.hidden=false;
}
function proofHint(entry){
  for(const [pos,area,name] of [[0,-1,"前文"],[2,1,"后文"]]){
    const pair=[entry.u[pos],entry.v[pos]];
    const parts=proofSheets.passages(pair[0],pair[1],area);
    if(parts.length!==2||!parts.every(v=>v[2]))continue;
    for(const i of [1,0]){
      for(let k=3;k+1<parts[i].length;k+=2){
        const word=pair[i].slice(parts[i][k],parts[i][k+1]);
        if(/^(?:no|not|never|without|neither|except|only|不|未|无|非|仅)$/iu.test(word))
          return "请看"+(i?"新版":"旧版")+name+"的 "+word;
      }
    }
  }
  if(entry.delta===1)return "请核对原词是否带连字符";
  if(entry.delta===2)return "请核对原笔记是否仍适用";
  if(entry.clues)return "附近的标题有差异";
  if(entry.anchor)return wordNote(entry.anchor);
  if(entry.r.reason==="typography")return "请核对前后文";
  return sheetReasons.get(entry.r.reason);
}
function deltaLine(entry){
  const delta=entry.delta;
  const reason=proofHint(entry);
  return '<span class="proofDelta" data-delta="'+delta+'">'+proofKinds[delta]+'</span>　'+esc(reason);
}
// If context matching clipped an edit, allow the entire selected span
// to be read on the second step. Keep original punctuation, line endings
// and word spacing visible. Token highlights alone are insufficient.
function wholeExcerpts(entry){
  const a=entry.u[1],b=entry.v[1],views=proofSheets.passages(a,b,0);
  const display=(s,idx)=>{
    const row=views[idx];
    if(!row||!row[2])return esc(s);
    const spans=row.slice(3);
    let start=0,html="";
    for(let k=0;k<spans.length;k+=2){
      const x=spans[k],y=spans[k+1];
      if(!(x>=start&&x<y&&y<=s.length))return esc(s);
      html+=esc(s.slice(start,x))+"<mark>"+esc(s.slice(x,y))+"</mark>";start=y;
    }
    return html+esc(s.slice(start));
  };
  return '<div class="proofSpread proofFull">'+[a,b].map((s,i)=>
    '<article><h3>'+(i?"新版选区":"旧版选区")+'<span>第 '+((i?chosen(entry.r):entry.r.from).page+1)+
    ' 页</span></h3><p class="proofText"><bdi>'+display(s,i)+'</bdi></p></article>'
  ).join("")+'</div>';
}
