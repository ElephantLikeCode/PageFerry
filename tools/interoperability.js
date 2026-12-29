// No per-author or note strings are used in these comparisons.
const labelsIO={...confNames,pf099:"页渡 0.9.9",pf0paper:"图文版",pf0form:"整页版",pf0reader:"校对版",unique:"唯一相同页",
  align:"Cloner 默认",cloner:"Cloner 内容",reader:"页渡校对版",standard:"未勾选",zotero:"勾选 Zotero",gamma:"Gamma 默认",maforn:"maforn"};
const ioOrder=["pf099","pf0paper","pf0form","pf0reader","gamma","unique","align","cloner","maforn"];
const ioRows=(data,list,cols,k="pf0reader")=>list.filter(m=>data[m]).map(m=>[
  m===k?"focus":"",labelsIO[m],...cols.map(c=>q05(data[m],c))]);
function transferClean05(){
  const a=field05.morePaper,b=field05.library;
  if(![a,b].every(x=>x?.cleanFirst&&x?.cleanLater))return absent05("clean-letters","只在干净的正文上找字");
  const rows=k=>{
     const d={...k.cleanFirst.modes,...k.cleanLater.modes};
     return ioRows(d,ioOrder,["place","cleanPlace","literal","geometry","cleanFull","failed"],"pf0form");
  };
  const h=["缩版 / 自动","原口径","净页","逐字","几何","含署名","失败篇"];
  const one=a.glyphsFirst.methods.pf099,other=a.cleanFirst.modes.pf099;
  return sheet("clean-letters","页内缩放　·　原件与空白副本","ON PAPER   /   04",`
   <h2>批注里的字会干扰检查</h2>
   <p class="lede">有的阅读器把文本框里的字也当成正文。用带注原件找字，新组原版有 ${num(one.paperMinus)} 条从匹配变成未配对。先去掉批注再读原文，这个数变成 ${q05(other,"lost")}。以下沿用同一批导出件。</p>
   ${line(h,rows(a),"dense compareStack")}
   <p class="caption">新组 27 篇。净页允许几何或字形一致。逐字要求能读到的划线范围完全一致，其他标记用几何。几何只看原框按比例缩小后是否吻合，贴合文字重新画框也可能计不上。含署名还核对笔记正文和作者。</p>
   <h3>旧组 25 篇</h3>
   ${line(h,rows(b),"dense compareStack")}
   <p class="caption">只列首轮。唯一相同页在两组均找不到原样页面，产生 ${num(a.cleanFirst.modes.unique.empty+b.cleanFirst.modes.unique.empty)} 份空结果。补测仍在数据包中。两个标准都无法替读者判断作者原意。</p>`,
   "保持原成绩　·　净页是看过初次结果后的补查");
}
function authors05(){
 const a=field05.morePaper,b=field05.library;
 if(![a,b].every(x=>x?.fieldsFirst&&x?.fieldsLater))return absent05("authors","署名核对");
 const modes=x=>({...x.fieldsFirst.modes,pf0form:x.fieldsLater.modes.pf0form,pf0reader:x.fieldsLater.modes.pf0reader});
 const list=x=>{
   const d=modes(x);
   return ioOrder.filter(k=>d[k]).map(k=>{
     const y=d[k].unambiguous;
     return [k==="pf0reader"?"focus":"",labelsIO[k],...["n","authorSame","authorChanged","authorAdded","noteSame","differentLocks"].map(t=>q05(y,t))];
   });
 };
 const g=a.fieldsFirst.modes.gamma,v=b.fieldsFirst.modes.gamma;
 const head=["加封面","配对","原署名","被替换","被补名","留正文","锁有变"];
 return sheet("authors","读者笔记　·　元数据","BYLINE   /   01",`
   <h2>批注搬过去了，名字却换了</h2>
   <p class="lede">新组同位置、同类型且双方都唯一配到的 ${q05(g.onCommon,"n")} 条里，原署名和备注都保留的，页渡 0.9.9 有 ${q05(g.baseline,"preserved")} 条，Gamma 有 ${q05(g.onCommon,"preserved")} 条。Gamma 使用本地访客身份导出。</p>
   ${line(head,list(a),"dense compareStack")}
   <p class="caption">新组 ${num(a.fieldsFirst.counts.author)} 条有署名、${num(a.fieldsFirst.counts.note)} 条有非空备注。配对数是该工具自身不含歧义的结果。原署名、留正文只计原来非空且逐字保留的字段。锁有变包括只读、锁定和锁定内容三位。</p>
   <h3>旧组再查一次</h3>
   ${line(head,list(b),"dense compareStack")}
   <p class="caption">旧组 ${num(b.fieldsFirst.counts.author)} 条有署名、${num(b.fieldsFirst.counts.note)} 条有非空备注。Gamma 与页渡共同配到 ${num(v.onCommon.n)} 条。访客导出的署名规则不能代表所有安装方式。仅列初次运行。</p>`,
   "自动或默认导出　·　只核对字段，不能据此判断作者身份");
}
function policy05(){
 const a=field05.morePaper,b=field05.library;
 if(![a,b].every(x=>x?.form&&x?.policy&&x?.fieldsLater))return absent05("reader-edition","校对版复验");
 const table=(d,stage)=>{
   const res=[];
   for(const [k,n]of [["cover","加封面"],["inset","整页缩小"],["mixed","删除及重复"]]){
      const form=d.form.summary[k+"/"+stage],v=d.policy.summary[k+"/"+stage];
      res.push(["",n,q05(v,"keep"),q05(v,"old_full"),q05(form,"new_full"),q05(v,"new_full"),q05(v,"new_unmatched"),q05(v,"new_double"),q05(v,"new_failed")]);
   }return res;
 };
 const h=["测试","可搬","0.9.9","整页","校对","未配上","重页","失败篇"];
 const first=a.policy.summary["inset/raw"],diff=first.new_full-first.old_full;
 const info=d=>d.fieldsLater.modes.pf0reader.unambiguous;
 return sheet("reader-edition","校对版　·　同份原件再读","BYLINE   /   02",`
   <h2>限制显示属性后，能自动写回几条？</h2>
   <p class="lede">新组的 ${num(first.keep)} 条原生批注随正文缩小。校对版自动写回且保住位置、关系、内容与作者 ${q05(first,"new_full")} 条。对比 0.9.9，净变化 ${amount05(diff,0)} 条。</p>
   <h3>自动导出</h3>
   ${line(h,[["group","新组 27 篇"],...table(a,"raw"),["group","旧组 25 篇"],...table(b,"raw")],"dense compareStack")}
   <p class="caption">未配上包括所有没有对应对象的写出，重页列单列其中的重复页写入。失败按篇计。加封面后，校对版能唯一配对的标记共 ${num(info(a).n+info(b).n)} 条，显示标志逐位相同 ${num(info(a).sameFlags+info(b).sameFlags)} 条。</p>
   <h3>接受所有可用首选</h3>
   ${line(h,[["group","新组 27 篇"],...table(a,"suggested"),["group","旧组 25 篇"],...table(b,"suggested")],"dense compareStack")}
   <p class="caption">新版在这些材料已用于研究后才编写。结果用于检查是否退步，不能当作独立留出集。批注的打印选项和锁位是阅读器属性，不能阻止他人改写 PDF。</p>`,
   "校对版使用同一套输入　·　全选首选的结果仅作对照");
}
const ioApps=["reader","standard","zotero","gamma","align","cloner","unique","maforn"];
function ioTable(t){
 const rows=ioApps.map(k=>{
   const v=t[k],z=v.worker;
   return [k==="zotero"?"focus":"",labelsIO[k],q05(v.pdf,"at"),q05(z,"exported"),q05(z,"at"),q05(z,"sameName"),q05(z,"sameTags"),q05(z,"complete"),q05(z,"fail")];
 });
 return line(["工具","PDF 位","读回","同位","署名","标签","完整","失败"],rows,"dense compareStack");
}
function worker05(){
 const g=field05.docWorker?.stages;
 if(!g)return absent05("zotero-fields","Zotero 再导入");
 const data=g.cover,base=data.standard.worker,add=data.zotero.worker;
 const kinds=[["highlight","高亮"],["underline","下划线"],["note","便笺"],["text","文本框"],["image","区域"],["ink","手写"]];
 const typeRows=kinds.map(([k,n])=>["",n,q05(data.zotero.kinds[k],"n"),...["reader","standard","zotero","gamma","unique"].map(m=>q05(data[m].kinds[k],"complete"))]);
 return sheet("zotero-fields","交给另一个阅读器　·　导回 Zotero","ZOTERO   /   01",`
 <h2>在 PDF 里看得到，导入以后呢？</h2>
 <p class="lede">用 Zotero 文档模块在 12 页新文档上写了 96 条批注，插入封面再迁移。相同的页渡实验版，普通保存后可导入 ${q05(base,"exported")} 条，勾选专用字段后可导入 ${q05(add,"exported")} 条。其中完整保留 ${q05(add,"complete")} 条。</p>
 ${ioTable(data)}
 <p class="caption">PDF 位用另一解码器按类型、页和位置配对。读回是官方导入模块返回的条数，同位再核对几何。署名和标签只数原来非空且保留的条目，分母分别是 ${num(add.withName)} 和 ${num(add.withTags)}。失败按受影响条数计。</p>
 <h3>按原来的批注类型看完整率</h3>
 ${line(["类型","原件","校对版","未勾选","勾选后","Gamma","唯一页"],typeRows,"dense compareStack")}
 <p>完整要求位置、署名、标签顺序、笔记和原先能提取的引文都相符。原来留白也要保留。没勾选时缺专用字段，完整数可能很低，即使文字在 PDF 中清晰可见。</p>
 <p class="caption">同一份未带批注的目标文件，全自动选位。勾选需要本人同意。以空注释列表调用 importAnnotations，不改用户文库。脚本没有模拟桌面客户端的同步、合并和权限。</p>`,
 "文档模块 ce942b0　·　合成留出 96 条　·　不含开发用的 24 条");
}
function workerMore05(){
 const g=field05.docWorker?.stages;
 if(!g)return absent05("zotero-edits","重复页和作者差异");
 const h=["工具","倒序","缩小","分栏署名","唯一区","重页写入","封面同色"];
 const rows=ioApps.map(m=>[m==="zotero"?"focus":"",labelsIO[m],...["reverse","inset","dual","evidence"].map(k=>q05(g[k][m].worker,"complete")),
   q05(g.evidence[m].pdf,"repeat"),q05(g.cover[m].worker,"sameColor")]);
 const a=g.evidence.zotero.pdf,z=g.inset.zotero.worker;
 return sheet("zotero-edits","交给另一个阅读器　·　压力测试","ZOTERO   /   02",`
 <h2>同一组批注，换四种改动</h2>
 <p class="lede">内页缩小到原来的六分之五，勾选版完整保留 ${q05(z,"complete")} / 96。保留、删除、复制各 4 页时，仍有唯一去处的 32 条里，写到正确位置 ${num(a.at)} 条，重复页另有 ${num(a.repeat)} 条写入。</p>
 ${line(h,rows,"dense compareStack")}
 <p class="caption">前四列按导入后完整条数计。倒序和缩小也加封面。分栏署名保留普通 PDF 与 Zotero 不同的名字，有的专用署名明确留空，另一些则缺失。唯一区只算非删非重页。重页按输出 PDF 实际写入计。最后一列是主测试中原色值保留数。</p>
 <h3>保留信息也可能改变外观</h3>
 ${line(["加封面","对照页","正文同像","带注同像","署名有变","缺署名","补署名"],ioApps.map(k=>{
   const v=g.cover[k];return ["",labelsIO[k],...["pages","plain","all"].map(t=>q05(v.paint,t)),...["nameChanged","nameLost","nameAdded"].map(t=>q05(v.worker,t))];
 }),"dense compareStack")}
 <p class="caption">只比有对应的 12 张内页。按 72 dpi 再渲染，要求整页逐像素相同。笔迹样式、图标或透明度任一处不同都会失配。同位上按导入后的作者另计改名、留空或补名。</p>`,
 "多次复用同一份原件　·　不累加样本数或用像素相同推断可编辑性");
}
function workerPublic05(){
 const g=field05.docWorker?.stages.external;
 if(!g)return absent05("zotero-public","Zotero 自带测试");
 
 return sheet("zotero-public","交给另一个阅读器　·　上游样本","ZOTERO   /   03",`
 <h2>上游原件也有读不到的批注</h2>
 <p class="lede">官方测试库抽取规则覆盖 20 份 PDF，4 份原有批注，共 17 条。迁移前用同一个导入模块只能读回 14 条。两条删除线和一个没有专用标识的矩形不在可导入集合内。</p>
 ${ioTable(g)}
 <p class="caption">目标都增加一张封面，清掉原有批注。PDF 位置分母 17，导入同位与完整分母 14。原件有普通署名但没有专用署名，预期把原署名也交给 Zotero。原件没有标签，标签列为零。</p>
 <h3>两处署名是分开的</h3>
 <p>普通阅读器通常显示 PDF 的 /T。这里的导入模块专读 /Zotero:AuthorName。明确勾选后，页渡沿用专用字段，缺失时使用普通署名。原有标签可能包含私人分类，分享 PDF 前要先核对。</p>
 ${line(["工具","PDF 同位","笔记和署名","导入同位","导入完整","额外输出"],ioApps.map(m=>{
   const v=g[m];return ["",labelsIO[m],q05(v.pdf,"at"),q05(v.pdf,"complete"),q05(v.worker,"at"),q05(v.worker,"complete"),q05(v.worker,"extra")];
 }),"dense compareStack")}
 <p class="caption">样本是官方仓库的测试文件，无法代表普通文库。对同类唯一位置，以 2.5 磅为容差，便笺可用中心或左上角。缺失与偏移都使完整率降低。校对版与勾选功能的实验版分别运行。</p>`,
 "文档模块两份注释测试材料与桌面仓库 test 目录全部 PDF");
}

// Separate the new export from the frozen Reader and Zotero trials.
const afterLabels05={...labelsIO,print_standard:"排印版 · 关",print_zotero:"排印版 · 开",zotero:"旧扩展 · 开",standard:"旧扩展 · 关"};
const afterList05=["print_zotero","print_standard",...ioApps];
function printSeries05(){
 const a=field05.morePaper,b=field05.library;
 if(![a,b].every(x=>x?.policy&&x?.printed))return absent05("print-notes","排印版复查");
 const old=k=>k.policy.summary["inset/raw"],now=k=>k.printed.summary["inset/raw"];
 const ft=k=>k.printed.types["inset/raw"].FreeText;
 const types=(k,id)=>{
   const j=id+"/raw";
   const w=k.printed.summary[j],v=k.policy.summary[j],d=k.printed.types[j].FreeText;
   return [id==="inset"?"focus":"",({inset:"缩小正文",cover:"插入封面",mixed:"重复及删页"})[id],
    q05(w,"keep"),q05(w,"old_full"),q05(v,"new_full"),q05(w,"new_full"),
    num(d?.new_full||0)+" / "+num(d?.keep||0),q05(w,"new_unmatched"),q05(w,"new_double")];
 };
 const book=(k,tag)=>[["group",tag],...["inset","cover","mixed"].map(id=>types(k,id))];
 const gain=now(a).new_full+now(b).new_full-old(a).new_full-old(b).new_full;
 return sheet("print-notes","排印版　·　再验同一批笔记","TYPE   /   01",`
  <h2>字框缩小，字号也要跟着变</h2>
  <p class="lede">52 份带注 PDF 里，正文整体缩小时有 ${num(ft(a).keep+ft(b).keep)} 条自由文本框需要处理。在未改动输入和判据的情况下，新版与校对版之间的完整条数相差 ${amount05(gain,0)} 条。</p>
  ${line(["条件","有去处","0.9.9","校对版","排印版","其中字框","未配上","重页"],[...book(a,"新组 27 份"),...book(b,"旧组 25 份")],"dense compareStack")}
  <p class="caption">同一批标记反复使用。按原生种类、位置、父子关系、正文和署名核对。字框列是排印版的完整数与可搬数。未配上和误入重复页只列排印版，后者可能包含在前者中。这里没有人为全选。</p>
  <h3>怎样减少看错的风险</h3>
  <p>只在确认原页整体嵌入目标页、缩放关系唯一且没有转向时搬移。除了改变字框坐标，还要检查并换算再次编辑所用的默认字号。带引线、多义、隐藏或受限制的标记可能仍需人工处理。</p>
  <p class="caption">缩小实验中，排印版没有完成的运行共 ${num((now(a).new_failed||0)+(now(b).new_failed||0))} 篇。显示属性复查另在 146 组控制文件执行。这些文件已经用于开发，不能据此推断所有 PDF 的成功率。完整列也不要求像素相同。</p>`,
  "同原件、同一自动策略　·　后续开发复验，另列新文件");
}
function printWorker05(){
 const a=field05.printView?.stages,b=field05.docWorker?.stages;
 if(!a||!b)return absent05("print-repeat","排印版文档复查");
 const lookup=(phase,t)=>(a[phase][t]||b[phase][t]);
 const cross=[["cover","封面"],["reverse","倒序"],["inset","缩小"],["dual","双署名"],["evidence","重删页"],["external","上游"]];
 const n=t=>num(t.worker.complete);
 return sheet("print-repeat","排印版　·　导回与渲染","TYPE   /   02",`
  <h2>能导回，也要检查打开时的样子</h2>
  <p class="lede">同一份 96 条原件，缩小后从 ${n(b.inset.zotero)} 条完整读回到 ${n(a.inset.print_zotero)} 条。只加封面时，按 72 dpi 逐像素核对相同内页，旧扩展 ${num(b.cover.zotero.paint.all||0)} 页一致，排印版 ${num(a.cover.print_zotero.paint.all||0)} 页一致。</p>
  ${line(["应用",...cross.map(x=>x[1]),"重页多写","原样页"],afterList05.map(t=>{
    const e=lookup("evidence",t),v=lookup("cover",t);
    return [t==="print_zotero"?"focus":"",afterLabels05[t],...cross.map(([k])=>n(lookup(k,t))),q05(e.pdf,"repeat"),q05(v.paint,"all")];
  }),"dense compareStack")}
  <p class="caption">前六个结果是导入后位置、可见笔记、署名、标签和原来有的引文均一致的条数。前四列各 96 条，删重控制有 32 条唯一目标，上游样本有 14 条可读入。末两列按 PDF 数重页多写，以及加封面后 12 页中完全一致的页数。</p>
  <h3>开和关指什么？</h3>
  <p>另写 Zotero 专用字段需要本人勾选。关掉它仍可写普通 PDF 署名。一些便签即使位置正确，少了阅读器所认的作者字段也不会算完整。两种选项对批注位置的判断相同。</p>
  <p class="caption">旧扩展和排印版使用相同输入和官方读写代码。部分图标、高亮和下划线的静态外观经检查后保留。比较的是一款渲染器的输出，无法代表全部阅读器。</p>`,
  "原始输入复验　·　原样页不包括新增封面");
}
function printFresh05(){
 const d=field05.printFresh?.stages;
 if(!d)return absent05("print-other","另一份受控原件");
 const v=d.inset.print_zotero;
 return sheet("print-other","排印版　·　另一份受控原件","TYPE   /   03",`
  <h2>换一份字号和笔迹都不同的文件</h2>
  <p class="lede">新加 96 条批注，分布在 12 页。整体缩小后，排印版在 PDF 里对上 ${q05(v.pdf,"at")} 条，打开专用字段时完整导回 ${q05(v.worker,"complete")} 条。这里不借用前一份文件的结果。</p>
  ${line(["应用","PDF 位","导入位","完整","署名","标签","文字框","读入额外","失败"],afterList05.map(t=>{
     const z=d.inset[t],w=z.worker;
     return [t==="print_zotero"?"focus":"",afterLabels05[t],q05(z.pdf,"at"),q05(w,"at"),q05(w,"complete"),q05(w,"sameName"),q05(w,"sameTags"),q05(z.kinds.text||{},"complete"),q05(w,"extra"),q05(w,"fail")];
  }),"dense compareStack")}
  <p class="caption">PDF 位和导入位按类型、页面、几何位置配对。署名与标签列只对原本有值的 ${q05(v.worker,"withName")} 和 ${q05(v.worker,"withTags")} 条计数。文字框指 12 条中完整导入的数量。额外包括有偏差或无对应的导入。失败按涉及的条数计。</p>
  <h3>换封面、倒序及重页</h3>
  ${line(["应用","封面","原样页","倒序","原样页","删重后","重页多写"],afterList05.filter(t=>!["standard","print_standard","reader"].includes(t)).map(t=>["",afterLabels05[t],q05(d.cover[t].worker,"complete"),q05(d.cover[t].paint,"all"),q05(d.reverse[t].worker,"complete"),q05(d.reverse[t].paint,"all"),q05(d.evidence[t].worker,"complete"),q05(d.evidence[t].pdf,"repeat")]),"dense compareStack")}
  <p class="caption">沿用生成方法，换了字体、字号、位置、笔画与颜色。第二表的完整导入分母为 96、96 和 32，原样页各 12 页。生成样本与真实使用有距离。</p>`,
  "新文件　·　数据生成方式与原控制组相近，不能当成新读者");
}
function guideSight05(){
 const x=field05.guideSight;
 if(!x)return absent05("guide-sight","未核实选区复看");
 const title={...confNames,hypothesis:"Hypothesis",quote:"Hyp. 引文",gamma_plain:"Gamma 无提示",margin11:"MarginCarry JS",zotero:"PDF Update",pf099:"页渡 0.9.9",pf099_all:"页渡全选",gamma:"Gamma 默认",margin:"MarginCarry Mu",align:"Cloner 默认",cloner:"Cloner 内容",maforn:"maforn",pdfanno:"pdfanno",unique:"相同页复制"};
 const head=["模式","看似相同","范围偏差","内容变动","不同位置","不清楚","没放"];
 const list=(data,k)=>k.map(t=>[t==="pf099"?"focus":"",title[t]||t,...["same","bounds","changed","different","unclear","noPlace"].map(s=>q05(data[t],s))]);
 const methods=["pf099","gamma_plain","margin11","pf099_all","gamma","hypothesis","quote","zotero","margin","align","cloner","maforn","pdfanno","unique"];
 return sheet("guide-sight","中文手册　·　回看未核实项","MANUALS   /   04",`
  <h2>没有标准答案时，工具放到了哪里？</h2>
  <p class="lede">还剩 ${num(x.ungraded)} 条没有可用的参考位置。三种较保守的设置中，对所有已经给出位置的建议，再看一次原页和目标页。没放的单独计数。</p>
  ${line(head,list(x.complete,["pf099","gamma_plain","margin11"]),"dense compareStack")}
  <h3>每对文件最多抽四条，所有工具同题</h3>
  ${line(head,list(x.shared,methods),"dense compareStack")}
  <p class="caption">第二表每行 ${num(x.sharedN)} 条，完整 21 种模式在数据包中。两表合并相同建议后共有 ${num(x.checked)} 对位置，其中 ${num(x.visible)} 对能查看两边的字形。表间有重叠，不能相加。没放包括没有可用建议的情况。</p>
  <p class="caption">事后抽查，先看过总体计数。按固定散列打乱，同一模型只看局部选区与上下文，不显示工具名。内容变动可能仍是合适段落，重复文字也可能无法辨认。不可见的选区归入不清楚。没有第二名独立标注者。</p>`,
  "可见片段的判断　·　不补入主表的正确或错误数");
}

// Post-development replays and fresh controlled reprints are kept separate.
const plateLabels05={...afterLabels05,plain:"页渡 0.9.9",plate:"底图版",print:"排印版",plate_standard:"底图版 · 关",plate_zotero:"底图版 · 开"};
const plateOthers05=["plain","gamma","unique","align","cloner","maforn"];
const plateChart05=["plate","print",...plateOthers05];
const plateNote05=["plate_zotero","plate_standard","print_zotero","print_standard",...plateOthers05];
function platePair05(){
 const a=field05.morePaper,b=field05.library;
 if(![a,b].every(k=>k?.newVsPrint))return absent05("plates-pair","底图版复验");
 const change=k=>k.newVsPrint["inset/raw"];
 const one=(k,t)=>{
   const id=t+"/raw",z=k.plate.summary[id],x=k.newVsPrint[id];
   return [t==="inset"?"focus":"",({inset:"缩小正文",cover:"插入封面",mixed:"重复及删页"})[t],q05(z,"keep"),q05(x,"before"),q05(x,"now"),
     q05(x,"gain"),q05(x,"loss"),q05(z,"new_unmatched"),q05(z,"new_double"),q05(z,"new_skipped")];
 };
 const block=(k,l)=>[["group",l],...["inset","cover","mixed"].map(t=>one(k,t))];
 return sheet("plates-pair","底图版　·　核对每一条得失","IMAGE   /   01",`
   <h2>多搬过来的，是哪些笔记？</h2>
   <p class="lede">同样的 52 份带注 PDF 缩版后，对比底图版和排印版。前者新匹配 ${num(change(a).gain+change(b).gain)} 条，丢失原本能匹配的 ${num(change(a).loss+change(b).loss)} 条。分母按有唯一目标的原批注计算。</p>
   ${line(["条件","有去处","排印版","底图版","新增","失去","未配上","重页","失败"],[...block(a,"新组 27 份"),...block(b,"旧组 25 份")],"dense compareStack")}
   <p class="caption">同一条的种类、页码、几何、回复关系、正文和署名均要相符。未配上指已写出却未配上位置。重页指写到多份候选页的数量，可能与前者有交叉。失败按涉及的唯一目标数计。最后三列只看底图版。</p>
   <h3>底图版加了哪几道检查</h3>
   <p>先核对嵌页边界、绘制内容、缩放与页内坐标，再把原图和新图按两个尺寸渲染复查。某些原本被右页边裁掉的行尾，在缩放之后读得到了。允许这种差异仍要逐字核对原来可见的内容。</p>
   <p class="caption">两批都已观察过。缩版时分别有 ${num(change(a).better)} 和 ${num(change(b).better)} 份多留了笔记，${num(change(a).worse)} 和 ${num(change(b).worse)} 份变差。这里的复验只能回答相同输入下改了什么。新增的图表和三本笔记另列。</p>`,
   "真实批注　·　受控改版　·　只看自动选择，保留所有失败");
}
function plateClean05(){
 const d=field05.packets;
 if(!d)return absent05("plates-clean","图表缩放");
 const c=d.groups.clean,m=d.groups.mixed;
 const each=plateChart05.map(t=>{
   const u=c[t],r=m[t];
   return [t==="plate"?"focus":"",plateLabels05[t],q05(u,"complete"),q05(u,"at"),q05(u,"near"),q05(u,"extra"),
      q05(r,"complete"),q05(r,"extra"),q05(r,"otherPage"),num((u.fail||0)+(r.fail||0))];
 });
 return sheet("plates-clean","底图版　·　新图表","IMAGE   /   02",`
   <h2>图表缩放，线和框都要跟着动</h2>
   <p class="lede">加封面、打乱顺序，再把每张图原样放进大小不同的纸面。不提供页码提示。底图版自动匹配 ${q05(c.plate,"complete")} / 72 条。另三份里有 24 条有唯一去处，自动匹配 ${q05(m.plate,"complete")} 条。</p>
   ${line(["应用","完整","同位","放宽","多写","混合完整","多写","重页","失败"],each,"dense compareStack")}
   <p class="caption">同位要求页、类型和几何相符，各坐标误差至多 0.1 pt。完整另查署名、正文和显示标志。放宽只把限值改为 2.5 pt。多写是未配上严格位置的输出，可能包括重页。混合组保留两页、另两页各放两份、再删两页。末列为两组失败所占的目标数。</p>
   <h3>先不改图像编码</h3>
   ${line(["应用","直线","方框","手写","字框","字号","引线坐标","底页"],plateChart05.map(t=>{
     const z=c[t];
     return [t==="plate"?"focus":"",plateLabels05[t],...["Line","Square","Ink","FreeText"].map(k=>q05(d.byType[k][t],"complete")),
       q05(z,"sizeOK"),q05(z,"leaderOK"),q05(z,"samePaper")];
   }),"dense compareStack")}
   <p class="caption">上表四类各 18 条，字号和附加引线坐标只检查已配对的字框，生成器留下的引线坐标未必可见。底页按文件计，3 份中隐藏批注后渲染和目标完全一致的份数。无输出不计。未要求不同阅读器的外观相同。</p>`,
   "新输入　·　三个编码组的自制统计图　·　不含文字定位工具");
}
function plateRival05(){
 const d=field05.packets;
 if(!d)return absent05("plates-hard","反例与替换");
 const g=d.groups;
 const cells=(t,ks,c)=>ks.map(k=>q05(g[k][t],c));
 const risk=["double","variant","aside","alternate","unrelated","blank","cut","overlay"];
 return sheet("plates-hard","底图版　·　边界条件","IMAGE   /   03",`
   <h2>同一页出现两次，程序选了几次？</h2>
   <p class="lede">在另外 33 对文件里分别改变图像编码、页面边缘和副本数量。每种变化都重新生成三份不同的图表，合计 72 条原批注。先看有唯一去处的几组。</p>
   ${line(["应用","只加封面","整页相同","加题头","多写","转存图","多写","失败"],plateChart05.map(t=>[
     t==="plate"?"focus":"",plateLabels05[t],q05(g.cover[t],"complete"),q05(g.cover[t],"identical"),q05(g.added[t],"complete"),q05(g.added[t],"extra"),
     q05(g.reencode[t],"complete"),q05(g.reencode[t],"extra"),num(["cover","added","reencode"].reduce((s,k)=>s+g[k][t].fail,0))]),"dense compareStack")}
   <p class="caption">封面、题头、转存三列按完整匹配计。封面另核对加注后的 18 个内页，渲染为 72 dpi 逐像素比较。转存时 48 条所在页改用更低质量的 JPEG，另 24 条仍为无损图。失败按涉及条数计。</p>
   <h3>下面只数实际写出的批注</h3>
   ${line(["应用","双份","转存双份","加原图","转存加原","换图","全删","裁边","遮挡","失败"],plateChart05.map(t=>[
     t==="plate"?"focus":"",plateLabels05[t],...cells(t,risk,"exported"),num(risk.reduce((s,k)=>s+g[k][t].failure,0))]),"dense compareStack")}
   <p class="caption">前四列有两个去处，或把两个副本都缩放，或保留一张原图。换图和全删没有原图。裁边收去右侧 20%，遮挡用白块盖住局部。这两列没有唯一行为要求。失败按文件数计，空输出与失败都没有可计的写入。</p>`,
   "同一生成方法　·　每种变化三份　·　不按总分排名");
}
function plateWorker05(){
 const d=field05.packets;
 if(!d)return absent05("plates-worker","三本新笔记");
 const x=d.notes,v=x.plate_zotero.worker;
 return sheet("plates-worker","底图版　·　三本新笔记","IMAGE   /   04",`
   <h2>再换三本，检查读者能看到什么</h2>
   <p class="lede">这三份文件均在固定代码后生成。正文缩到原来的六分之五，再用 Zotero 官方文档模块读回。勾选额外字段的底图版完整返回 ${q05(v,"complete")} / ${q05(v,"n")} 条。</p>
   ${line(["应用","PDF 位","含署名","导回位","完整","署名","标签","引文","额外","失败"],plateNote05.map(t=>{
     const a=x[t],w=a.worker;
     return [t==="plate_zotero"?"focus":"",plateLabels05[t],q05(a.pdf,"at"),q05(a.pdf,"complete"),
       ...["at","complete","sameName","sameTags","sameQuote","extra","fail"].map(k=>q05(w,k))];
   }),"dense compareStack")}
   <p class="caption">前两列直接打开 PDF 看位置，再看正文和普通署名。其余列按实际导回计，核对位置、笔记、作者、标签和原有引文。三类原字段各有 ${q05(v,"withName")}、${q05(v,"withTags")}、${q05(v,"withQuote")} 条。额外指未配上位置的输出。失败按涉及条数计。</p>
   <h3>哪些情况仍应该先看一眼</h3>
   <p>有的原页上，一行字超出了纸边。缩版后读到更多字符，可能影响引文。两个候选页相同或太像，也可能需要先选页。自动化可以省去一部分操作，不能替读者决定哪一份原件更合适。</p>
   <p class="caption">开和关只改变是否额外写入阅读器专用署名和标签。这里没有检查文库同步、批注键、所有颜色和拖动编辑行为。三本共用一套版式生成方法，不能把 288 条都看作独立样本。</p>`,
   "自制输入　·　同一官方模块写入和读取　·　所有处理均在本机");
}

// Keep the two original HTTP outcomes, and the repeated requests, separate.
function workspace05(){
 const a=field05.docWorker,b=field05.freshGamma;
 if(!a||!b)return absent05("gamma-recover","Gamma 工作区复测");
 const flags=[["dual","两种署名，96 条"],["external","上游文件，17 条"]];
 const row=(t,x,name)=>{
   const v=x.stages[t].gamma;
   return ["",name,q05(v.books,"ok"),q05(v.books,"failed"),q05(v.pdf,"at"),q05(v.pdf,"complete"),q05(v.worker,"at"),q05(v.worker,"complete"),q05(v.worker,"extra")];
 };
 return sheet("gamma-recover","阅读器复测　·　工作区","ZOTERO   /   04",`
   <h2>换工作区，三次冲突都消失了</h2>
   <p class="lede">最初的九对文件交给同一个本机 Gamma 工作区，其中三次收到了 HTTP 409。它们有一个共同点，目标 PDF 在前面已经用过。换到独立工作区后，三次都得到正常响应。</p>
   ${line(["处理方式","有输出","失败","PDF 位","含署名","导回位","完整","额外"],flags.flatMap(([k,title])=>[
     ["group",title],row(k,a,"原工作区"),row(k,b,"分开重测")
   ]),"dense compareStack")}
   <p class="caption">前两列按文件数。后面按批注数。上游样本有 17 条原生 PDF 批注，其中 14 条迁移前可导入。复测行保留第一次已成功的文件，另外三份使用补测结果。前面各表保留第一次结果。</p>
   <h3>怎样重现</h3>
   <p>两种署名的文件和只加封面时使用了同一个目标。上游组的三份不同原件清掉批注后，也使用了字节完全一样的目标。每个新工作区里让目标只出现一次。沿用相同本机服务、输入、默认操作和回读器。</p>
   <p>只出现一次的目标没有遇到这个现象。前后工作区和时序都变了，这次复测不能单独证明服务器拒绝的原因。能正常输出和导回时保住作者、内容与标签，也要分别检查。</p>`,
 "补测　·　同一目标只使用一次　·　前一轮的失败仍保留在原表");
}
const extendedLabels05={...plateLabels05,pixelcopy:"像素完全相同",imagefit:"图像内容对齐",guard:"重页复核版",guard_zotero:"复核版 · 开",guard_standard:"复核版 · 关"};
function plateSimple05(){
 const d=field05.packets;
 if(!d?.groups?.clean?.guard||!d.groups.clean.imagefit)return absent05("plates-simple","简单方法对照");
 const g=d.groups,modes=["guard","plate","imagefit","pixelcopy","gamma","align","cloner"];
 const hits=(t,names,k)=>names.map(v=>q05(g[v][t],k));
 return sheet("plates-simple","额外对照　·　只对图像做匹配","IMAGE   /   05",`
   <h2>加了题头，简单方法反而更好</h2>
   <p class="lede">在同一批图上加两个简单对照。图像法核对解码后的图块和版面位置，再把坐标变换应用到批注上。新题头落在图像外时，它还能带回 ${q05(g.added.imagefit,"complete")} 条，复核版带回 ${q05(g.added.guard,"complete")} 条。</p>
   ${line(["方法","缩放","混合","封面","题头","转存","转存多写","失败"],modes.map(t=>[
     t==="imagefit"?"focus":"",extendedLabels05[t],...hits(t,["clean","mixed","cover","added","reencode"],"complete"),q05(g.reencode[t],"extra"),
      num(["clean","mixed","cover","added","reencode"].reduce((n,k)=>n+(g[k][t].failure||0),0))]),"dense compareStack")}
   <p class="caption">混合有 24 条目标，其余各 72 条。完整要核对位置、类型、显示标志、署名和正文。像素法寻找相同渲染的页面。像素和图像基线由本项目在初次实验后添加。末列数失败文件。</p>
   <h3>当旧图像在多个位置出现</h3>
   ${line(["方法","双份","转存双份","加原图","转存加原","裁边","遮挡","失败"],modes.map(t=>[
     t==="imagefit"?"focus":"",extendedLabels05[t],...hits(t,["double","variant","aside","alternate","cut","overlay"],"exported"),
     num(["double","variant","aside","alternate","cut","overlay"].reduce((n,k)=>n+(g[k][t].failure||0),0))]),"dense compareStack")}
   <p class="caption">这里只数实际写入的条数。前四种有两个可能的去处，保留的编码未必就是读者想用的版本。裁切和遮挡没有规定读者该选哪种处理。即使图块仍在文件里，它也可能被覆盖。</p>`,
 "回到相同图表　·　额外基线与后续版本都看过这套测试的设计");
}
function guardVersion05(){
 const a=field05.morePaper,b=field05.library,z=field05.guardQA;
 if(!a?.guardVsPlate||!b?.guardVsPlate||!z||!field05.packets?.notes.guard_zotero)return absent05("guard-new","重页复核");
 const rows=(obj,title)=>[["group",title],...["cover","mixed","inset"].map((t,i)=>{
     const k=t+"/raw",v=obj.guard.summary[k],x=obj.guardVsPlate[k];
     return [i===2?"focus":"",["加封面","重页和删页","正文缩小"][i],q05(v,"keep"),q05(x,"before"),q05(x,"now"),q05(x,"gain"),q05(x,"loss"),q05(v,"new_unmatched"),q05(v,"new_double"),q05(v,"new_skipped")];
 })];
 const d=field05.packets.notes;
 return sheet("guard-new","版本对照　·　重页复核","GUARD   /   01",`
   <h2>同一张纸也会有不同尺寸</h2>
   <p class="lede">一张原页与缩小后的副本同时出现，笔记该跟哪一份？复核版多查一遍嵌套页里的绘制指令、相同文字和图像资源。发现第二份时，请读者先选页。</p>
   ${line(["条件","有去处","底图版","复核版","新增","丢失","未配上","重页","失败"],[...rows(a,"新组 27 份"),...rows(b,"旧组 25 份")],"dense compareStack")}
   <p class="caption">用同样的 52 份带注文件改版，自动匹配须保留种类、位置、回复、笔记和作者。末三列只看复核版。未配上为已有输出却对不上位置的批注，和重页可能有交叉。失败按涉及的唯一目标数。不同方案都可能漏掉近似的重复页。</p>
   <h3>在三本笔记上再验一次</h3>
   ${line(["方法","PDF 同位","导入同位","导入完整","额外","失败"],["guard_zotero","guard_standard","plate_zotero","imagefit","pixelcopy","gamma","cloner"].map(t=>[
     t==="guard_zotero"?"focus":"",extendedLabels05[t],q05(d[t].pdf,"at"),...["at","complete","extra","fail"].map(k=>q05(d[t].worker,k))]),"dense compareStack")}
   <p class="caption">分母 288。开和关只影响阅读器专用字段。另复跑 146 份属性和外观检查，含 50 份显示标志组合。检查覆盖了固定组合，仍需在实际阅读器抽查。</p>`,
 "重页复核版对应 PageFerry-Guard.html　·　重复检查，不能累计样本");
}
function guardText05(){
 const q=field05.guardText;
 if(!q)return absent05("guard-repeat","文字导出复核");
 const domains=[["bind40","论文 40"],["remit","短标题"],["proceedings","会议修订"],["guides-cn","中文手册"],["reviews","公开评议"],["reviewneg","评议改版"]];
 const calc=(a,k)=>domains.reduce((n,[t])=>n+q.stats[t+"/"+a+"/all"][k],0);
 const summary=(mode,kind)=>domains.flatMap(([t,label])=>{
   const a=q.stats[t+"/"+mode+"/"+kind];
   if(!a)return [];
   return [["",label,q05(a,"n"),q05(a,"first"),q05(a,"now"),q05(a,"changed"),q05(a,"note"),q05(a,"oldFailed"),q05(a,"failed")]];
 });
 return sheet("guard-repeat","下载版　·　原有文字测试","GUARD   /   02",`
   <h2>早期的文字结果能复现吗？</h2>
   <p class="lede">用重页复核版重新处理前面 125 对文件。逐一对照 6,739 条原批注。和 0.9.9 相比，自动导出的落点有 ${num(calc("auto","changed"))} 条不同，全部接受建议时有 ${num(calc("all","changed"))} 条不同。</p>
   ${line(["自动导出","原批注","旧版准","新版准","换位置","备注变","旧失败","新失败"],summary("auto","all"),"dense compareStack")}
   <p class="caption">“准”要求有独立目标，页码与字形均相符。原批注包括没有可靠答案的选区，不能把准的数量除以总数当准确率。换位置含一边有输出而另一边没有，备注变指唯一输出且保留原评论这一条件的真假改变。失败按影响条数计。</p>
   <h3>把双方的第一建议全选</h3>
   ${line(["全选导出","原批注","旧版准","新版准","换位置","备注变","旧失败","新失败"],summary("all","all"),"dense compareStack")}
   <p class="caption">同时复核了建议列表，不看导出时首选有 ${num(calc("top","changed"))} 条位置变化。复验未检查所有字典键、颜色、显示与阅读体验，也没有重测旧报告里的每一种条件。</p>`,
 "重跑相同原件和改版　·　只为识别版本影响　·　保留之前每张表的原分母");
}

// Every paper selection gets the same fixed roster. Split URL evidence
// before looking at the outcomes. Include unscored placements explicitly.
const readingLabels05={pfguard:"重页复核版",pfplate:"底图版",pf099:"页渡 0.9.9",pfguard_all:"复核版全选",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",gamma_all:"Gamma 全选",margin:"MarginCarry · Mu",margin11:"MarginCarry · JS",zotero:"PDF Update",hypothesis:"Hypothesis",quote:"引文定位",cloner:"Cloner 内容",align:"Cloner 默认",maforn:"maforn",pdfanno:"pdfanno",unique:"唯一相同页"};
const readingMethods05=["pfguard","pf099","pfplate","gamma","gamma_plain","pfguard_all","gamma_all","unique","cloner","align","maforn","margin","margin11","zotero","hypothesis","quote","pdfanno"];
function humanSet05(){
 const a=field05.publicLabels,b=field05.publicExtra;
 if(!a||!b)return absent05("human-set","公开读者选区");
 const labels=["明确 · 首轮","明确 · 补测","推断 · 首轮","推断 · 补测"];
 const sides=["explicit","explicit","dated","dated"];
 return sheet("human-set","读者的原选区　·　取样","READ   /   01",`
   <h2>如果选句子的是原来的读者</h2>
   <p class="lede">从 ${sourceLink("https://web.hypothes.is/help/how-to-use-domain-level-search/","Hypothesis 公开标注")}中找指向 arXiv 论文 PDF 的记录。保留文字选择范围，重建带编号的高亮。没有使用评论内容，也没有获得读者在新版上的选择。</p>
   <h3>先固定两组各 24 篇</h3>
   <p>按创建时间取到 ${num(a.received)} 条，检索界面计 ${num(a.indexed)} 条。返回页不满，缺口不补推。能用的文字选项涉及 ${num(a.articles)} 篇。按不同引文数量由多到少取材，排除之前测试的论文。偏向有较多不同选区的文章。</p>
   ${line(["来路","候选","有新版","无可比版","下载缺失","首轮成功","补测成功"],["explicit","dated"].map((t,i)=>{
    const x=a.coverage[t];return ["",i?"按日期推断":"链接带版号",24,q05(x,"eligible"),num(24-x.eligible),q05(x,"download"),q05(x,"ok"),q05(b.coverage[t],"ok")];
   }),"dense compareStack")}
   <p class="caption">推断组在提交至少五天之后、下版提交之前有划线。记录时间不能证明当时看的是哪一版。选定后取最后列出的版本作目标。两份下载缺失分别是 HTTP 404 和超出每份 24 MiB 的上限，没有补样。</p>
   <h3>再检查哪几处可以独立计分</h3>
   ${line(["来源","记录","未还原","还原","原句","断词","无法核定"],[a,b,a,b].map((z,i)=>{
      const name=sides[i],t=z.coverage[name],v=z.breakdown[name];return ["",labels[i],q05(t,"attempted"),q05(t,"excluded"),q05(z.arms,name),...["printed","joined","unknown"].map(k=>q05(v,k))];
   }),"dense compareStack")}
   <p class="caption">查不到、重复、选区不完整或编码不可靠的旧划线不会进入测量。新旧两版中原句及前后各 32 个规范化字符都须唯一，选区还要能由坐标选回。断词只允许额外去掉行末短横。其余仍然交给各工具，结果另查。</p>`,
 "只留匿名编号与数值结果　·　没有分发论文、选中文字或个人账户资料");
}
function humanRows05(a,t,modes=readingMethods05){
 const base=a.locations[t],unknown=a.locations[t+"-unknown"];
 return modes.map(k=>{
   const m=base[k];
   return [k==="pfguard"?"focus":"",readingLabels05[k],q05(m,"exact"),q05(m,"wrong"),q05(m,"defer"),q05(m,"invisible"),q05(m,"failed"),q05(m,"near"),q05(unknown[k],"unknown")];
 });
}
const humanColumns05=["工具","精确","偏差","未放","无坐标","失败","重合","未核写入"];
function humanPaper05(dated=false){
 const a=field05.publicLabels,t=dated?"dated":"explicit",id=dated?"human-dated":"human-explicit";
 if(!a)return absent05(id,"匿名划线");
 const part=a.locations[t],u=a.locations[t+"-unknown"].pfguard,m=part.pfguard,g=part.gamma_plain;
 const label=dated?"按时间推断":"旧版链接明确";
 return sheet(id,"读者的原选区　·　"+label,dated?"READ   /   03":"READ   /   02",`
  <h2>${dated?"推断来源的结果单独看":"有版号，哪一种方法留下得更多？"}</h2>
  <p class="lede">${dated?"这三篇的旧版可能判断有误。":"八篇论文中，两篇没有可独立确认的目标。"}能核对的 ${num(m.n)} 条里，重页复核版自动写对 ${num(m.exact)} 条，偏差 ${num(m.wrong)} 条。Gamma 无提示写对 ${num(g.exact)} 条，偏差 ${num(g.wrong)} 条。</p>
  ${line(humanColumns05,humanRows05(a,t),"dense compareStack")}
  <p class="caption">前五列互斥。精确按同一页、同一组字形计。重合包括精确及同页字形 F1 不低于 0.90 的项目。最后一列只看另外 ${num(u.n)} 条无法核定的原选区，放置不能算对或错。定位器计返回的位置，未输出 PDF。无坐标指给出线索但无法还原位置。</p>
  <p class="caption">${dated?"最初未标版号的链接优先选有足够时间间隔、不同原句多的旧版。日期只供筛选，不输入迁移程序。":"Gamma 全选和页渡全选都不接受人工修改。无提示仅筛选已导出的无警示项。Hypothesis 和引文定位采用相同的 PDF 提取步骤，重新根据旧版坐标生成锚点，未直接传入公开记录的引文。"}每篇的选区数量不同，单个长文的影响可能较大。</p>`,
  "首轮　·　"+label+"　·　只对匿名重建的高亮负责");
}
function humanMore05(){
 const b=field05.publicExtra;
 if(!b)return absent05("human-extra","空字符补测");
 const show=["pfguard","gamma","gamma_plain","pfguard_all","hypothesis","zotero","margin"];
 const row=(tag,n)=>[["group",n+"　·　可核 "+num(b.locations[tag].pfguard.n)+" 条，无法核定 "+num(b.locations[tag+"-unknown"].pfguard.n)+" 条"],...humanRows05(b,tag,show)];
 return sheet("human-extra","读者的原选区　·　解析器补测","READ   /   04",`
   <h2>另外七篇，为什么起初没有成绩？</h2>
   <p class="lede">参考程序把空字符当分页标志。七对 PDF 中原本就含有这种字符，程序无法建立答案。改为逐页计数，保留原字符，拒绝跨空字符匹配。原有 176 条逐条核对一致，才在新目录处理七对原文件。</p>
   ${line(humanColumns05,[...row("explicit","四篇明确"),...row("dated","三篇推断")],"dense compareStack")}
   <p class="caption">补测共恢复 ${num(b.records)} 条选区。前五列互斥。重合包含精确。末列只统计无法核定的原选区中有多少得到位置。所有工具沿用同样的测试和回读程序，不强求工具把空字符以同一种方式解码。</p>
   <p class="caption">初次失败、原定选样和补测运行分别留档。数据包保留所有组合的逐条数值，表中只列部分。无法核定的位置另做隐藏工具名的目检，不回填精确数。</p>`,
   "补测　·　七对原定文章　·　没有新增文章或替换测试方法");
}
function humanSight05(){
 const a=field05.publicLabels?.sight,b=field05.publicExtra?.sight;
 if(!a||!b)return absent05("human-visual","选区目检");
 const rows=(v,t,h)=>[["group",h],...["pfguard","gamma_plain","gamma","hypothesis"].map(m=>{
    const y=v.scores[t][m];
    return [m==="pfguard"?"focus":"",readingLabels05[m],...["same","bounds","changed","different","unclear","none","absent"].map(k=>q05(y,k))];
 })];
 return sheet("human-visual","读者的原选区　·　探索性目检","READ   /   05",`
   <h2>答案不够确定的部分也要看</h2>
   <p class="lede">${num(a.anchors+b.anchors)} 处旧划线未能建立可靠目标。我把所有工具的提议按原选区与落点去重，混排 ${num(a.panels+b.panels)} 对小图。${num(a.visible+b.visible)} 对能画出两边的范围。看图时隐藏工具和得分。</p>
   ${line(["工具","相符","边界","改写","异处","不清","未放","缺失"],
    [...rows(a,"explicit","链接明确，首轮"),...rows(b,"explicit","链接明确，补测"),...rows(a,"dated","按日期推断，首轮"),...rows(b,"dated","按日期推断，补测")],"dense compareStack")}
   <p class="caption">相符指画面中的选区和语境相合。边界指有明显多划或少划，改写指同处内容有变，异处指正文或上下文不同。截断、看不清或找不到可视字形归入不清。缺失包括运行失败或无可用坐标。没有奖励不写入。</p>
   <p class="caption">看过总体数字的同一个模型完成了目检。没有独立真人复判，不判断读者原有的想法，也不把它当成正确率。</p>`,
  "不改变前表的任何目标标签　·　每个独立选区和提议组合只看一次");
}

// Start with the differences between tasks. Earlier chapters stay
// versioned, including when a later run gives better results.
// Compare matched source IDs within each document. No credit for
// both programs withholding an annotation that has no established target.
function pairBreakdown05(v,label){
 const x=v.events.desk.join(""),y=v.events.gamma.join("");
 const counts=[0,0,0,0],files=[0,0,0,0];
 let stage=0;
 for(const n of Object.values(v.papers)){
   let left=0,right=0,total=0;
   for(let i=stage;i<stage+n;i++){
     const known=c=>"ABCD".includes(c);
     if(known(x[i])!==known(y[i]))throw Error("reference mismatch");
     if(!known(x[i]))continue;
     const a=x[i]==="A",b=y[i]==="A";left+=Number(a);right+=Number(b);total++;
     counts[a?(b?0:1):(b?2:3)]++;
   }
   files[total===0?3:left>right?0:left===right?1:2]++;
   stage+=n;
 }
 if(stage!==v.n||counts[0]+counts[1]!==v.methods.desk.hit||counts[0]+counts[2]!==v.methods.gamma.hit
    ||counts.reduce((u,t)=>u+t)!==v.kinds.score)throw Error("total mismatch");
 return ["",label,...counts.map(n=>num(n)),...files.map(n=>num(n))];
}
function editionSummary05(){
 const f=field05;
 if(!f.guides||!f.bind40||!f.proceedings||!f.publicMore||!f.proofRepeat||!f.equalReview||!f.packets)
   return absent05("summary","本轮结论");
 const g=f.guides.group.original,c=f.proceedings.group.printed,h=f.bind40.groups.total;
 const b=f.publicMore,read={...b.locations.explicit,...f.proofRepeat.locations.explicit};
 const at=v=>num(v.exact)+" / "+bad(v.wrong??v.miss??(v.placed-v.exact));
 const lineOf=(code,title,x,id)=>["",'<a href="#'+code+'">'+title+'</a>',q05(x[id],"n"),at(x[id]),at(x.gamma_plain),at(x.gamma)];
 if(!f.deskNotes||!f.workload)return absent05("summary","本轮结论");
 const newest=(ref,id)=>{
   const w=f.workload[id],m=w.methods.desk;
   return {...ref,pfproof:{n:w.kinds.score,exact:m.hit,wrong:m.off}};
 };
 const n={...f.packets.notes,...f.deskNotes.notes},work=x=>q05(n[x].worker,"complete"),a={total:f.workload.bind40.kinds.score,fix:f.workload.bind40.methods.desk.fixed},y=f.equalReview.gamma;
 return sheet("summary","页渡实测　·　先看结论","PAGEFERRY   /   2026.12",`
   <h1>换版后，<span class="accent">哪条该留下<svg viewBox="0 0 248 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q61 1 136 7 T243 8 M38 14 Q116 9 193 14" fill="none" stroke="#d64a26" stroke-width="3.1" stroke-linecap="round"/></svg></span>？</h1>
   <p class="lede">中文手册里，页渡能替人多搬一些。换成真实读者划过的论文，Gamma 也有整组全对的时候。先分任务，再看精确落点和偏差各有多少。</p>
   <h3>自动导出　·　每格为「精确 / 偏差」</h3>
   ${line(["比较组","有答案","页渡","Gamma 无提示","Gamma 默认"],[
    lineOf("language-guide","中文手册",newest(g,"guides-cn"),"pfproof"),
    lineOf("proceedings","会议修订",newest(c,"proceedings"),"pfproof"),
    lineOf("trial-new","另取 40 篇",newest(h,"bind40"),"pfproof"),
    lineOf("read-fresh","读者新组",read,"pfproof")
   ],"compareStack")}
   <p class="caption">页渡取 Desk 对应的双栏版。前三行在真实改版上加模拟高亮，末行按公开选区还原。Gamma 0.5.7 无提示为剔除警示项。仅计位置可核实的部分，其余见<a href="#human-visual">目检</a>。未放和失败另列。</p>
   <p class="caption">精确要求一字不多、一字不少。<a href="#proceedings-width">会议组中</a> Gamma 默认的 103 条偏差全部只差一个可见字符，放宽到同页字形重合 F1 ≥ 90% 后，1,571 条全部达标。另看<a href="#language-guide">手册的定位器对照</a>，只找位置能有不同结果。</p>
   <h3>同一批选区，哪家多对了几处？</h3>
   ${line(["材料","都准","仅页渡","仅对方","都未准","页渡多","持平","对方多","无参照"],[
     pairBreakdown05(f.workload["guides-cn"],"中文手册"),
     pairBreakdown05(f.workload.proceedings,"会议修订"),
     pairBreakdown05(f.workload.bind40,"另取 40 篇"),
     pairBreakdown05(f.workload["world-follow"],"读者新组")
   ],"dense compareStack")}
   <p class="caption">对方为 Gamma 无提示。前四列按选区对照，未准含偏差和未放。后四列按文件对数，分别比较每一对中谁精确得更多。没有可核目标的文件另列。各批材料可能共享排版或原件。</p>
   <div class="chapters tight"><div><h3><a href="#equal-work">如果肯看完每一条</a></h3>
   <p>在上表 40 篇中，双方用正确位置补救后都能对上 ${q05(a,"total")} 条。页渡须重选 ${q05(a,"fix")} 条，Gamma 须重选 ${q05(y,"fix")} 条。这是带答案的模拟，未测实际工时。</p></div>
   <div><h3><a href="#desk-worker">如果还想保留署名和标签</a></h3>
   <p>三本自制笔记缩版后，按 Zotero 模块读回。页渡 Desk 勾选专用字段后完整 ${work("desk_zotero")} 条，关闭时 ${work("desk_standard")} 条，Cloner 内容对齐 ${work("cloner")} 条。只看位置有不同结论。</p></div></div>
   <p class="note"><a href="#which">选用建议</a>　<a href="#type-grid">页首改动</a>　<a href="#equal-work">复核量</a>　<a href="#issue-first">年版实测</a>　<a href="#issue-key">评分分歧</a>。各表列明版本。未收录私人文件。</p>`,
  "同一文件、相同规则、保留失败　·　项目自测　·　各组分开计数");
}
const marksNames05={...readingLabels05,pfletters:"连字初版",pfproof:"双栏校对版",pfproof_all:"双栏全选",pfletters_all:"连字全选"};
function typeGrid05(){
 const v=field05.typeGrid;
 if(!v)return absent05("type-grid","连字控制");
 const t=v.results;
 const methods=["pfproof","pfletters","pfguard","pf099","gamma_plain","gamma","hypothesis","zotero","margin","align","cloner","maforn"].filter(k=>t.clear[k]);
 const rows=methods.map(k=>[k==="pfproof"?"focus":"",marksNames05[k],...[["clear","exact"],["clear","wrong"],["change","exact"],["change","wrong"],["second","placed"],["removed","placed"],["twins","placed"]].map(([a,s])=>q05(t[a][k],s))]);
 return sheet("type-grid","排字与意义　·　自制反例","LETTERS   /   01",`
  <h2>只差一个字，笔记还适用吗？</h2>
  <p class="lede">每次挑一种排印连字，将 ff、fi、fl、ffi、ffl 与各自的单字形互换。PyMuPDF 和 ReportLab 分别做正反两个方向。每种条件共 20 次。</p>
  ${line(["位置或输出","原句准","原句偏","改后准","改后偏","次行","删页","重页"],rows,"dense compareStack")}
  <p class="caption">前两列共 80 条，文字不变，可能有连字变化。中间两列共 120 条，改了人群、编号、季节、单位、大小写或否定词。位置对上也不意味着应当自动写入。末三列各 20 条，只计给出位置的次数。“次行”是改写中的一小组。</p>
  <h3>先留下失败的版本</h3>
  <p>连字初版允许核对同一种英文连字，却会在第二行从春季改成冬季后写入 ${q05(t.second.pfletters,"placed")} 条。双栏校对版增加了页首三行的检查。${v.corrected?"在刚才那一组仍然写入 "+q05(t.second.pfproof,"placed")+" 条。":"此处等待复验。"} 只看页首不能保证发现更远的限制条件。</p>
  <p class="caption">原计划 ${num(v.checks)} 个运行单元，27 种设置，6,480 条结果。双栏校对版是看过反例后的补测。Hypothesis、PDF Update、MarginCarry 只计位置建议。没有要求它们判断笔记是否还适用。</p>`,
  "两种 PDF 生成器　·　四对文件　·　不能当成 240 份独立文档");
}
function furtherPaper05(){
 const v=field05.publicMore,z=field05.proofRepeat;
 if(!v||!z)return absent05("read-fresh","新一批读者选区");
 const x={...v.locations.explicit,...z.locations.explicit},u={...v.locations["explicit-unknown"],...z.locations["explicit-unknown"]};
 const methods=["pfletters","pfproof","pfguard","pf099","gamma_plain","gamma","pfproof_all","gamma_all","hypothesis","quote","zotero","margin","margin11","maforn","pdfanno","align","cloner","unique"];
 const rows=methods.map(k=>[k==="pfproof"?"focus":"",marksNames05[k],...["exact","wrong","defer","invisible","failed"].map(e=>q05(x[k],e)),q05(u[k],"placed")]);
 const c=v.coverage.explicit;
 return sheet("read-fresh","公开选区　·　新取版本号明确的文章","LETTERS   /   02",`
  <h2>再看此前没有用过的论文</h2>
  <p class="lede">在相同的公开记录里再取 37 篇，原链接均有版本号。107 条来源记录，${q05(c,"eligible")} 篇有后续版本。下载后得到 45 条，排除一条旧版无法唯一还原的。实际测 ${num(v.files)} 篇、${num(v.records)} 条。只有 ${q05(x.pfproof,"n")} 条能按同一规则核定去向。</p>
  ${line(["工具","精确","偏差","未放","无坐标","失败","未核放置"],rows,"dense compareStack")}
  <p class="caption">前五列互斥，末列只数剩余 ${q05(u.pfproof,"n")} 条中给出了多少位置。连字初版在下载前固定，双栏校对版根据合成反例修正，独立登记复查晚于首轮，沿用同一批文件。题头或页码有变化时，拒绝写入也会错失可用的位置。</p>
  <p class="caption">这 37 篇起初都在样本池中，各有至少两条不同引文。21 篇无后续版本，另有 1 篇超出文件限制。没有补换文章。只计算读者当初选中的一段，无法核实读者是否还会在新版做相同标记。</p>`,
  "复用公开索引　·　文章与旧组无交集　·　同一篇内的选择可能相关");
}
function letterProgress05(){
 const f=field05,acc=f.printCompare;
 if(!acc||!f.proofText||!f.publicMore||!f.proofRepeat)return absent05("print-delta","拆开变化");
 const tracks=[["world-reprints-explicit","链接 · 首轮"],["world-supplement-explicit","链接 · 补测"],["world-reprints-dated","推断 · 首轮"],["world-supplement-dated","推断 · 补测"],["last","链接 · 新选"]];
 const result=(name,mode,risk)=>{
    if(name!=="last"){
      const x=acc[name+"/"+mode+"/"+risk];
      return mode==="all"?{...x,gamma:x.gamma_all}:x;
    }
    const k=risk==="known"?"explicit":"explicit-unknown",d={...f.publicMore.locations[k],...f.proofRepeat.locations[k]},ret={};
    for(const t of ["pfproof","pfguard","pfletters","gamma","gamma_plain"])ret[t]=d[t+(mode==="auto"?"":"_all")];
    return ret;
 };
 const cell=x=>q05(x,"exact")+" / "+bad(x.wrong);
 const rows=tracks.map(([key,title])=>{
   const a=result(key,"auto","known"),r=result(key,"auto","unknown");
   return [key==="last"?"focus":"",title,q05(a.pfproof,"n"),...["pfguard","pfletters","pfproof","gamma_plain"].map(k=>cell(a[k])),q05(r.pfproof,"placed"),q05(r.gamma_plain,"placed")];
 });
 const full=tracks.map(([key,title])=>{
    const a=result(key,"all","known");
    return ["",title,q05(a.pfproof,"n"),cell(a.pfproof),q05(a.pfproof,"defer"),cell(a.gamma),q05(a.gamma,"defer")];
 });
 return sheet("print-delta","公开选区　·　逐次对照","LETTERS   /   03",`
  <h2>更愿意自动搬，就更好吗？</h2>
  <p class="lede">重页复核版之后，只放宽了五种连字和特定的脚注排版。看到第二行改写也被放行后，又收紧了检查。同一批文章、同一处目标，关键是哪些真的改善。</p>
  <h3>自动　·　「精确 / 偏差」</h3>
  ${line(["来源","可核","复核版","连字初版","双栏版","无提示","双栏未核","无提示未核"],rows,"dense compareStack")}
  <p class="caption">无提示指 Gamma。末两列各自在无法核定落点的选区里放了多少。初版和双栏版都看过首轮与补测，不能用这些组推算实战提升。新选 15 对使用独立文章。五行都采用同样的旧版选区重建方式。</p>
  <h3>全部同意可写首项　·　同样要算偏差</h3>
  ${line(["来源","可核","双栏版","未放","Gamma","未放"],full,"dense compareStack")}
  <p class="caption">双栏版在新选的 25 条上自动放对 20 条，另 5 条的第一建议能对上位置。它们涉及页码、公式编号、发表状态和日期变化。是否接受这几条，要看笔记本身。这里的全选没有人工纠错。</p>`,
  "页渡主程序和自测页使用同一份定位与导出代码　·　同意首项不修正错误");
}
function furtherSight05(){
 const {publicLabels:x,publicExtra:y,publicMore:z}=field05;
 if(!x?.sight||!y?.sight||!z?.sight)return absent05("read-check","读者选区再次核对");
 const v=z.sight,d=v.scores.explicit;
 const names=["pfletters","pfguard","gamma_plain","gamma","hypothesis","zotero","margin"];
 const rows=names.map(m=>[m==="pfletters"?"focus":"",marksNames05[m],...["same","bounds","changed","different","unclear","none","absent"].map(k=>q05(d[m],k))]);
 const first=[x.sight,y.sight];
 const tests=f=>["pfguard","gamma_plain","gamma","hypothesis"].map(m=>{
   const run=k=>f.reduce((n,w)=>n+(w.text[m]?.[k]||0),0);
   return ["",marksNames05[m],num(run("n")),num(run("same")),num(run("simple")-run("same")),num(run("mismatch")),num(run("uncertain"))];
 });
 return sheet("read-check","未核定的选区　·　看图后再对字符","LETTERS   /   04",`
  <h2>句子相同，也可能贴到了另一处</h2>
  <p class="lede">新选中有 ${num(v.anchors)} 条不够确定。按选区和落点去重后有 ${num(v.panels)} 对图，${num(v.visible)} 对能画出两边的字形，混排后由同一个模型再看一次。工具名不可见。</p>
  ${line(["新选","相符","边界","改写","异处","不清","未放","缺失"],rows,"dense compareStack")}
  <p class="caption">原计划有 27 种设置。双栏校对版新选的三类位置与连字初版逐条一致。目检沿用<a href="#human-visual">前面的口径</a>。同一模型之前见过部分总体成绩，没有第二位评阅人。</p>
  <h3>冻结目检标签，再核对几何位置中的文字</h3>
  ${line(["工具","已放","逐字同","简化同","不同","不详"],[["group","首轮与空字符补测"],...tests(first),["group","新选"],...tests([v])],"dense compareStack")}
  <p class="caption">简化同只计忽略空白或 Unicode 规范化后新增的对应。早期目检有 ${num(x.sight.cross+y.sight.cross)} 个跨页标记无法画成单页，保留为不清。字相同未必同一处，字不同也可能是恰好对上了修改的句子。两个核验互不改分。</p>`,
  "不把未核提议直接算对或算错　·　没有把不同工具的重复提议算多张图");
}
function proofAgain05(){
 const f=field05,p=f.proofText,q=f.printCompare;
 if(!p||!q)return absent05("proof-again","双栏校对回归");
 const domains=[["bind40","论文 40"],["proceedings","会议修订"],["guides-cn","中文手册"],["remit","短标题"],["reviews","评议正文"],["reviewneg","评议删重"]];
 const rows=mode=>domains.map(([t,title])=>{
    const any=p.stats[t+"/"+mode+"/all"],v=p.stats[t+"/"+mode+"/known"],u=p.stats[t+"/"+mode+"/unknown"];
    return ["",title,q05(any,"n"),num(v?.n||0),num(v?.first||0),num(v?.now||0),num(v?.errors||0),q05(any,"changed"),num(u?.placed||0),q05(any,"failed")];
 });
 const s=q["regression/auto/known"],t=q["regression/all/known"],before=s.pfguard,after=s.pfproof;
 return sheet("proof-again","双栏校对版　·　旧题复查","LETTERS   /   05",`
  <h2>把改进和代价同时留下</h2>
  <p class="lede">原 125 对材料共 6,739 条。沿用原始目标，自动精确从 ${num(before.exact)} 变为 ${num(after.exact)}，偏差从 ${q05(before,"wrong")} 变为 ${q05(after,"wrong")}。这只是相同输入的复查，不能当成新增样本。</p>
  ${line(["自动","总数","可核","原来准","双栏准","偏差","位置变","未核放","失败"],rows("auto"),"dense compareStack")}
  <p class="caption">原来用 0.9.9。可核包括能确定位置的改写，所以会议组这里多于仅核原句的表格。位置变含两边只有一方放置的情况。未核放单独列出缺少可靠目标的落点。评议正文与评议删重复用了材料。</p>
  <h3>如果把所有可写的第一建议都接受</h3>
  ${line(["全选","总数","可核","原来准","双栏准","偏差","位置变","未核放","失败"],rows("all"),"dense compareStack")}
  <p class="caption">全选后 ${q05(t.pfproof,"n")} 条可核位置，精确 ${q05(t.pfproof,"exact")} 条，偏差 ${q05(t.pfproof,"wrong")} 条。把所有能放的都写进去仍有风险。双栏版确认更多选择时也未做真实读者的耗时调查。</p>
  <p class="caption">共复查 147 对、7,261 条，含另外 18 对公开选区和 4 对排字样例。新选 15 对另跑。读回时记录了无法逐项对应的高亮标记，不把输出 PDF 的标记总数直接当作精确数。</p>`,
  "个别文档内有大量相关的划线　·　不从合计数推断人群正确率");
}
