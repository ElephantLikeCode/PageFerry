// A quotation can be present in the paper twice. Recount only the
// requested situation in MoonBit, retaining paired note identifiers.
function sourceView(mode){
  const {rows,papers}=JSON.parse($("sourceData").textContent);
  const byKey=new Map(rows.map(p=>[p.key,p]));
  const leads={
    both:"作者在回复里引用了审稿意见。两处原话都还在。批注原先写给谁？",
    same:"新版还保留着这句话，另一方没有逐字引用。这里主要看能迁回多少。",
    other:"原来那一栏里已找不到这句话。这里没有可写对的目标，跳过也不计分。",
    surviving:"把前两组合在一起，观察原栏目还保留原话时，哪些批注能回到原处。"
  };
  if(!Object.hasOwn(leads,mode))mode="both";
  const summary=JSON.parse(api.sourceReport(JSON.stringify(rows),mode));
  const {columns,marks,papers:n}=summary;
  const selector=$("sourceMode");
  selector.value=mode;
  selector.onchange=()=>{location.hash="source/"+selector.value};
  $("sourceLead").textContent=leads[mode];
  $("sourceTitle").textContent=n+" 篇论文中的 "+marks.length+" 条高亮";
  $("sourceScope").textContent="抽取 72 对 eLife 论文，其中 66 对生成了 360 条模拟批注。同一篇可出现在多组里。";
  const names=["页渡自动","页渡成组确认","Gamma 默认","Gamma 全收"];
  const headers=["auto","group","gamma","reviewed"];
  const body=$("sourceBody");
  body.replaceChildren();
  for(const [i,t] of columns.entries()){
    const wrong=t.other+t.duplicate;
    assert(t.exact+t.opposite+wrong+t.withheld===marks.length);
    const line=make("tr");
    const tool=make("th",names[i]);
    tool.scope="row";
    const bar=make("div",null,"bar");
    bar.setAttribute("aria-hidden","true");
    for(const [cls,len]of [["good",t.exact],["off",t.opposite+wrong],["held",t.withheld]]){
      if(!len)continue;
      const v=make("i",null,cls);v.style.width=(100*len/marks.length)+"%";bar.append(v);
    }
    tool.append(bar);
    line.append(tool,make("td",t.exact,t.exact?"okay":""),
      make("td",t.opposite,t.opposite?"warn":""),make("td",wrong,wrong?"warn":""),make("td",t.withheld));
    body.append(line);
  }
  $("sourcePair").textContent=mode==="other"?
    "原栏目已无此句。页渡成组确认后仍留下 "+columns[1].withheld+" 条，Gamma 默认把 "+columns[2].opposite+" 条写到了另一方。":
    "页渡成组确认和 Gamma 默认都写对了 "+summary.shared+" 条。仅页渡写对 "+summary.group_only+" 条，仅 Gamma 写对 "+summary.gamma_only+" 条。"+(summary.neither?"另有 "+summary.neither+" 条两者都没写对。":"");
  $("sourceCost").textContent=summary.review_papers?
    "这组里，成组确认涉及 "+summary.review_papers+" 篇，另外写入 "+summary.selectable+" 条。每篇从打开总览到确认共点 4 次。其中 "+summary.one_choice+" 篇整篇只有一条能勾选。":
    "此组没有可勾选的原栏目位置。核对下方的旧批注出处，就能分清哪些原在意见里，哪些原在回复里。";
  const labelFor={"=":"写对","X":"跨栏","!":"偏差","+":"重复",".":"未写"};
  const desc=r=>r[0]==="R"?"审稿意见":"回复引文";
  const detail=$("sourcePaper");
  const grouped=new Map();
  for(const [key,i] of marks){
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(i);
  }
  assert(grouped.size===n);
  const prev=detail.value;
  detail.replaceChildren();
  for(const [key,nums] of grouped)detail.append(new Option(key+" · "+nums.length+" 条",key));
  if(grouped.has(prev))detail.value=prev;
  function explain(){
    const key=detail.value;
    const r=byKey.get(key);
    const [id,v]=papers[key];
    $("sourceId").textContent="eLife "+id+"　v"+v[0]+" → v"+v[1]+"。"+
      (r.clicks===4?"从总览到确认点了 4 次。":r.clicks===2?"打开总览和核对表后没有可勾选项。":"打开总览后没有可成组的记录。");
    const target=$("sourceItems");
    target.replaceChildren();
    for(const i of grouped.get(key)){
      const row=make("tr"),tag=make("th","第 "+(i+1)+" 条");
      tag.scope="row";tag.append(make("small",desc(r.roles[i])));row.append(tag);
      for(const method of headers){
        const code=r[method][i];
        row.append(make("td",labelFor[code],code==="="?"okay":code==="."?"":"warn"));
      }
      target.append(row);
    }
  }
  detail.onchange=checked(explain);explain();
  $("sourceLegend").textContent="跨栏指完整选中了另一方的原话。偏差包括范围不符、其他位置或重复写入。两套 PDF 工具分别重读了这些输出。";
  $("sourceCsv").onclick=()=>{
    const lines=[["实验编号","论文编号","旧版","新版","旧批注","原栏目","新版原话所在栏目",...names,"成组状态","整篇点击次数"]];
    for(const [key,i] of marks){
      const r=byKey.get(key),[id,v]=papers[key];
      const place={"QR":"两边都有","R":"审稿意见","Q":"回复引文"}[r.roles[i].slice(2)];
      const cue={g:"可勾选",r:"仅对读",".":"未列入"}[r.eligible[i]];
      lines.push([key,id,v[0],v[1],i+1,desc(r.roles[i]),place,...headers.map(h=>labelFor[r[h][i]]),cue,r.clicks]);
    }
    const csv=lines.map(r=>r.join(",")).join("\r\n");
    const file=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    const link=make("a");link.href=file;link.download="PageFerry-source-"+mode+".csv";
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(file),60000);
  };
  $("sourceStudy").hidden=false;
}
