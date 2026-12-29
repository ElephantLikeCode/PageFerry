"use strict";
const imgs=JSON.parse(document.getElementById("illustrations").textContent);
const data=JSON.parse(document.querySelector("#results").textContent);
const groups={...data.experiments,...data.supplement.gcc?.groups,...data.supplement.readers?.groups,fresh:data.supplement.reserve?.groups.reviews,freshneg:data.supplement.reserve?.groups.reviewneg};
const more=data.extensions||{};
const extraPaper=more.papers?.groups?.hold;
if(extraPaper)groups.retest=extraPaper;
const lastSet=more.last?.groups?.hold;
if(lastSet)groups.last=lastSet;
const currentStudy=data.trials?.panels?.horizon?"horizon":data.trials?.panels?.field48?"field48":data.trials?.panels?.extension?"extension":lastSet?"last":"confirm";
const refGroup=g=>g==="fresh"?"reviews":g==="freshneg"?"reviewneg":g;
for(const g of Object.keys(groups)){
  if(!groups[g])continue;
  const set=g==="fresh"||g==="freshneg"?more.reserve:more.readers;
  const key=refGroup(g);
  const table=groups[g].results;
  const secondary=g==="retest"||g==="last";
  const scope=secondary?(g==="retest"?"papers":"last"):(g==="fresh"||g==="freshneg"?"reserve":"readers");
  const strict=more.strict?.[scope]?.groups?.[secondary?"hold":key];
  const columns=secondary?[]:[set?.variants?.groups?.[key],set?.selector?.groups?.[key]];
  for(const h of [...columns,strict]){
    if(!h)continue;
    if(h.info.n!==groups[g].info.n)throw Error("Input mismatch "+g);
    for(const [method,row]of Object.entries(h.results)){
      if(!table[method])table[method]=row;
      else for(const k of ["total","n","exact","miss","fail","defer","near","noGeom"])
        if(table[method][k]!==row[k])throw Error([g,method,k].join("/"));
    }
  }
}
const panels05=data.trials?.panels||{};
const panelRows=name=>panels05[name]?.groups;
function addView(name,rows){
 if(!rows)return;
 const extra={};
 for(const [tag,row] of Object.entries(rows)){
   if(tag==="load")continue;
   extra[tag]={...row,unknown:row.negative?.unknown||0,unverified:row.unsafe?.unknown||0};
 }
 addMethods(name,extra);
}
function addMethods(g,values){
 if(!values||!groups[g])return;
 const obj=groups[g],base=obj.results[obj.info.base]||Object.values(obj.results)[0];
 for(const [k,item]of Object.entries(values)){
   if(k==="load")continue;
   if(item.n!==base.n||item.total!==base.total)throw Error("Different denominators "+g+" / "+k);
   if(obj.results[k]){
      for(const field of ["exact","miss","fail","defer","near","noGeom"])if(obj.results[k][field]!==item[field])throw Error("Drift "+[g,k,field]);
   }else obj.results[k]=item;
 }
}
for(const [id,panel,group]of [["last","final50","hold"],["retest","fresh","hold"],["confirm","main","confirm"],["hold","main","hold"]]){
  addMethods(id,panelRows(panel)?.[group]?.results);
  addMethods(id,panelRows("desk78-"+panel)?.[group]);
}
for(const name of ["hanbook","references","shelf","extension","omission","lectures","field48","horizon"]){
  const d=panels05[name];
  if(!d)continue;
  const subject=name==="extension"||name==="field48"||name==="horizon"?"hold":"reviews";
  groups[name]=d.groups[subject];
  addMethods(name,d.locator[subject].results);
  addMethods(name,d.later?.groups.reviews.results);
  addMethods(name,d.boxes);
  if(name==="lectures"||name==="omission")addView(name,panelRows("view88-"+name)?.reviews);
  if(name==="extension")addMethods(name,panelRows("view88-extension")?.hold);

}
const now="pf058",first=groups.confirm?.results?.pf058&&groups.confirm?.results?.gamma&&data.correction.confirm?.pf058&&groups.confirm?.results?.zotero&&groups.confirm?.results?.pdfanno?"confirm":"hold";
const labels={
 horizon:["新抽 60 篇论文","按同一顺序续取 arXivEdits 的 60 篇，排除前 273 篇。固定版本后再配对评分。论文真实，批注模拟，未获得的文件不换样。"],
 field48:["前轮 48 篇论文","按固定哈希从未用的 arXivEdits 训练划分取 48 篇。文献与先前 225 篇不重合。用两版都能核实的合成高亮，下载失败和空样本不替换。"],
 lectures:["课程讲义换版","同一门课程的连续 12 份讲义，对比 2023 年和 2024 年的两个学期。142 条合成高亮中可独立核实 111 条。其余 31 条另计。"],
 extension:["另取 75 篇论文","使用 arXivEdits 完整的开发划分。与先前 150 篇的编号没有交集。对上要求新旧版本的选区都能独立核实。"],
 shelf:["中英文手册","中文教材两对、NumPy 一对、R 发行与开发手册六对。先挑目录，再造标记。仅将可核实项放入此表。"],
 omission:["疑似删句的邻句","用疑似删句两侧的新版对应句作为正对照。原句消失的位置单独计数。含先前论文，不额外累计篇数。"],
 last:["原留出 42 对论文","按既定顺序取最后 50 篇，其中 8 篇缺少可用的文件对，未替补。测试 788 条选区。此组于页渡 0.6.6 固定后才评分。"],
 hanbook:["中文教材换版","十个公开版本组成五对，同一本书可能多次出现相似段落。按目录取标题、短语和正文，另有 222 条缺少可核实的答案。"],
 references:["审稿引文 · F1000RD","选取评审引用的句子，在旧版复原高亮。只评新版中有独立证据的 66 条。另有 122 条缺少可靠答案。"],
 retest:["另取 16 对论文","按原来的抽样次序从第 85 篇开始，不补缺。提前固定页渡三个版本和其他方法，核对 401 条选区。与之前两批分开计分。"],
 reviews:["审稿原选区 · 首组","来自公开审稿附件。保留原选区，统一成带编号的高亮，在最终出版 PDF 上找相同原文。缺少唯一证据的条目不在分母里。"],
 reviewneg:["审稿乱序 · 首组","从同一批审稿原件重排构造新文件，考查原页只留一份的选区。删页与重页的结果另列。"],
 fresh:["审稿原选区 · 留出","从另一批期刊独立取样。保留审稿人选定的范围，用编号高亮对照出版 PDF。不能核实的标记不计成败。"],
 freshneg:["审稿乱序 · 留出","从留出期刊的相同审稿件生成删页、重页和乱序对照。这里仅计原页保留一份的条目。"],
 manuals:["GCC 手册换版","追加检查。取 11 本 14.2.0 版手册中的 330 条短标记，仅对能在 15.3.0 版独立确认的 268 条评分。"],
 manualneg:["GCC 乱序对照","同一批 330 条旧标记。此处只计保留一份的 74 条。另有 133 条原页被删除、123 条在重复页，见补充检查。"],
 confirm:["原对照 · 48 篇","事先锁定的 48 篇新论文。每篇最多 12 条未改原句、12 条改写、8 条短选区。保留未入选的原因。"],
 hold:["第一轮留出论文","按论文留出 12 篇。0.5.0 完成首轮测试，之后的版本都用这组数据做过回测。"],
 dev:["开发用论文","24 篇中 23 篇有可核实的选区。这组用于找问题，不能作为独立证明。"],
 short:["Debian 短标记","发行说明的 8 种语言版本。以单字、数字和短词为主，必须有唯一且不变的周围文字。译本之间相关。"],
 python:["Python 手册节选","从 28 本旧版手册先抽 840 条。只对有唯一外部证据的 632 条评分。两本超过 300 页的手册各取 90 页。"],
 tex:["TeX Live 手册","2022 到 2024 年，6 种语言。按 8 种选区长度取样。要求两侧各 24 个字形提供唯一定位。"],
 forms:["IRS 空白表格","2023 到 2024 年共 16 对。页渡只生成 XFDF，不改写带签名标记的目标。以独立解析器读取坐标。"],
 qarevised:["QASPER 读者选段","只取文件版本有差异的论文。读者选的是回答问题的片段和证据，测试脚本据此重建 PDF 高亮。"],
 qahard:["QASPER 疑难选段","来源重复、文字变化或目标有多个落点。先由本项目做上下文判读，另有两条跨页。只作探索。"],
 competitor:["pdfanno 自带题","以该项目原有的 58 条正例为准。另 10 条低置信度标签暂不判为删除。后文给出独立抽查。"],
 pyneg:["Python 乱序对照","整页保留、复制或删除再打乱。此表只针对有唯一落点的部分，负例另计。"],
 shortneg:["Debian 乱序对照","沿用短标记，将原页复制、移除或重新排列。只对有唯一落点的部分评分。"],
 stress:["TeX 乱序对照","重用 3 种语言的手册，构造换序、复制与删除。此处只评分保留一份的页面。"],
 identity:["TeX 相同原件","两组出版文件逐字节相同。人为加入批注后再移回原版，作为简单对照。"],
 qacontrol:["QASPER 相同原件","原版 PDF 与最新 PDF 字节一致。用于测量提取和回写的误差。"]
};
const tools={
 pf098:"页渡 0.9.8",pf098_all:"0.9.8 全选",pf097:"页渡 0.9.7",pf097_all:"0.9.7 全选",
 pf094:"页渡 0.9.4",pf094_all:"0.9.4 全选",pf093:"页渡 0.9.3",pf093_all:"0.9.3 全选",
 pf088:"页渡 0.8.8 界面",pf088_cards:"0.8.8 全选对照卡",
 pf083:"页渡 0.8.3",pf083_all:"0.8.3 全选",pf082_all:"0.8.2 全选",
 pf073:"页渡 0.7.3",pf074:"页渡 0.7.4",pf077:"页渡 0.7.7",
 pf068:"页渡 0.6.8",pf068_all:"0.6.8 全选",pf078:"页渡 0.7.8",pf078_all:"0.7.8 全选",pf078_cards:"0.7.8 全选对照卡",
 pf079:"页渡 0.7.9",pf082:"页渡 0.8.2",pf070:"页渡 0.7.0",
 zotero_boxes:"PDF Update 原框",margin11_boxes:"MarginCarry 原框",zotero_top_boxes:"原框首选 · PDF Update",margin11_top_boxes:"原框首选 · MarginCarry",
 pf066:"页渡 0.6.6",pf066_all:"0.6.6 全选",pf066_order:"0.6.6 确认页序",strict:"Gamma 最严",strict_plain:"最严且无提示",strict_all:"最严后全选",
 pf061:"页渡 0.6.1",pf062:"页渡 0.6.2",pf062_all:"0.6.2 全选",pf063:"页渡 0.6.3",pf063_all:"0.6.3 全选",pf065:"页渡 0.6.5",pf065_all:"0.6.5 全选",
 pf063_order:"0.6.3 确认页序",pf062_guided:"0.6.2 指定页码",align:"Cloner 按页面框",exactmap:"Cloner 原坐标",hypothesis:"Hypothesis 选区",quote:"Hypothesis 引文",
 pf04:"页渡 0.4",pf05:"页渡 0.5.0",pf052:"页渡 0.5.2",pf054:"页渡 0.5.4",pf055:"页渡 0.5.5",
 pf060:"页渡 0.6.0",pf060_all:"0.6.0 全选",pf059:"页渡 0.5.9",pf059_all:"0.5.9 全选",pf057:"页渡 0.5.7",pf058:"页渡 0.5.8",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",gamma_all:"Gamma 全选",
 cloner:"Cloner 按内容",fixed:"Cloner 同页复制",cloner_guided:"Cloner 指定页码",maforn:"maforn 默认",maforn_plain:"maforn 无模糊标记",
 margin:"MarginCarry 适配",margin_top:"MarginCarry 适配首选",margin11:"MarginCarry",margin11_top:"MarginCarry 首选",
 zotero:"PDF Update",zotero_top:"PDF Update 首选",pdfanno:"pdfanno",pdfanno_plain:"pdfanno 无提示",
 pf058_all:"0.5.8 全选",pf058_guided:"页渡辅助选页",gamma_long:"Gamma 延时",gamma_long_plain:"Gamma 延时无提示"
};
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString("zh-CN");
const pct=(x,n)=>n?(100*x/n).toFixed(1)+"%":"—";
const rate=x=>(x*100).toFixed(1)+"%";
const num=x=>x==null?"—":fmt(x);
const titleOf=key=>labels[key][0];
function esc(x){return String(x).replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]))}
function lookup(g,t){
  const tab=groups[g]?.results;
  if(!tab)return;
  const key=g==="forms"&&t.startsWith("pf")&&t!=="pf04"?t.replace(/^(pf[0-9]+)/,"$1_xfdf"):t;
  if(tab[key])return tab[key];
  // A layout rehearsal may run before all the frozen outputs arrive.
  if(data.preview&&t.startsWith(now))return tab[key.replace(now,"pf057")]||tab[key.replace(now,"pf054")];
}
const styleOf=k=>k===now||k===now+"_all"?"ferry":"";
function pair(g,t){let item=lookup(g,t);return item?num(item.exact)+" / "+num(item.n):"—"}
const sourceLink=(url,word)=>`<a href="${url}" target="_blank" rel="noreferrer noopener">${word}</a>`;
const bad=n=>n?`<span class="bad">${fmt(n)}</span>`:"0";
function line(headers,entries,css=""){
 return `<table class="${css}" style="--cols:${headers.length-1}"><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${entries.map(([s,name,...vals])=>s==="group"?`<tr class="modeRow"><th class="mode" scope="row" colspan="${headers.length}">${name}</th></tr>`:
 `<tr class="${s}"><th scope="row">${name}</th>${vals.map((x,i)=>`<td data-label="${headers[i+1]}">${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`
}
let n=0;
function sheet(id,title,en,body,foot){
 n++;
 const code=String(n).padStart(2,"0");
 return `<section id="${id}" class="sheet"><div class="folio"><strong><b>${code}</b>${title}</strong><span>${en}</span></div><div class="paperBody">${body}</div>
 <div class="end"><span>页渡实测　·　${foot}</span><span class="pageIndex">${code}</span></div></section>`
}
function lead(){
 const m=groups[first].info,a=lookup(first,now),b=lookup(first,"gamma"),e=lookup(first,"gamma_plain"),base=lookup(first,"pf04"),zo=lookup(first,"zotero");
 const detail=data.correction[first],p=detail[now]||detail.pf057||detail.pf054,c=detail.gamma;
 const sim=p&&c?line(["策略","要检查","需换选区","检查后写对","仍未对上"],[[ "ferry","页渡 · 查待办",p.flagged,p.flagged_fix,p.flagged_exact,bad(a.n-p.flagged_exact)],["","Gamma · 查提示",c.flagged,c.flagged_fix,c.flagged_exact,bad(a.n-c.flagged_exact)],["ferry","页渡 · 查全部",a.n,p.fix,p.all_exact,bad(a.n-p.all_exact)],["","Gamma · 查全部",a.n,c.fix,c.all_exact,bad(a.n-c.all_exact)]],"compareStack"):"";
 const delta=a.exact-base.exact;
 return sheet("earlier","初始对照　·　页渡 0.5.8","PAGEFERRY   /   2026.12",`
 <h2>两边都逐条复核，能差多少？</h2>
 <p class="lede">回到最初锁定的 48 篇论文。这一页沿用 0.5.8，把同一份正确选区交给页渡和 Gamma，再读回修正后的 PDF。</p>
 <div class="leader"><div><strong>${fmt(a.exact)}</strong><span class="of">/ ${fmt(a.n)}</span><span class="key">页渡自动写对 ${pct(a.exact,a.n)}　·　偏差 ${a.miss} 条</span></div>
 <div class="legend"><h3>${titleOf(first)}，${m.active} 对</h3><p>${m.books} 对论文，${m.active} 对可评分。页渡暂缓 ${a.defer} 条。比起 0.4 版，自动写对${delta===0?"持平":(delta>0?"增加 ":"减少 ")+Math.abs(delta)+" 条"}。</p></div></div>
 <p>Gamma 默认写对 ${fmt(b.exact)} 条，位置偏差 ${fmt(b.miss)} 条。只保留没有近似或丢失提示的结果，写对 ${fmt(e.exact)} 条，仍有 ${e.miss} 条偏差。Zotero 的 PDF Update 推荐对 ${fmt(zo.exact)} 条，偏差 ${zo.miss} 条，以下把推荐单列。</p>
 <div class="introTop"><h3>检查多少条，调整多少处？</h3><a class="bookmark" href="#compare" data-group="confirm">查看完整对照 ↓</a></div>
 ${sim}
 <p class="caption">模拟时提供同一份正确位置。只查提醒时，保留未经提醒的决定。首选不对或缺失才重选。数字表示核对条数和修正次数，无法推算真人耗时。位置与笔记均从修正后导出的 PDF 重读。</p>
 <div class="chapters tight"><div><h3>常改讲义、手册</h3><p>换页序时，先看<a href="#controls">删除或重复页</a>会不会误贴。保留原句的短词也值得看 <a href="#matrix">PDF Update</a> 和<a href="#second">另外 16 篇论文</a>。</p></div>
 <div><h3>常遇到跨页或手写</h3><p>直接看 <a href="#break">插入表格后的两段高亮</a>和<a href="#pendigits">3,498 条笔迹</a>。另看<a href="#readers">真实审稿选区</a>与<a href="#typed">便签、修改和回复</a>。</p></div></div>`,
 "真实论文版本 · 程序添加的测试高亮")
}

const tracks=[
  ["写入文件", ["pf098","pf097","pf094","pf093","pf088","pf083","pf082","pf078","pf066","pf068",now,"pf065","gamma","cloner","align","exactmap","fixed","maforn"]],
  ["剔除工具提示的结果 · 事后筛选", ["gamma_plain","maforn_plain"]],
  ["另调最严阈值 · 导出、过滤及首选", ["strict","strict_plain","strict_all"]],
  ["给出位置建议 · 未写入 PDF", ["zotero","margin11","pdfanno","pdfanno_plain","margin","hypothesis","quote"]],
  ["保留原 PDF 框 · 补充对照",["zotero_boxes","margin11_boxes","zotero_top_boxes","margin11_top_boxes"]],
  ["批量核对 · 全部勾选的风险",["pf088_cards","pf078_cards"]],
  ["接受所有首选 · 观察代价", ["pf098_all","pf097_all","pf094_all","pf093_all","pf083_all","pf082_all","pf078_all","pf066_all","pf068_all",now+"_all","pf065_all","gamma_all","zotero_top","margin11_top","margin_top"]],
  ["候选版 · 追加检查",["pf059","pf059_all","pf060","pf060_all","pf062","pf062_all","pf063","pf063_all"]],
  ["旧版对照",["pf04","pf05","pf052","pf054","pf055","pf057"]]
];
function trackLabel(t,g){
 const append=g==="forms"&&t.startsWith("pf")&&t!=="pf04"?" · XFDF":"";
 return tools[t]+append;
}
const activeRows=g=>tracks.flatMap(([name,keys])=>keys.map(k=>[name,k,lookup(g,k)]).filter(x=>x[2]));
function plot(g,tolerance=false,extended=false){
 const headers=["工具","对上","偏差","暂缓","无坐标","失败","占比"];
 const body=[];
 let prev="";
 for(const [section,tag,z]of activeRows(g)){
   if(!extended&&["pf097_all","pf093_all","pf088_cards"].includes(tag))continue;
   if(!extended&&lookup(g,"pf083")&&["pf078","pf078_all","pf082","pf082_all"].includes(tag))continue;
   if(!extended&&((tag==="pf078"&&lookup(g,"pf066"))||["pf068","pf068_all","pf078_cards","zotero_top_boxes","margin11_top_boxes"].includes(tag)))continue;
   if(!extended&&["strict","strict_plain","strict_all","pf065","pf058_all","exactmap","pf062","pf062_all","pf063","pf063_all","pf065_all","quote","pf057","margin_top","margin11_top","maforn_plain","pdfanno_plain","pf052","pf05","pf055"].includes(tag))continue;
   if(section!==prev){
      body.push(`<tr class="modeRow"><th colspan="8" class="mode" scope="row">${section==="写入文件"&&g==="forms"?"写入 PDF 或独立 XFDF":section}</th></tr>`);
      prev=section;
   }
   const ok=tolerance?z.near:z.exact,miss=z.exact+z.miss-ok,fail=z.fail+z.block;
   const fraction=fail===z.n?"—":pct(ok,z.n);
   const nums=[ok,bad(miss),z.defer,z.noGeom,fail||"0",fraction];
   const bar=`<div class="bar" aria-hidden="true"><i style="width:${pct(ok,z.n)}"></i><b style="width:${pct(miss,z.n)}"></b><u style="width:${pct(fail+z.noGeom,z.n)}"></u></div>`;
   const status=(z.block?"，受限 "+z.block+" 条":"")+(z.fail?"，失败 "+z.fail+" 条":"");
   body.push(`<tr class="${(lookup(g,"pf098")?tag.startsWith("pf098"):lookup(g,"pf094")?tag.startsWith("pf094"):lookup(g,"pf083")?tag.startsWith("pf083"):tag==="pf066"||tag==="pf066_all"||!lookup(g,"pf066")&&(lookup(g,"pf078")?tag==="pf078":tag===now))?"ferry":""}"><th scope="row" title="${trackLabel(tag,g)+status}">${trackLabel(tag,g)}</th>
     <td class="barCell">${bar}</td>${nums.map((v,i)=>`<td data-label="${headers[i+1]}">${v}</td>`).join("")}</tr>`);
 }
 return `<table class="dataGrid compareStack" style="--cols:6"><thead><tr><th scope="col">工具与模式</th><th class="barCell" scope="col">去向</th>${headers.slice(1).map(v=>`<th scope="col">${v}</th>`).join("")}</tr></thead><tbody>${body.join("")}</tbody></table>`
}
function setCaption(g){
 const info=groups[g].info;
 return `<strong>${info.active} 对 · ${fmt(info.positive)} 条正例。</strong> ${labels[g][1]}`
}
function compare(){
 return sheet("compare","一对一核对","SIDE BY SIDE",`
 <h2>能带走多少，留下多少？</h2>
 <p class="lede">所有工具都看同一对 PDF。位置完全一致要求页码正确，覆盖的字形与参考范围一个不多、一个不少。暂缓不算错误，也不算写对。</p>
 <div class="choices">
  <label>测试材料<select id="group">${Object.keys(labels).filter(k=>groups[k]?.info?.positive>0).map(k=>`<option value="${k}" ${k===currentStudy?"selected":""}>${titleOf(k)}</option>`).join("")}</select></label>
  <fieldset aria-label="匹配标准"><label><input type="radio" name="criteria" value="tight" checked>完全一致</label><label><input type="radio" name="criteria" value="near">字形 F1 ≥ 90%</label></fieldset>
  <button id="saveGrid">下载本组 CSV</button>
 </div>
 <div id="comparison" class="screen">
   <div id="aboutSet" aria-live="polite"></div>
   <div id="slot"></div>
   <div id="outcome" class="caption"></div>
   <button id="expand" aria-expanded="false" aria-controls="slot">列出其余对照</button>
 </div>
 <div class="onlyPrint"><p class="tightCaption">${setCaption(currentStudy)} 采用完全一致标准。</p>${plot(currentStudy)}</div>
 <div class="rowkey"><span>对上</span><span>偏差</span><span>无坐标或失败</span><span>暂缓</span></div>
 <p class="caption">占比分母为本组全部正例。失败包括超时、无法执行与拒绝写入。全组失败时不计算比率。无坐标指只有文字或页码建议。Gamma 无提示和 maforn 无模糊标记均按原有标识事后过滤。“全选”按每条首选写入。Gamma 最严为 100% 和 60 字符。</p>
 <p class="note">PDF Update 与 MarginCarry 使用 Zotero 11 阅读组件和原项目算法。另列以 PyMuPDF 重建字符的 MarginCarry 适配结果。读者的 PDF 标记先转换成原生选区，未能准确重建的仍计入分母。两款插件均未操作真实资料库。</p>`,
 "正例 · 下载表保留全部方式")
}
function wire(){
 const jump=$("jump");
 for(const part of document.querySelectorAll("#book > section")){
   const title=part.querySelector(".folio strong").textContent;
   const prefix=part.querySelector(".folio strong b").textContent;
   jump.add(new Option(prefix+"　"+title.slice(prefix.length),part.id));
 }
 jump.addEventListener("change",()=>{
   const target=$(jump.value);
   jump.selectedIndex=0;
   if(!target)return;
   target.setAttribute("tabindex","-1");
   target.focus({preventScroll:true});
   target.scrollIntoView({block:"start"});
 });
 const grid=$("group"),wide=$("expand"),choices=document.querySelectorAll('input[name="criteria"]');
 const render=()=>{
    const g=grid.value,extended=wide.getAttribute("aria-expanded")==="true";
    const which=lookup(g,"pf098")?"pf098":lookup(g,"pf094")?"pf094":lookup(g,"pf083")?"pf083":lookup(g,"pf078")?"pf078":lookup(g,"pf066")?"pf066":lookup(g,"pf065")?"pf065":now;
    const r=lookup(g,which),z=lookup(g,"zotero"),cli=lookup(g,"pdfanno");
    const tolerance=choices[1].checked;
    $("aboutSet").innerHTML=setCaption(g);
    $("slot").innerHTML=plot(g,tolerance,extended);
    const note=[];
    if(r)note.push(`${tools[which]} 在正例中写入 ${r.exact+r.miss} 条，其中 ${r.withNote} 条位置与笔记均吻合。`);
    if(r?.unknown)note.push("尚未核实的 "+r.unknown+" 条不在上表内，"+tools[which]+" 另放置了 "+r.unverified+" 条，Gamma 默认另放置了 "+(lookup(g,"gamma")?.unverified??"—")+" 条。");
    if(z?.import)note.push(`PDF Update 输入选区可精确还原 ${z.import[0]} / ${z.importN}。`);
    if(g==="omission")note.push("缺少完整原句不等于原意消失。请结合删句专题判断。");
    if(g==="hanbook")note.push("0.8.3 在看过这本书后追加回测。原框额外保留来源 PDF 的矩形和提取文字。显示两种转入方式，避免把导入损失归给迁移算法。");
    if(g==="last"||g==="retest"||g==="hold"||g==="confirm")note.push("0.7.8 为后续网页回放，0.6.8 为追加回测。详见批量核对。");
    if(cli?.noGeom)note.push(`pdfanno 的 ${cli.noGeom} 条建议无可写入范围。`);
    if(g==="forms")note.push("页渡 0.4 因签名标记拒绝写回。");
    if(tolerance)note.push("宽松计分仍要求页码相同。字形 F1 为两边共有字形数量的两倍，除以两边字形总数。");
    $("outcome").textContent=note.join(" ");
    wide.textContent=extended?"仅保留主要对照":"列出其余对照";
 };
 grid.addEventListener("change",render);
 for(const e of choices)e.addEventListener("change",render);
 wide.addEventListener("click",()=>{wide.setAttribute("aria-expanded",String(wide.getAttribute("aria-expanded")!=="true"));render()});
 $("saveGrid").addEventListener("click",()=>{
   const g=grid.value;
   const cells=[["组别","方式","工具","正例","完全一致","字形 F1 ≥ 90%","严格偏差","暂缓","无坐标","失败","拒绝写回","删页给位置","重页给位置","位置及原注均一致","无法确定真值","其中仍给位置"]];
   for(const [group,t,z]of activeRows(g)){
    const write=t.startsWith("pf")||t.startsWith("gamma")||t.startsWith("strict")||t.startsWith("maforn")||["cloner","align","exactmap","fixed"].includes(t);
    cells.push([titleOf(g),group,trackLabel(t,g),z.n,z.exact,z.near,z.miss,z.defer,z.noGeom,z.fail,z.block,z.negative?.drop?z.unsafe.drop||0:"",z.negative?.double?z.unsafe.double||0:"",write?z.withNote:"",z.unknown??"",z.unverified??""]);
   }
   const rows=cells.map(list=>list.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(","));
   const link=document.createElement("a");
   const url=URL.createObjectURL(new Blob(["\ufeff",rows.join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
   link.href=url;link.download="PageFerry-"+g+".csv";document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),15000);
 });
 for(const a of document.querySelectorAll("a[data-group]"))a.addEventListener("click",()=>{
   grid.value=a.dataset.group;choices[0].checked=true;render()
 });
 $("printBtn").addEventListener("click",()=>window.print());
 render();
}
function controls(){
 const pos=lookup("pyneg",now),neg=pos.negative,z=lookup("pyneg","zotero"),p=lookup("pyneg","gamma_plain");
 const selected=[now,"gamma","gamma_plain","zotero","margin11","cloner","fixed","maforn","pdfanno"];
 const stats=selected.flatMap(t=>{
  const v=lookup("pyneg",t);
  if(!v)return [];
  return [[styleOf(t),tools[t],v.exact,bad(v.miss),bad(v.unsafe.drop||0),bad(v.unsafe.double||0),v.fail+(v.negativeDetail.unresolved||0)]]
 });
 const other=["shortneg","stress"].flatMap(key=>{
  const x=lookup(key,now),a=lookup(key,"gamma_plain"),b=lookup(key,"zotero");
  const pick=v=>(v.unsafe.drop||0)+(v.unsafe.double||0);
  return [["",titleOf(key),x.negative.drop+x.negative.double,pick(x),pick(a),pick(b)]]
 });
 return sheet("controls","反向检查","DELETIONS   /   DUPLICATES",`
 <h2>如果原页已经不在了呢？</h2>
 <p class="lede">给 28 份手册插入封面，把每一页随机保留一次、删去或复制两份，再打乱。页码由生成过程记录。这 840 条都参与测试，包含在真实改版中没找到对应位置的选区。</p>
 <h3>保留 ${pos.n} 条，删去 ${neg.drop} 条，复制 ${neg.double} 条</h3>
 ${line(["工具","保留对上","保留偏差","删页给位置","重页给位置","失败"],stats,"compareStack")}
 <p class="caption">前两列只看保留的原页。若两份完全相同的副本中给出一个位置，只能认定工具替人做了选择，不能证明选错。对建议工具统计的是推荐位置。失败不算安全拦截。</p>
 <h3>另外两组，删页或重页后仍给位置的次数</h3>
 ${line(["材料","受测条数","页渡","Gamma 无提示","PDF Update"],other,"compareStack")}
 <div class="chapters"><div><h3>有时多看一眼很值</h3>
 <p>在 Python 乱序组，Gamma 无提示仍给了 ${(p.unsafe.drop||0)+(p.unsafe.double||0)} 个不唯一或已删除位置。PDF Update 推荐了 ${(z.unsafe.drop||0)+(z.unsafe.double||0)} 个。页渡自动写入 ${(pos.unsafe.drop||0)+(pos.unsafe.double||0)} 个。</p></div>
 <div><h3>坐标正确也有风险</h3><p>在单独构造的例子里，“RX” 前后都没变，页眉却从 Department <del>4.6</del> 变为 <ins>4.7</ins>。0.5.4 放行了 8 条这类批注和 1 条孤立版号。0.5.7 和 0.5.8 将这 9 条交还读者核对。</p></div></div>
 <p class="note">这组压力测试刻意放大删页与复用，不能推算读者平时的错贴比例。<a href="#compare" data-group="pyneg" class="screen">查看保留页的完整结果</a></p>`,"已知页映射 · 保留与歧义分开计数")
}


// Genuine rendered crops of the two original examples. No PDF is embedded.
const pic=(key,alt)=>`<img src="${imgs[key]}" alt="${alt}" decoding="sync">`;
const saved=(set,key)=>set?.[key]||(data.preview&&set?.[key.replace(now,"pf054")]);
const smallRatio=q=>q?fmt(q.exact)+" / "+fmt(q.n??q.total):"—";
function spanPages(){
 const prev=data.cross.crosspaper,qa=data.cross.qacross,next=data.cross.confirmcross;
 const active=next[now]?next:prev,stats=data.crossFlow[active===prev?"crosspaper":"confirmcross"];
 const tags=[now,now+"_all","gamma","gamma_all","zotero","zotero_top","margin11","pdfanno","cloner","fixed","maforn"];
 const figures=tags.map(t=>{
   const q=saved(active,t);
   return [styleOf(t),tools[t],smallRatio(saved(prev,t)),smallRatio(saved(qa,t)),smallRatio(saved(next,t)),q?q.f.toFixed(3):"—",num(q?.overlap)]
 });
 const q=saved(active,now+"_all"),auto=saved(active,now);
 return sheet("break","跨页批注","ONE NOTE   /   TWO PAGES",`
 <h2>一条高亮拆成两页</h2>
 <p class="lede">同一句话被分到两页，中间插入表格，后半句还改了一个词。新版把两段分开标记，笔记只写一次。读者可以逐页检查、重新框选。</p>
 <div class="excerpt">
  <figure>${pic("cross-a","示例导出第一页，插表前的批注范围")}<figcaption>第一页只标到逗号为止。</figcaption></figure>
  <figure>${pic("cross-b","示例导出第二页，插表后的批注范围")}<figcaption>第二页绕过表格，“深度”改成了“盐度”。</figcaption></figure>
 </div>
 <h3>哪些工具能把两端都放对？</h3>
 ${line(["模式","旧论文","问答","新论文","平均 F1","≥ 90%"],figures,"dense compareStack")}
 <p class="caption">示例图不计分。两段均需字形完全吻合。末两列看新论文，缺失按 0 计。MarginCarry 另有双段手选项，旧论文可完整找回 ${Object.entries(data.manualSplit.crosspaper).filter(([k,v])=>k.startsWith("margin11/")&&v.exact).length} 条，新论文无此候选。表内该行只计推荐。</p>
 <p>新一轮 ${stats.pairs} 篇中有 ${auto.n} 篇有合格案例，每篇取一条。页渡自动写对 ${auto.exact} 条，接受首选可完整找回 ${q.exact} 条，其中 ${q.oneNote} 条保留一份原笔记。另有 ${q.miss} 条不完整或偏离，${q.defer} 条没有位置。判读时请对照两页。</p>`,
 "旧论文用于开发 · 新论文单独计分")
}
function shapes(){
 const moved=data.geometry.mzMoved,ink=saved(moved,now);
 const comp=["mzSame","mzInsert","mzMoved"];
 const body=[now,"gamma","cloner","fixed","maforn",now+"_guided","cloner_guided"].map(t=>{
  const x=saved(moved,t);
  return [styleOf(t),tools[t],...comp.map(k=>num(saved(data.geometry[k],t)?.exact)),num(x.provided),num(x.correct.Ink||0)]
 });
 const clue=saved(moved,"cloner_guided"),our=saved(moved,now+"_guided"),z=moved.zotero;
 return sheet("shapes","已有批注","ORIGINAL MARKS",`
 <h2>原来手写的圈，能跟着图走吗？</h2>
 <p class="lede">从 Mozilla PDF.js 的公开测试文件中取 24 份，合并 37 页、53 项原生批注，含 15 项手写。测试保留原页内容，只改页序。不用脚本重新画一层标记。</p>
 <div class="showcase"><div><h3>先找原页，再搬整组笔画</h3>
 <p>页渡用版面、文字和页面图像复核。纯手绘或背景重复时，选一次目标页可处理整页笔迹。图中圈、箭头和字母是多个可继续编辑的对象。</p><p class="caption">插图为页渡演示文件的真实导出，未计入得分。</p></div>
 <figure>${pic("pens","示例图表，原生红色笔画圈住最高值并写下 MAX，蓝笔标出时间")}</figure></div>
 <h3>前三列各测 53 项，后两列只看换序</h3>
 ${line(["模式","原页","加封面","换序","写入数","笔迹对上"],body,"compareStack")}
 <p class="caption">用页码、类型、批注正文和几何逐项配对，坐标差小于 0.08 点。原件、封面、换序三列用了同一批批注，不能当成 159 个独立案例。Gamma 导出后提取的文字有变化，仍按实物计分。PDF Update 另测手写位置，换序后推荐 ${z.provided} 个，命中 ${z.exact} / 15。</p>
 <div class="chapters"><div><h3>已知页码，Cloner 更全</h3>
 <p>提供正确映射后 Cloner 保留 ${clue.exact} / 53。页渡辅助选页只有 ${our.exact} / 53，部分图章、文本框和带特殊外观的对象仍要回原文件查看。</p></div>
 <div><h3>不提供答案时</h3>
 <p>换序后页渡自动保留 ${ink.exact} 项，手写 ${ink.correct.Ink} / 15。若图表本身挪动或数据更新，仅凭原坐标无法判断圈画的意思。</p></div></div>`,
 "已提供映射单列 · 不把预览图当作原生对象")
}


