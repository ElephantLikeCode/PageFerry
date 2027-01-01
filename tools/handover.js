// A receipt belongs to the particular verified PDF in memory. Nothing
// is persisted on opening this panel. The source files remain unchanged.
const handoverCopies=new WeakMap();
function handoverName(label){
  const visible=String(label||"").replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/gu,"�");
  return visible.trim()?visible:"未署名";
}
const handoverStates=["待选择","仅留旧稿","沿用原文","已改笔记"];
function handoverSheet(book,bytes,objects){
  const saved=handoverCopies.get(bytes);
  if(!saved||!book||book.isDemo||!objects||objects!==saved.length||book.rows.length>20000)return;
  const ledger=handoverStart(objects),groups=[],rows=[];
  const totals=[0,0,0,0];
  let cursor=0;
  for(const row of book.rows){
    const included=row.action==="keep",chosenSpan=included?chosen(row):null;
    const code=included?2:row.action==="skip"?1:0;
    const destination=chosenSpan?.page??-1;
    const oldPage=row.from?.page??row.page;
    if(!Number.isInteger(oldPage)||oldPage<0||included&&(!Number.isInteger(destination)||destination<0))return;
    const add=(part,role,tail=null)=>{
      const entry=included?saved[cursor++]:null;
      const by=part.author??"",body=part.body??"";
      const original=part===row?row.originalBody??body:body;
      if(typeof by!=="string"||typeof body!=="string"||typeof original!=="string"||
          included&&(!entry||entry.kind!==part.type))return false;
      const follow=included&&tail?saved[cursor++]:null;
      if(included&&tail&&(!follow||follow.by!==by||follow.body!==""||follow.page!==tail.page||follow.kind!==part.type))return false;
      const result=handoverAdd(ledger,rows.length,code,by,original,body,destination,
        entry?.by??"",entry?.body??"",entry?.page??-1,entry?follow?2:1:0);
      if(!Number.isInteger(result)||result<0)return false;
      const index=Math.floor(result/4),kind=result%4;
      if(index===groups.length)groups.push({id:index,by,items:[]});
      const group=groups[index];
      if(!group||group.by!==by)return false;
      const fact=part===row&&included?liveCitation(row,book):null;
      const item={no:row.index+1,role,kind,group:index,old:oldPage+1,original,
        target:destination<0?"":String(destination+1)+(follow?"–"+(tail.page+1):""),
        body:entry?.body??"",warning:!!fact};
      group.items.push(item);rows.push(item);totals[kind]++;
      return true;
    };
    if(row.pens?.length){
      for(const [i,pen] of row.pens.entries())if(!add(pen.row,"标记 "+(i+1)))return;
    }else if(row.strokes?.length){
      if(included)return;
      for(const [i,pen] of row.strokes.entries())if(!add(pen,"标记 "+(i+1)))return;
    }else{
      if(!add(row,"",chosenSpan?.tail))return;
      for(const [i,p]of(row.components||[]).entries())if(!add(p,"关联 "+(i+1)))return;
      for(const [i,p]of(row.replies||[]).entries())if(!add(p,"回复 "+(i+1)))return;
    }
  }
  if(cursor!==objects||!handoverSeal(ledger,rows.length))return;
  const checked=[0,0,0,0];
  for(const group of groups){
    group.stats=Array.from({length:4},(_,i)=>handoverCount(ledger,group.id,i));
    if(group.stats.some(n=>n<0)||group.stats.reduce((a,b)=>a+b,0)!==group.items.length)return;
    group.stats.forEach((n,k)=>checked[k]+=n);
  }
  if(checked.some((n,i)=>n!==totals[i]))return;
  return {groups,rows,totals,objects};
}
function handoverPage(item){
  return "第 "+item.no+" 条"+(item.role?" · "+item.role:"")+"　旧稿 "+item.old+" 页"+
    (item.target?" → 新稿 "+item.target+" 页":"　未写入");
}
function handoverFacts(stats){
  const [open,skipped,kept,edited]=stats;
  return ["写入 "+(kept+edited)+" 条",edited?"其中改写 "+edited+" 条":"",
    open?"待选择 "+open+" 条":"",skipped?"仅留旧稿 "+skipped+" 条":""].filter(Boolean).join("，");
}
function handoverText(sheet,reveal,only=-1){
  const group=sheet.groups[only];
  if(only!==-1&&!group)throw Error("找不到选定的署名");
  const title=g=>"组 "+(g.id+1)+(reveal?"　"+handoverName(g.by):"");
  const text=["页渡    批注交接单"+(group?"　单组摘录":""),handoverFacts(group?.stats??sheet.totals)+"。",
    "按 PDF 署名原样分组，同名合并。空署名归一组。无法核实身份。",
    "只核对本次迁移。批注、关联标记和回复分别计，跨页续标合并计。页码按文件顺序。",
    "改过的笔记仍保留原署名，请勿当作原话引用。",
    reveal?"包含署名。未附文件名、选区和笔记正文。":"未附署名、文件名、选区和笔记正文。", ""];
  for(const g of group?[group]:sheet.groups){
    text.push(title(g),handoverFacts(g.stats));
    for(const item of g.items)text.push(handoverPage(item)+"　"+handoverStates[item.kind]+(item.warning?" · 数值仍需核对":""));
    text.push("");
  }
  return "\ufeff"+text.join("\r\n");
}
function openHandover(sheet,back){
  modal("按署名核对副本",
    '<p id="handoverSummary"></p><p class="handoverNote">只列这次迁移的批注。按 PDF 署名分组，同名合并，不核实身份。回复和关联标记另计，跨页续标只计一次。</p>'+
    '<p class="handoverNote" id="handoverEdited" hidden>改写后仍保留原署名。请把改动告知原作者，引用时区分原话和改写。</p>'+
    '<label class="handoverPick">查看署名<select id="handoverWho"></select></label>'+
    '<div id="handoverBody"></div>'+
    '<div id="handoverNav"><button type="button" id="handoverPrev">上一页</button><span role="status" id="handoverRange"></span><button type="button" id="handoverNext">下一页</button></div>'+
    '<label class="handoverToggle"><input type="checkbox" id="handoverNames">在交接单中附上署名</label>'+
    '<p class="handoverNote">交接单默认用组号代替署名，只列页码和处理结果，不附文件名或笔记正文。PDF 副本仍保留署名。</p>',
    [["返回",back],["另存交接单",()=>saveBlob(handoverText(sheet,$("handoverNames").checked,Number($("handoverWho").value)),
       "text/plain;charset=utf-8","页渡-批注交接单.txt"),"primary","handoverSave"]],"handoverView");
  $("handoverSummary").textContent=handoverFacts(sheet.totals)+"。";
  $("handoverEdited").hidden=!sheet.totals[3];
  const picker=$("handoverWho"),main=$("handoverBody");
  const option=(name,id)=>{const o=document.createElement("option");o.textContent=name;o.value=String(id);picker.append(o)};
  option("全部署名 · "+sheet.groups.length+" 组",-1);
  for(const g of sheet.groups)option("组 "+(g.id+1)+"　"+short(handoverName(g.by),48)+"　("+g.items.length+")",g.id);
  const priority=[1,3,4,0];
  const page=12;
  let entries=[],start=0;
  const render=()=>{
    main.replaceChildren();
    const end=Math.min(entries.length,start+page);
    $("handoverNav").hidden=entries.length<=page;
    $("handoverRange").textContent=(start+1)+"–"+end+" / "+entries.length;
    $("handoverPrev").disabled=start===0;$("handoverNext").disabled=end===entries.length;
    for(const item of entries.slice(start,end)){
      const g=sheet.groups[item.group],block=editionText("article","handoverLine","");
      const title=editionText("h3","","");
      title.append(editionText("bdi","",handoverName(g.by)),editionText("span",item.kind===3?"changed":"",handoverStates[item.kind]));
      block.append(title,editionText("p","handoverLocation",handoverPage(item)));
      const line=(label,txt)=>{
        const p=editionText("p","handoverQuote","");
        p.append(editionText("span","",label),editionText("bdi","",txt?short(txt,400):"（无文字）"));
        block.append(p);
      };
      if(item.kind===3){line("原笔记",item.original);line("副本",item.body)}
      else if(item.original)line("原笔记",item.original);
      if(item.warning)block.append(editionText("p","handoverFlag","副本的笔记仍提到旧数值，请核对原意。"));
      main.append(block);
    }
  };
  const select=()=>{
    const g=sheet.groups[Number(picker.value)];
    $("handoverSave").textContent=g?"另存这一组":"另存交接单";
    $("handoverNames").checked=false;
    $("handoverEdited").hidden=!(g?.stats??sheet.totals)[3];
    entries=(g?g.items:sheet.rows).slice().sort((a,b)=>priority[a.kind]-priority[b.kind]||a.no-b.no);
    $("handoverSummary").textContent=(g?"这组":"")+handoverFacts((g?.stats)||sheet.totals)+"。";
    start=0;render();
  };
  picker.onchange=select;
  for(const [id,d] of [["handoverPrev",-1],["handoverNext",1]])$(id).onclick=()=>{
    start+=d*page;render();picker.focus();picker.scrollIntoView({block:"nearest"});
  };
  select();
}
function attachHandover(receipt,back){
  const panel=$("modalContent"),where=$("again")?.closest(".utilities");
  if(!receipt||!where||!panel.contains(where))return;
  const section=editionText("div","handoverEntry","");
  const edited=receipt.totals[3];
  const n=receipt.groups.length;
  const caption=edited?"有 "+edited+" 条笔记改过文字，仍保留原署名。":n>1?"这次共核对 "+n+" 组署名。可分组查看写入情况。":"可按署名查看这次的选择。";
  const b=editionText("button","textLink","按署名核对");b.type="button";b.id="handoverShow";
  section.append(editionText("p","",caption),b);
  b.onclick=()=>openHandover(receipt,back);
  where.before(section);
}
