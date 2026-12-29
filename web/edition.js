// On repetitive forms, page numbers and quotes alone are often identical.
// A short distinguishing header is a clue, not proof of a destination.
// Do not select, reorder or discard any proposal.
function editionChoices(container,row){
  if(!row.from||row.strokes||row.choices?.some(c=>c.evidence==="manual")||row.patch||row.byRule||row.from.pin||
     row.choices?.length<2||row.choices?.length>12||row.reason==="addition")return;
  const grid=container.querySelector(".refine .alternates");
  if(!grid)return;
  const picks=Array.from(grid.querySelectorAll("button[data-alt]"));
  if(picks.length!==row.choices.length||picks.some(x=>!x.querySelector("span")||x.querySelector("bdi")))return;
  const targets=row.choices.map(c=>c.to);
  if(targets.some(t=>!t||t.pin||t.tail)||new Set(targets.map(t=>t.page)).size!==targets.length)return;
  const before=normalizeSpaces(clipText(project.a,row.from));
  if(!before||before.length>100||targets.some(t=>normalizeSpaces(clipText(project.b,t))!==before))return;
  const spans=[row.from,...targets];
  const pages=spans.map((t,i)=>(i?project.b:project.a).pages[t.page]);
  const shared=(a,t)=>a.every(v=>v.startsWith(t));
  for(let k=0;k<3;k++){
    const lines=pages.map((p,i)=>p?.lines?.[k+1]&&p.lines[k+1]<=spans[i].start&&
      p.lines[k+1]-p.lines[k]<=135?pageLabel(p,k):"");
    if(lines.some(v=>!v||v.length>116||/[\u202a-\u202e\u2066-\u2069]/u.test(v))||
       new Set(lines.slice(1)).size<2)continue;
    // Strip a repeated caption only at an explicit printed separator.
    const labels=lines.map(v=>v.split(/\s+\/\s+|\s+[·|–—-]\s+|[｜丨]/u)[0].trim());
    const strips=labels.map((v,i)=>lines[i].slice(v.length));
    if(new Set(strips).size!==1||new Set(labels).size!==new Set(lines).size)continue;
    if(labels.some(t=>t.length<2||t.length>28||!/\p{L}/u.test(t)))continue;
    if(!shared(labels,labels[0].slice(0,2))&&labels.some(s=>s.length>16))continue;
    const source=grid.parentNode.querySelector("h3");
    if(!source)return;
    const intro=document.createElement("div");
    intro.className="editionSource";
    const name=document.createElement("bdi");
    name.textContent=labels[0];
    intro.append("旧版页首",name);
    source.insertAdjacentElement("afterend",intro);
    const prefix=lines.slice(1).includes(lines[0]);
    if(!prefix)intro.append(" · 候选页首均不同");
    grid.classList.add("editionChoices");
    picks.forEach((button,i)=>{
      const detail=document.createElement("bdi");
      detail.textContent=labels[i+1];
      button.querySelector("span").append(detail);
      button.title+="\n页首第 "+(k+1)+" 行 · "+lines[i+1];
    });
    return;
  }
}
// UI evidence only. No action, status or export decision is changed.
function editionStrip(row,reason,to) {
  const from=row.from;
  if(!from||!to||row.strokes||row.manual||row.patch||from.pin||to.pin||from.tail||to.tail||
     row.action||row.byRule||(textOnly&&row.changedHeading&&row.chosen===0)||
     !["scope","typography","heading_change","similar","slot","nearby_prose","unverified"].includes(reason))return "";
  const pg=project.a.pages[from.page],q=project.b.pages[to.page];
  if(!pg?.lines||!q?.lines)return "";
  const unpack=t=>t.replace(/[\uFB00-\uFB04]/gu,c=>["ff","fi","fl","ffi","ffl"][c.charCodeAt(0)-0xFB00]);
  const line=(page,s,k)=>{
    if(!page.lines[k+1]||page.lines[k+1]>s.start||page.lines[k+1]-page.lines[k]>175)return "";
    const t=pageLabel(page,k);
    return t&&t.length<=135&&!/[\r\n]/u.test(t)?unpack(t):"";
  };
  // Character differences on their own can obscure a changed year or
  // English word. Expand each changed span to the adjacent word boundary.
  // Paint the original string after deciding the range, never parse markup.
  const proofread=(parts,key,source)=>{
    const bits=[];
    let offset=0;
    for(const part of parts){
      const t=part[key]||"";
      bits.push(...new Array(t.length).fill(!part.same));offset+=t.length;
    }
    if(offset!==source.length||parts.map(p=>p[key]).join("")!==source)return "<mark>"+esc(source)+"</mark>";
    let out="";
    for(const m of source.matchAll(/[a-zA-Z]+|[0-9]+|./gu)){
      const t=esc(m[0]);
      out+=bits.slice(m.index,m.index+m[0].length).some(Boolean)?"<mark>"+t+"</mark>":t;
    }
    return out.replaceAll("</mark><mark>","");
  };
  const slots=[];
  for(let k=0;k<3;k++){
    const a=line(pg,from,k),b=line(q,to,k);
    if(!a||!b||normalizeSpaces(a)===normalizeSpaces(b))continue;
    const {parts}=JSON.parse(project.a.core.comparison(a,b));
    const x=proofread(parts,"before",a),y=proofread(parts,"after",b);
    // Reflow and new paginations can otherwise produce a block of
    // unrelated lines. Give priority to matching text with local edits.
    const score=t=>t.replace(/<mark>.*?<\/mark>/gu,"").replace(/\s/g,"").length;
    const shared=Math.min(score(x),score(y));
    if(!shared&&k>0||shared<4&&Math.max(a.length,b.length)>44)continue;
    const pair=(side,txt)=>'<p><span>'+side+'</span><bdi dir="auto">'+txt+'</bdi></p>';
    const html='<section class="folioChange"><h3>页首第 '+(k+1)+' 行有变化</h3>'+pair("旧版",x)+pair("新版",y)+'</section>';
    slots.push({k,html,weight:shared/Math.max(a.length,b.length)});
  }
  if(!slots.length)return "";
  return slots.sort((a,b)=>b.weight-a.weight||a.k-b.k)[0].html;
}
function annotateFolio(container){
  const heading=container.querySelector(".deskPage > .readLabel");
  if(!heading)return;
  const row=rowAt();
  if(!row)return;
  if(row.reason==="scope"){
    const caption=container.querySelector(".explain p");
    if(caption)caption.textContent=caption.textContent.replace("相同的文字出现在不同小标题下。请打开原页，确认属于同一部分。","选中文字相同，适用范围可能变了。请核对标题和前后文。");
  }
  editionChoices(container,row);
  const diff=editionStrip(row,row.reason,chosen(row));
  if(!diff)return;
  heading.insertAdjacentHTML("afterend",diff);
  if(row.reason==="typography"&&!row.marginSource&&!row.pictureText){
    const a=clipText(project.a,row.from),b=clipText(project.b,chosen(row));
    const decode=t=>t.replace(/[\uFB00-\uFB04]/gu,c=>["ff","fi","fl","ffi","ffl"][c.charCodeAt(0)-0xFB00]);
    const caption=container.querySelector(".explain p");
    if(a&&b&&a!==b&&decode(a)===decode(b)&&caption)
      caption.textContent="划线中的英文字母只差连字排法。请核对页首的改动是否影响这条笔记。";
  }
}
