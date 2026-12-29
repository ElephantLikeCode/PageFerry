// Render evidence about this candidate only. Changing the selected
// destination must never transfer the previous candidate's evidence.
function folioEvidence(r){
  if(!r||r.manual||r.chosen!==0||!chosen(r))return "";
  if(r.reason==="folio_sequence")return "两版各有连续五页的印刷页码与页序吻合。所选文字和两侧原文相同。";
  if(!r.folioWitness)return "";
  if(r.reason==="folio_imprint")return "论文集的起止页码变了。两版的页脚连续，正文在去除出版行和页码后相同。";
  if(r.reason==="folio_print")return "页首有连字排印差异。已核对整页文字，另行检查了省略的页码。";
  if(r.reason==="folio_publication")return "论文的发表状态有变化。预印本编号、题名开头和所选文字两侧已核对。";
  if(r.reason==="folio_dateline")return "预印本日期有变化。预印本编号、题名开头和所选文字两侧已核对。";
  return "";
}
// Expand purely numeric changes to the whole run of digits, e.g.
// mark 30 and 90 rather than 3 and 9. Never cross the annotation boundary.
// Only the display changes: the PDF geometry and the diff remain untouched.
function numericVariants(container){
  function expand(node){
    if(!/^\p{Nd}+$/u.test(node.textContent)||node.childElementCount)return;
    const prev=node.previousSibling,next=node.nextSibling;
    const first=prev?.nodeType===Node.TEXT_NODE?prev.data:"";
    const last=next?.nodeType===Node.TEXT_NODE?next.data:"";
    const token=/[+−-]?\p{Nd}+(?:[.,．]\p{Nd}+)*(?:[%％‰])?/gu;
    const text=first+node.textContent+last,stop=first.length+node.textContent.length;
    const number=Array.from(text.matchAll(token)).find(m=>m.index<=first.length&&m.index+m[0].length>=stop);
    if(!number||number[0].length>32)return;
    const l=first.slice(number.index),r=text.slice(stop,number.index+number[0].length);
    if(l){prev.deleteData(prev.length-l.length,l.length);node.prepend(l)}
    if(r){next.deleteData(0,r.length);node.append(r)}
  }
  for(const mark of container.querySelectorAll(".excerpt mark,.indexPassage mark"))expand(mark);
}
function showFolioEvidence(container){
  markVariantCounts(container);
  const head=container.querySelector(".deskPage > .readLabel");
  if(!head)return;
  const r=rowAt(),msg=folioEvidence(r);
  if(!msg)return;
  const p=document.createElement("p");
  p.className="folioNote";p.textContent=msg;
  if(r.folioWitness){
    p.append(document.createElement("br"));
    r.folioWitness.forEach((text,i)=>{
      if(i)p.append(" → ");
      const part=document.createElement("bdi");part.textContent=text;p.append(part);
    });
  }
  head.after(p);
}

// Indented, single-line literal blocks keep PDF-supplied markup, link
// destinations and fence delimiters out of the Markdown parser.
function folioLiteral(text){
  const line=String(text||"").replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu," ")
    .replace(/\s+/gu," ").trim();
  const chars=Array.from(line);
  return chars.length>640?chars.slice(0,640).join("")+"…":line;
}
function folioPassage(book,t,frame){
  if(!t||t.pin||t.patch||t.parts)return "";
  const raw=clipText(book,t);
  if(!raw)return "";
  if(!t.tail&&frame&&frame.start<=t.start&&frame.end>=t.end){
    const p=book.pages[t.page];
    if(frame.end<=p.text.length&&frame.start>=0){
      const left=p.raw.slice(p.offsets[frame.start],p.offsets[t.start]);
      const gap=p.raw.slice(p.offsets[t.start],p.offsets[t.end]).match(/\s*$/u)[0];
      const right=gap+p.raw.slice(p.offsets[t.end],p.offsets[frame.end]);
      const begin=Array.from(left),end=Array.from(right);
      return folioLiteral((begin.length>130?"…":"")+begin.slice(-130).join("")+
        "〔"+raw+"〕"+end.slice(0,130).join("")+(end.length>130?"…":""));
    }
  }
  return folioLiteral(raw);
}
function exportConcordance(){
  const {a,b,rows}=project;
  const groups=[
    ["待核对",r=>r.action!=="keep"&&r.action!=="skip"],
    ["确认保留",r=>r.action==="keep"&&!r.byRule],
    ["自动迁移",r=>r.action==="keep"&&r.byRule],
    ["已跳过",r=>r.action==="skip"]
  ];
  const sections=groups.map(([title,test])=>[title,rows.map((r,i)=>[r,i+1]).filter(([r])=>test(r))]);
  const out=["# 页渡 · 引文对照","",sections.map(([t,entries])=>t+" "+entries.length+" 条").join("，")+"。","",
    "页码按 PDF 页序从 1 起算。待核对项只列候选位置。跳过项只列旧版页码。","",
    "〔〕标识有上下文的选区。空白已合并，长引文截至 640 字符。摘录可能包含敏感原文，引用前请复核 PDF。",""];
  const label=s=>Number.isInteger(s?.page)?"第 "+rangePages(s)+" 页":"位置不详";
  const block=(name,txt)=>{if(txt)out.push("    "+name+"　"+txt)};
  for(const [title,entries] of sections){
    if(!entries.length)continue;
    out.push("## "+title+"（"+entries.length+"）","");
    for(const [r,id] of entries){
      const t=chosen(r),accepted=r.action==="keep",skip=r.action==="skip";
      const other=accepted?"新版":"候选";
      out.push("### "+id+" · 旧版"+label(r.from)+(skip?"":t?" → "+other+label(t):" · 未定位"),"");
      if(skip)continue;
      const changed=variantNumber(r);
      if(changed)out.push("数字有变　"+changed,"");
      const msg=folioEvidence(r);
      if(msg)out.push(msg,"");
      const headings=!r.manual&&r.chosen===0&&(r.changedHeading||(msg&&r.folioWitness));
      if(headings?.length===2){
        block("旧版页首",folioLiteral(headings[0]));
        block(other+"页首",folioLiteral(headings[1]));
      }
      if(!r.strokes&&!r.patch&&!visualMark(r)){
        const old=folioPassage(a,r.from,r.frame);
        const next=folioPassage(b,t,!r.manual&&r.choices[r.chosen]?.frame);
        if(old)block("旧版",old);
        if(next)block(other,next);
        if(!old&&!next)out.push("请查看原页。");
      }else out.push("图形或非连续标记，请查看原页。");
      out.push("");
    }
  }
  saveBlob(out.join("\n"),"text/markdown;charset=utf-8","PageFerry-引文对照.md");
}
