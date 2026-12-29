// Annual excerpts are a separate experiment. Never add the same cases
// from different reader settings or repeated trials to the denominator.
const seriesLabels={...readingLabels05,pfproof:"双栏版",pfseries:"年版实验",pfpages:"续页版",pfcounter:"页脚实验",
  pfproof_all:"双栏版全选",pfseries_all:"年版全选",pfpages_all:"续页全选",pf099_all:"0.9.9 全选",
  cloner:"Cloner 内容",quote:"仅引文",pdfanno_plain:"pdfanno 无提示",maforn_plain:"maforn 过滤后"};
const seriesCells=(v,t,focus=false)=>{
  const q=v[t],error=(q.failed||0)+(q.invisible||0);
  return [focus?"focus":"",seriesLabels[t]||t,q05(q,"exact"),q05(q,"wrong"),q05(q,"defer"),num(error),q05(q,"near")];
};
const seriesTable=(v,ids,primary)=>line(["方法","精确","偏差","未放","失败等","重合"],ids.map(t=>typeof t==="string"?seriesCells(v,t,t===primary):t),"dense compareStack");
const ssV=(d,k)=>d.groups["vol-"+k];
const titleName=id=>"第 "+id.split("-")[0]+" 编";
const plus05=n=>n>0?"+"+num(n):n<0?"−"+num(-n):"0";
const seriesHash=v=>v.reg.slice(0,16);
function seriesFirst(){
 const {annual:x,annualReplay:d,numbered:c}=field05;
 if(!x||!d||!c)return absent05("issue-first","第一轮年版");
 const g=x.groups.printed,u=d.groups.printed.pfseries,r=d.changes.printed;
 return sheet("issue-first","年版　·　开发样本","EDITION   /   01",`
  <h2>换了出版年份，漏掉了多少原句？</h2>
  <p class="lede">政府出版局的同一页，正文不动，页眉常会更新。先从 4 卷抽出 ${num(x.pairs)} 对节选，模拟 ${num(x.marks)} 条高亮。以下 ${q05(g.pfproof,"n")} 条在新版仍能逐字核实。原双栏版在这组明显落后。</p>
  ${seriesTable(g,["pfproof","pfcounter","pf099","gamma","gamma_plain","pfproof_all",["group","以下方法只查定位建议"],"zotero","hypothesis","margin11","margin"],"pfproof")}
  <p class="caption">页脚实验针对底部计数变化，未把更新的页眉当作同一标题。全选接受可写首选，没有人工纠正。重合列是同页字形 F1 ≥ 0.90 的总数，已包括精确项。失败等含无可核位置的建议。</p>
  <h3>看到上述结果后再改，单独回放</h3>
  <p>加入出版日期判断后，自动放对 ${q05(u,"exact")} 条，新增 ${q05(r,"up")} 条，原有精确落点少了 ${q05(r,"down")} 条，偏差 ${q05(u,"wrong")} 条。待办从 ${q05(g.pfproof,"defer")} 条降到 ${q05(u,"defer")} 条。这是同一批材料上的开发回放。</p>
  <p class="caption">日期须在两版中连续出现，正文、页码、节号、排版及选区逐一核实，不会见到年份就自动放行。<a href="#issue-new">下一组</a>另选六卷。两组出版方与年份相同。</p>`,
  "首批为第 36、14、37、49 编　·　仅第 14 编取第二卷　·　登记 "+seriesHash(x));
}
function seriesNew(){
 const v=field05.editions;
 if(!v)return absent05("issue-new","新增六卷");
 const m=v.groups.printed,u=v.changes.printed;
 return sheet("issue-new","年版　·　另选六卷","EDITION   /   02",`
  <h2>待办少了 101 条，仍有一处退步</h2>
  <p class="lede">从另外六卷的 ${num(v.pairs)} 对节选抽取 ${num(v.marks)} 条。只算 ${q05(m.pfseries,"n")} 条可核原句。改写 ${q05(v.groups.editorial.pfseries,"n")} 条、暂时无法确定去向 ${q05(v.groups.unknown.pfseries,"n")} 条，见<a href="#issue-scope">单独检查</a>。</p>
  ${seriesTable(m,["pfseries","pfproof","gamma","gamma_plain","pfseries_all","gamma_all","cloner","align","maforn","unique",["group","定位器，未测完整写回流程"],"hypothesis","quote","zotero","margin11","margin","pdfanno"],"pfseries")}
  <p class="caption">年版比原双栏新增 ${q05(u,"up")} 条正确自动落点，另把原本正确的 ${q05(u,"down")} 条改成待办。预先规定原来正确的一条也不能失去，年版因此没有通过。<a href="#carry-read">后来发现是页眉预告了下一节。</a></p>
  <p class="caption">Gamma 无提示只保留默认导出中未标复核的条目。全选接受可写首选。与前页使用相同的重合标准。失败或缺少可核范围不算偏差，仍保留在分母内。MarginCarry 两行使用不同的字符读取器。</p>`,
  "六卷均取第一卷　·　只看可核实原句　·　登记 "+seriesHash(v));
}
function seriesGaps(){
 const v=field05.editions;
 if(!v)return absent05("issue-pair","单条对应");
 const g=v.groups.printed,a=v.agreement;
 const ids=["pfproof","gamma","gamma_plain","hypothesis","zotero","margin","cloner"];
 const table=ids.map(k=>{
   const x=a[k],y=x.counts,s=x.title,r=x.omitOneTitle;
   const n=y["ok-ok"]||0;
   return [k==="gamma"?"focus":"",seriesLabels[k],num(n),num(g.pfseries.exact-n),num(g[k].exact-n),plus05(y.delta),[s.positive,s.equal,s.negative].join(" / "),r.map(plus05).join(" 至 ")];
 });
 const rows=v.titles.map((n,i)=>{
  const p=ssV(v,i);
  return ["",titleName(n),q05(p.pfseries,"n"),...["pfproof","pfseries","gamma","gamma_plain","hypothesis","zotero"].map(k=>q05(p[k],"exact"))];
 });
 return sheet("issue-pair","年版　·　比较同一条","EDITION   /   03",`
  <h2>净差 11 条，掩盖了 267 处不同</h2>
  <p class="lede">年版和 Gamma 默认都放对 1,419 条。仅页渡放对 139 条，仅 Gamma 放对 128 条。两边各自没做对的还包括没有放。没有把两边的最好结果拼成一个得分。</p>
  ${line(["对照方","都准","页渡独有","对方独有","净差","卷胜平负","少一卷"],table,"dense compareStack")}
  <p class="caption">净差按本页的年版精确数减去对照方。卷胜平负按每卷精确数，少一卷列出任意去掉一卷后的净差范围。Hypothesis、PDF Update 和 MarginCarry 只评定位建议。</p>
  <h3>同一卷的许多划线会一起受影响</h3>
  ${line(["第一卷","原句","双栏","年版","默认","无提示","Hyp.","Update"],rows,"dense compareStack")}
  <p class="caption">默认和无提示两列指 Gamma。年版相对双栏的收益集中在第 21、38 编。相对 Gamma 默认，去掉第 47 编后合计打平。不能把同一本书的多条批注当作同样数量的独立读者。</p>`,
  "每行都只比较可核原句　·　不以单个大组给工具排总名次");
}
function seriesScope(){
 const v=field05.editions,d=field05.datedControls;
 if(!v||!d)return absent05("issue-scope","适用范围");
 const m=v.groups.editorial,n=v.groups.unknown,g=d.groups;
 const tools=["pfseries","pfproof","gamma_plain","gamma","hypothesis","zotero","margin"];
 const rows=tools.map(t=>["",seriesLabels[t],...["exact","wrong","defer","failed"].map(k=>q05(m[t],k)),...["placed","defer","failed"].map(k=>q05(n[t],k))]);
 const after=["pfproof","pfseries","gamma","gamma_plain"].map(t=>["",seriesLabels[t],...["pass","ask","scope","absent","void"].map(k=>q05(g[k][t],"placed"))]);
 return sheet("issue-scope","年版　·　适用范围","EDITION   /   04",`
  <h2>位置对得上，条件也一样吗？</h2>
  <p class="lede">六卷中，有 15 条能核定新版中的改写位置。能找到改写处不代表旧评论依然适合。另有 8 条缺少可靠答案，只列有多少条给了位置。</p>
  ${line(["设置","改写准","偏差","未放","失败","未核已放","未放","失败"],rows,"dense compareStack")}
  <h3>再故意换掉前面的限定条件</h3>
  <p>另制 ${num(d.count)} 条标记。每种设置报告放置数量。期望是在第一列尽量多搬，其他几列留给人检查。缺页码属于谨慎组，另列出来看。</p>
  ${line(["设置","原样 48","谨慎 208","条件 96","缺页码 8","删重 32"],after,"dense compareStack")}
  <p class="caption">前文的人员、节号或地区可以变，划线本身却没有动。年版把双栏原来会放的 24 条条件变化项留给人。谨慎组仍有 ${q05(g.ask.pfseries,"placed")} 条被自动写入，涉及的是印刷页码变化。几何偏差和复核建议分开记录。</p>
  <p class="caption">以上模拟输入没有把标题变化标成“位置错误”。工具的设计目标不同。找不到唯一答案时，也没有假定任何给出的结果都错。未知组详细情况可以查看逐条表。</p>`,
  "人工设置的负例不用于推算日常文件中的误放率");
}

function carryRead05(){
 const v=field05.follow,d=field05.spanReplay,ctl=field05.spanControls;
 if(!v||!d||!ctl)return absent05("carry-read","跨页延续");
 const z=d.changes.printed;
 const c=ctl.groups,rows=["pfproof","pfseries","pfpages","gamma","gamma_plain"].map(t=>[t==="pfpages"?"focus":"",seriesLabels[t],
  q05(c.pass[t],"placed"),q05(c.review[t],"placed"),q05(c.review[t],"exact"),q05(c.review[t],"off"),q05(c.total[t],"failed")]);
 return sheet("carry-read","跨页　·　旧题查因","EDITION   /   05",`
  <h2>划线在上一节，页眉写着下一节</h2>
  <p class="lede">第 21 编印刷第 490 页。页眉从 § 73.300 变成 § 73.297。划线在左栏，接着前一页的 § 73.295。变动的节号要到右栏才出现。年版把这条原本准确的标记留给了读者。</p>
  <h3>用两页文字和两栏坐标查清归属</h3>
  <p>续页版检查前页的节号和正文，要求当前页在下一节前的原文一致。还要确认页眉给出的节号确实在右栏成为标题，后面的文字没有遮住左侧选区。没有这些证据，仍要读者判断。还要确认段首限定条件没有一起发生变化。</p>
  <p class="caption">在原六卷回放，续页版相对年版多对 ${q05(z,"up")} 条，少对 ${q05(z,"down")} 条。找回的正是上面的例子。其余 22 条变成待办，原双栏也都放对。这次回放用过旧题。</p>
  <h3>更换虚构站点，单测跨页限制</h3>
  ${line(["设置","可接 8","宜查 136","其中位置准","位置偏差","失败"],rows,"dense compareStack")}
  <p class="caption">18 种条件，另换随机种子。可接与宜查两列是实际放置数，后两项位置检查只看宜查组。更换标题、改动限制、变更列宽、涂盖和缺少前页标题都建议复核。开发时一度漏掉 8 条同时改节号和开头的例子。</p>
  <p class="caption">另试过只处理页脚编号。复查 ${num(field05.numbered.marked)} 条只多对 ${num(field05.numbered.exact)} 条，另多放 ${num(field05.numbered.unknown)} 条没有可靠答案的标记。没有采用该分支。</p>`,
  "页眉个案为 ec22 / case-0019　·　例子只用来说明排版");
}
function carryFresh05(){
 const v=field05.follow;
 if(!v)return absent05("carry-fresh","续页版另验");
 const g=v.groups,m=g.printed,z=v.changes.printed;
 const rows=v.titles.flatMap((k,i)=>{
   const s=ssV(v,i);
   return s?[["",titleName(k),q05(s.pfpages,"n"),...["pfproof","pfseries","pfpages","gamma","gamma_plain","hypothesis","zotero"].map(t=>q05(s[t],"exact"))]]:[];
 });
 return sheet("carry-fresh","跨页　·　第二次留出","EDITION   /   06",`
  <h2>${field05.upgrade.advance?"再换六卷，新增落点能保住":"多对 27 条，为什么仍用原版？"}</h2>
  <p class="lede">最后选择 ${num(v.pairs)} 对，之前两轮都没用过。共 ${num(v.marks)} 条模拟高亮，原句 ${q05(m.pfpages,"n")} 条，选区内改写 ${q05(g.editorial.pfpages,"n")} 条，目标不确定 ${q05(g.unknown.pfpages,"n")} 条。表中只比较原句。</p>
  ${seriesTable(m,["pfproof","pfseries","pfpages","gamma","gamma_plain","pfpages_all","gamma_all",["group","只给出建议"],"hypothesis","quote","zotero","margin11"],"pfpages")}
  <h3>按卷看精确数</h3>
  ${line(["第一卷","原句","双栏","年版","续页","默认","无提示","Hyp.","Update"],rows,"dense compareStack")}
  <p class="caption">续页相对双栏新增 ${q05(z,"up")} 条正确自动落点，失去 ${q05(z,"down")} 条。改写和未知中放了 ${q05(g.editorial.pfpages,"placed")} 和 ${q05(g.unknown.pfpages,"placed")} 条。全部新增都在第 33 编。必须至少两卷有改善、没有损失才可换版，本轮未达到。<a href="#issue-key">同一处偏差</a>也出现在双栏版。默认与无提示指 Gamma。</p>`,
  "前两轮和本轮不合并算分　·　登记 "+seriesHash(v));
}
function seriesReader05(){
 const f=field05;
 if(!f.editions||!f.follow||!f.annual)return absent05("issue-read","更换读取器");
 const sets=[[f.annual,"起初四卷","pfproof"],[f.editions,"中间六卷","pfseries"],[f.follow,"最后六卷","pfpages"]];
 const refs=sets.flatMap(([v,title])=>["old","new"].map(k=>{
  const t=v.reader.totals[k];
  return ["",title+(k==="old"?"旧":"新"),...["n","inkRaw","inkFixed","advanceRaw","advanceFixed"].map(s=>q05(t,s))];
 }));
 const rows=sets.flatMap(([v,title,key])=>[key,"gamma","gamma_plain","hypothesis","zotero"].map(k=>{
   const t=v.groups.printed[k],s=v.reader.review[k];
   return [k===key?"focus":"",title+" · "+seriesLabels[k],q05(t,"n"),q05(t,"exact"),q05(s,"ink"),q05(s,"advance")];
 }));
 return sheet("issue-read","读取器　·　边界敏感性","EDITION   /   08",`
  <h2>读同一个方框，会选中相同的字吗？</h2>
  <p class="lede">保留原先的 MuPDF 评分。用 pypdf 读回高亮，再用 PDFium 按字形中心和字符占位框中心各核对一次。三列都用原句，数字是各自读到的精确条数。</p>
  ${line(["设置","原句","原判","字形","占位框"],rows,"dense compareStack")}
  <p class="caption">参考范围固定。先查读取器对参考本身的识别。只对 PDFium 明确标成断字连字符且编码为 2 的字符处理，其他缺字、重复或偏差不改。第二轮六卷的一处范围压到相邻的四个下划线，按占位框可排除。</p>
  ${line(["参考","可查","字形原读","断字后","占位原读","断字后"],refs,"dense compareStack")}`,
  "未核目标没有新版参照　·　比较两种字形范围定义，未重新指定答案");
}
function carryCases05(){
 const f=field05,d=f.pagesSample,v=f.editions;
 if(!d||!v)return absent05("issue-test","旧题复查");
 const labels=[["world-reprints","公开选区一"],["world-supplement","公开选区二"],["world-follow","公开选区三"],["guides-cn","中文手册"],["proceedings","会议更正"],["bind40","40 篇论文"]];
 const audit=labels.map(([k,name])=>{
  const t=x=>d.stats[k+"/auto/"+x],u=t("known");
  return ["",name,num(d.counts[k]),num(d.units[k]),q05(u,"n"),q05(u,"exact"),q05(u,"off"),q05(t("unknown")||{},"placed"),q05(t("any"),"changed"),q05(t("any"),"failed")];
 });
 const q=v.joint;
 const joint=[["hypothesis+zotero","Hyp. 和 Update"],["gamma_plain+zotero","无提示和 Update"],["gamma_plain+hypothesis","无提示和 Hyp."],["pfseries_all+zotero","页渡全选和 Update"],["pfseries_all+hypothesis","页渡全选和 Hyp."]].map(([key,name])=>{
  const r=q[key+"/printed"]||{},a=q[key+"/printed-held"]||{};
  return ["",name,q05(r,"n"),q05(r,"off"),q05(a,"n"),q05(a,"off")];
 });
 return sheet("issue-test","验证　·　回到手册和论文","EDITION   /   09",`
  <h2>改了页眉判断，旧笔记有没有受影响？</h2>
  <p class="lede">续页版单独重跑 118 对旧材料，实测 5,317 条。比较原双栏版的落点、状态及备注。可核含有参照的改写，因此和只看原句的表格分母不同。变动和失败按所有批注统计。</p>
  ${line(["材料","对","全部","可核","精确","偏差","未核已放","变动","失败"],audit,"dense compareStack")}
  <h3>两种工具给出同一位置，能直接采纳吗？</h3>
  <p>在年版实验另选的六卷上，比较两个方法给出的单一位置。要求同页且字形集合完全相同。最后两列只看年版留给读者的 145 条原句。</p>
  ${line(["位置来源","一致","有偏差","待办中一致","其中偏差"],joint,"dense compareStack")}
  <p class="caption">Hyp. 是 Hypothesis，Update 是 PDF Update，无提示指 Gamma。即使表中碰巧全对，也不能由此证明两种工具独立或共识可靠。这个事后检查没有把任何对照工具的结果送回页渡。</p>
  <p class="caption">原始材料见<a href="https://www.govinfo.gov/help/cfr">政府出版局的年版说明</a>。每卷抽三个 48 页区段，按 XML 节号、题名和段落双向核对，在正文中模拟高亮。没有验证法规的含义。</p>`,
  "逐项分组和工具设置见机器可读报告　·　这里只比较位置");
}

function labelChange05(){
 const d=field05.referencesByBody,v=field05.follow;
 if(!d||!v)return absent05("issue-key","段号变化");
 const h=v.groups.printed;
 const rows=["pfproof","pfseries","pfpages","gamma","gamma_plain","hypothesis","quote","zotero","margin11"].map(t=>{
   const q=d.affected[t];
   const which=q.alternative?"同一座桥":q.primary?"同一段号":q.failure?"失败":q.withheld?"未放":"其他落点";
   return [t==="pfproof"?"focus":"",seriesLabels[t],which,q05(h[t],"exact"),q05(h[t],"wrong"),q05(q,"newExact"),q05(q,"newOff")];
 });
 return sheet("issue-key","跨页　·　评分分歧","EDITION   /   07",`
   <h2>桥没变，段号变了</h2>
   <p class="lede">按原来的参考位置，双栏版和续页版都有一条落到了别处。旧第 (k) 段写的是 Route 7 桥。新版把它排到第 (j) 段，第 (k) 段改写 Avondale 桥。两座桥的开放条件里却有相同的一句话。</p>
   <p>原登记以节号、题名和段号配对，读者也可能想一直跟着同一座桥。读到这个例子后，另查了三批共 ${num(d.n)} 条。去掉段首编号，在同节找不短于 40 个字符、两边均唯一且逐字相同的段落。只找到这一处有不同的可核落点。未核组另外查跨节的唯一全文，仍未计分。</p>
   ${line(["设置","这一条","原精确","原偏差","随正文准","随正文偏差"],rows,"dense compareStack")}
   <p class="caption">四个计数都针对第三批的 1,635 条原句。最后两列只替换这一处参照。原结果仍为主表，改用正文只是一次事后检查。不能据此推断读者更在意哪个位置。缺少可靠参照的另 48 条中，双栏和续页都给出同一处未经核定的落点。</p>
   <p class="caption">可核对美国政府出版局发布的<a href="https://www.govinfo.gov/content/pkg/CFR-2024-title33-vol1/xhtml/CFR-2024-title33-vol1-chapI-subchapJ.html">旧版</a>和<a href="https://www.govinfo.gov/content/pkg/CFR-2025-title33-vol1/xhtml/CFR-2025-title33-vol1-chapI-subchapJ.html">新版</a>，搜索 § 117.739 和桥名。这个例子只讨论如何定位划线。</p>`,
   "位置编号 fc41 / case-0021　·　原选区在新版节选中出现 18 次");
}


function equalTime05(){
 const w=field05.workload;
 if(!w)return absent05("equal-work","等量复核");
 const show=[["bind40","40 篇论文"],["guides-cn","中文手册"],["proceedings","会议论文"],["world-reprints","公开选区一"],
   ["world-supplement","公开选区二"],["world-follow","公开选区三"],["annual","首批四卷"],["checked","另六卷"],["follow","最后六卷"]];
 const results=show.filter(([k])=>w[k]).map(([k,l])=>{
   const v=w[k],amount=Math.min(100,v.n);
   const use=name=>{
    const raw=[...v.events[name].join("")];
    const group=(s,a=raw)=>a.filter(t=>s.includes(t));
    const looked=[...group("CDFH"),...group("ABEG")].slice(0,amount);
    const correct=group("A").length+group("BCD",looked).length,wrong=group("B").length-group("B",looked).length;
    return [num(correct),bad(wrong),num(group("BD",looked).length)];
   };
   return [k==="bind40"?"focus":"",l,num(v.n),num(v.kinds.score),...use("desk"),...use("gamma")];
 });
 const b=w.bind40.methods;
 return sheet("equal-work","手工复核　·　查同样多的条目","REVIEW   /   02",`
   <h2>如果两边都只检查 100 条</h2>
   <p class="lede">先看没有放的，再抽查已放的。两组内部都按相同的文件号、批注号排序。假设查过的位置都能改对。选择方式为页渡双栏自动和 Gamma 无提示。这里模拟复核上限，未测真人用时。</p>
   ${line(["材料","总量","可核","页渡准","偏","需改","对方准","偏","需改"],results,"dense compareStack")}
   <p class="caption">准、偏分别是查完后的精确数与已放偏差数。需改是这次检查中需要重选或补放的条数。其他可核项还没放。第六组只有 44 条，实际查 44 条。切换排序会改变结果，尤其是待办里混有大量未核项时。</p>
   <h3>愿意把 941 条都看完呢？</h3>
   <p>40 篇论文中，页渡需重选 ${q05(b.desk,"fixed")} 条，Gamma 需重选 ${q05(b.gamma,"fixed")} 条。页渡初始待办 ${q05(b.desk,"held")} 条，Gamma 为 ${q05(b.gamma,"held")} 条。<a href="#check-both">早期试验</a>使用 0.9.9，当时的重选数是 58。这里用 Desk 对应的双栏复测位置。</p>
   <p class="caption">中文手册、会议和年版只评原句，40 篇论文与公开选区看所有有参照的位置。不计分的条目仍占用检查次数。每种工具只保留已经写入的自动项，未查的待办不写入。旧意见是否适用、引用和回复能否保留均需另查。</p>`,
   "复核量保持一致　·　可在复核量试算页切换顺序和检查条数");
}
function longerTime05(){
 const f=field05,c=f.waitingCheck;
 if(!c||!f.editions||!f.annual)return absent05("edition-time","时间上限");
 const rows=[["cc00","首批"],["ec00","另六卷"]].flatMap(([id,l])=>{
    const q=c.trial[id];return ["pdfanno","pdfanno_plain"].map(t=>{
      const a=q.groups[t+"/printed"];
      return ["",l+" · "+(t==="pdfanno"?"建议":"无提示"),num(a.n),num(a.exact),num(a.off),num(a.defer),num(a.failed),num(a.overlap)];
    });
 });
 const show=[["首批",f.annual],["另六卷",f.editions]].flatMap(([l,g])=>["pdfanno","pdfanno_plain"].map(t=>{
   const u=g.groups.printed[t];
   return ["",l+" · "+(t==="pdfanno"?"建议":"无提示"),num(u.n),num(u.exact),num(u.wrong),num(u.defer),num(u.failed+u.invisible),num(u.near)];
 }));
 const elapsed=t=>num(Math.round(c.trial[t].elapsed));
 return sheet("edition-time","验证　·　时间上限","EDITION   /   10",`
   <h2>多等一会儿，效果会不同吗？</h2>
   <p class="lede">pdfanno 的建议需要时间。首批 12 对节选有 ${num(f.annual.failures.pdfanno||0)} 对没有按原条件跑完，另六卷的 18 对中有 ${num(f.editions.failures.pdfanno||0)} 对。以下保留全部原句，失败与查到了别处是两种结果。</p>
   <h3>原试验，每对至多 360 秒</h3>
   ${line(["配置","原句","精确","偏差","未放","失败等","重合"],show,"dense compareStack")}
   <h3>补看两对，每对至多 1,500 秒</h3>
   <p>按编号在两批的前八对中各选首个超时项。只重新运行这两对，仍用同一输入、程序、选项和评分方式，结果单列。首批 cc00 约 ${elapsed("cc00")} 秒，另六卷 ec00 约 ${elapsed("ec00")} 秒。</p>
   ${line(["配置","原句","精确","偏差","未放","失败等","重合"],rows,"dense compareStack")}
   <p class="caption">两行设置复用同一次运行。无提示指去掉建议复核的结果。重合要求同页字形 F1 至少 0.90，包含精确。失败等包括超时和没有可核坐标。不同工具会同时使用这台机器，秒数不作为速度排名。</p>
   <p class="caption">补测只说明延长等待对这两对材料的影响。没有把缺少结果的文档当成零命中来比较定位能力，也没有利用补测替换主试验中保存的失败。</p>`,
   "原计时上限与补测条件不同　·　同一次输出可用两种配置读回");
}

function deskWorker05(){
 const d=field05.deskNotes;
 if(!d||!field05.packets)return absent05("desk-worker","网页导出后再读入");
 const all={...field05.packets.notes,...d.notes};
 const rows=[["desk_zotero","Desk · 开"],["desk_standard","Desk · 关"],["cloner","Cloner 内容"],["align","Cloner 默认"],["gamma","Gamma 默认"],["maforn","maforn"]].map(([mode,label])=>{
    const x=all[mode];
    return [mode==="desk_zotero"?"focus":"",label,q05(x.pdf,"at"),q05(x.pdf,"complete"),
      ...["at","sameName","sameTags","sameQuote","complete","extra"].map(t=>q05(x.worker,t))];
 });
 const types=[["highlight","高亮"],["underline","下划线"],["note","便笺"],["text","文本框"],["image","图像选框"],["ink","笔迹"]];
 const check=(k,f)=>q05(d.byType["desk_"+k[0]][k[1]],f);
 const detail=types.map(([id,title])=>["",title,check(["zotero",id],"n"),...["standard","zotero"].flatMap(k=>["at","complete"].map(f=>check([k,id],f)))]);
 const u=all.desk_zotero.worker;
 return sheet("desk-worker","当前版　·　实际下载","DESK   /   01",`
  <h2>打开 PDF 有笔记，导回去还在吗？</h2>
  <p class="lede">把<a href="#plates-worker">同三本自制笔记</a>交给 Desk。浏览器离线选择两份文件，打开自动迁移，分别勾选和关闭 Zotero 专用字段。普通 PDF 里两种都有 ${q05(u,"n")} 条。用官方模块读回，差别就出现了。</p>
  ${line(["方式","PDF 位","含作者","读回位","署名","标签","引文","完整","额外"],rows,"dense compareStack")}
  <p class="caption">前两列查 PDF，第二列还要有相同笔记和普通署名。读回位要求页码、种类、位置一一对应，容差 2.5 磅，便笺按中心或左上角。额外是读回后未能配对的输出。其他工具沿用同一输入的原始结果。</p>
  <h3>关掉专用字段时，哪几类读不到？</h3>
  ${line(["类型","原件","关 · 同位","关 · 完整","开 · 同位","开 · 完整"],detail,"dense compareStack")}
  <p class="caption">完整还要求笔记、署名、标签和原先可读的引文一致。开时，颜色和标识相同的分别有 ${q05(u,"sameColor")}、${q05(u,"sameKey")} 条，不参与完整判定。1376 与 375 像素宽度的计数一致。三本使用同一生成方法。</p>
  <p class="caption">专用字段可能泄露署名和私人分类，默认不勾选。这里只查文件和读入模块，不推断桌面文库合并或同步。<a href="#zotero-public">另看上游原件的限制</a>。</p>`,
  "文件内容与导入结果分开核对　·　同一文件重复下载只计一次");
}

function deskOrigin05(){
 const {deskOriginals:a,deskRenewed:b,docWorker:o,freshGamma:d,printFresh:e}=field05;
 if(!a||!b||!o||!d||!e)return absent05("desk-origin","在实际样本上检查读回");
 const x=a.stages.external,w=x.desk_zotero;
 const detail=[["Desk · 开",w],["Desk · 关",x.desk_standard],["Cloner 内容",o.stages.external.cloner],
   ["Gamma 原测",o.stages.external.gamma],["Gamma 复测",d.stages.external.gamma]].map(([k,t])=>[k==="Desk · 开"?"focus":"",k,
   q05(t.pdf,"at"),q05(t.pdf,"complete"),...["at","complete","extra","fail"].map(i=>q05(t.worker,i))]);
 const pick=[["cover","加封面"],["reverse","倒序"],["inset","缩小"],["dual","双署名"],["evidence","删重页"]];
 const flat=(ds,other,book,fresh)=>pick.filter(([k])=>ds.stages[k]).map(([k,title])=>{
  const r=ds.stages[k].desk_zotero.worker,p=other.stages[k],y=fresh?.stages[k].gamma||p.gamma;
  const compare=t=>t.fail?"失败 "+q05(t,"fail"):q05(t,"at")+" / "+q05(t,"complete");
  return [k==="evidence"?"focus":"",book+" · "+title,q05(r,"n"),compare(r),q05(r,"extra"),compare(p.cloner.worker),q05(p.cloner.worker,"extra"),
        compare(y.worker),q05(y.worker,"extra")];
 });
 return sheet("desk-origin","当前版　·　阅读器原件","DESK   /   02",`
  <h2>原本就有三条不能导入</h2>
  <p class="lede">上游带注测试文件共四份。增加封面后，Desk 导出的 PDF 中，${q05(w.pdf,"at")} 条位置全部对上。官方模块在旧版能导入 ${q05(w.worker,"n")} 条，开启专用字段后完整读回 ${q05(w.worker,"complete")} 条。两条删除线和一个矩形在旧版也读不到。</p>
  ${line(["方法","PDF 位","含作者","导回位","完整","额外","失败"],detail,"dense compareStack")}
  <p class="caption">上游材料没有标签。仅有矩形的文件不显示开关，两种条件都用普通导出。Gamma 复测更换工作区，<a href="#gamma-recover">保留原始冲突</a>。额外指未配对的导入结果，失败按所涉条数计。</p>
  <h3>同位 / 完整，另列额外读回条数</h3>
  ${line(["自制场景","可核","Desk 开","额外","Cloner 内容","额外","Gamma","额外"],[...flat(a,o,"甲",d),...flat(b,e,"乙")],"dense compareStack")}
  <p class="caption">甲、乙各自重复使用原件。删重页中只有三分之一有唯一目标。甲组 Gamma 双署名用复测，甲组 Cloner 双署名运行失败，详见<a href="#zotero-edits">原对照</a>。完整指标与<a href="#desk-worker">前页</a>相同。Desk 结果来自当前网页追加复测。</p>`,
  "官方原件加封面　·　人工改版　·　未测试文库合并或同步");
}
