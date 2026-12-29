const latest="pf065";
const accent=k=>k==="pf066"||k==="pf066_order"||k==="pf063"?"ferry":"";
const shown=(k,x)=>[accent(k),tools[k]??k,...x];
const sumValues=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
function evidenceAgain(){
 const info=more.papers?.groups?.hold;
 if(!info)return waitPage("second","独立复测");
 const q=info.results;
 const keep=t=>["same","fragment","revised"].map(m=>num(t.strata[m]?.[1]));
 const names=[now,"pf063",latest,"gamma","gamma_plain","cloner","align","zotero","margin11","margin","pdfanno","hypothesis","pf065_all"];
 const tab=names.filter(k=>q[k]).map(k=>shown(k,[num(q[k].exact),bad(q[k].miss),num(q[k].n-q[k].exact-q[k].miss),...keep(q[k])]));
 const trial=q[latest],bench=q[now];
 const text=trial.strata;
 const ci=k=>q[k]?.comparison?.ci?.map(delta).join(" 到 ")||"—";
 return sheet("second","独立复测","16 FURTHER PAPERS",`
 <h2>换一批论文，复核量会变吗？</h2>
 <p class="lede">原先 48 篇中，页渡 0.5.8 自动放对了 ${pct(lookup("confirm",now).exact,lookup("confirm",now).n)}。这次按原顺序继续取 16 篇，同一版本放对 ${pct(bench.exact,bench.n)}。所有文件都计入，未用这组答案改动本组参测的软件。</p>
 <p>这次的 ${num(info.info.positive)} 条包括 ${num(text.same[0])} 条原句、${num(text.fragment[0])} 条片段和 ${num(text.revised[0])} 条改写。右侧三列分别列出各类对上的条数。</p>
 ${line(["方式","对上","偏差","其余","原句","片段","改写"],tab,"dense compareStack")}
 <p class="caption">其余含暂缓、工具未提供坐标、失败。Hypothesis 只测定位库。页渡“全选”将待核对的首选建议也写入，不能当成自动迁移。请在<a href="#compare" data-group="retest">完整对照</a>中查看所有模式。</p>
 <div class="chapters"><div><h3>哪些事可省去</h3><p>在原句和片段里，0.6.5 自动放对 ${num(text.same[1]+text.fragment[1])} / ${num(text.same[0]+text.fragment[0])} 条。改写是另一项任务，需要读者判断原意是否还成立。</p></div>
 <div><h3>差多少才算稳定</h3><p>按论文成对重抽 6,000 次，0.6.5 对 0.5.8 的严格命中率差值区间为 ${ci(now)} 个百分点，对 Gamma 无提示为 ${ci("gamma_plain")} 个百分点。区间取中间 95%。</p></div></div>
 <p class="caption">使用同一 arXivEdits 语料与程序构造的标记。16 篇是新的样本，不能代表所有文档。高亮由程序写入，后面的期刊实验另查审稿人选区。</p>`,
 "事先登记模式 · 分批报告，不合并排名")
}
const penTags=["pf058","pf062","pf063","pf066","gamma","cloner","align","exactmap","fixed","maforn","zotero","margin11"];
const penGuides=["pf066_order","pf063_order","pf062_guided","cloner_guided"];
function penTrial(){
 const u=more.inkfront||{},q=u.methods;
 if(!q?.pf063)return waitPage("pendigits","手写轨迹");
 const listing=tags=>tags.filter(k=>q[k]).map(k=>{
   const z=q[k];
   return shown(k,[num(z.position),bad(z.attempt-z.position),num(z.withheld),num(z.unavailable),
      z.plugin?"—":num(z.exact),z.plugin?"—":num(z.files)]);
 });
 const book=u.actions.pf066_order||u.actions.pf063_order;
 const id=q.pf066?"pf066":"pf063";
 const link=sourceLink("https://doi.org/10.24432/C5MG6K","UCI Pen Digits");
 return sheet("pendigits","手写轨迹","14 WRITERS   /   4,257 STROKES",`
 <h2>加一张封面，手写还在原处吗？</h2>
 <p class="lede">14 人写下的 3,498 个数字，合计 4,257 段落笔。每人一本 25 页的练习册，含文字页、图、底图相似的表格、扫描式图片和两张相同的横线纸。先做最简单的换版，只插入一页。</p>
 <div class="digitstrip" aria-label="样例中的一行笔迹">${sampleInk()}</div>
 ${line(["方式","位置对","偏差","暂缓","失败","连同原注","副本"],[...listing(penTags),["group","给出页码或由人确认连续页序"],...listing(penGuides)],"dense compareStack")}
 <p class="caption">一个数字是一条 Ink 批注。位置对要求页面、抬笔分段、每个点均符合。连同原注再核对批注正文、作者。副本按文件数计。PDF Update 与 MarginCarry 只考查坐标建议。未给出文件的工具不能获得原注保留的分数。</p>
 <div class="chapters"><div><h3>简单换版，Cloner 有优势</h3><p>自动配页后，它把 ${fmt(q.cloner.position)} 条放到了正确位置。对已确认顺序未变的整本练习册，机械顺延就能很有效。</p></div>
 <div><h3>相同底纸，由你认页</h3><p>${tools[id]} 自动迁对 ${fmt(q[id].exact)} 条。脚本按已知页序确认了 ${fmt(book.choices)} 次，才得到 ${fmt(q[id+"_order"].exact)} 条。此处确认次数不等于鼠标点击数。</p></div></div>
 <p class="caption">真实笔迹取自 ${link}，E. Alpaydin 与 F. Alimoglu，1996，${sourceLink("https://creativecommons.org/licenses/by/4.0/","CC BY 4.0")}。使用完整测试集，将轨迹缩放、排版、着色后转为 PDF 批注。练习册及编排由项目生成。</p>`,
 "按批注计 · 不是 3,498 份真实笔记")
}
function penChallenge(){
 const u=more.inkstress||{},q=u.methods;
 if(!q?.pf063)return waitPage("mixed","手写的反例");
 const neg=q.pf063.negative;
 const danger=k=>{
   const w=q[k],s=w.placed;
   return shown(k,[num(w.position),bad(w.attempt-w.position),num(w.withheld),bad(sumValues(s)),num(s.drop||0),num(s.double||0),num(s.changed||0),num(s.repeated||0)]);
 };
 const total=sumValues(neg);
 return sheet("mixed","手写的反例","WHAT IF THE PAGE MOVED?",`
 <h2>再把同一本练习册打乱</h2>
 <p class="lede">依然有 ${fmt(q.pf063.n)} 条手写。现在只有 ${fmt(q.pf063.known)} 条留在唯一、未改的底页上。其余 ${fmt(total)} 条，我们希望工具先停下来，让读者决定。</p>
 <p>在重排之前删去 ${num(neg.drop)} 条对应的底页，${num(neg.double)} 条所在的页复制一份，${num(neg.changed)} 条所在的页改了图或刻度。另有 ${num(neg.repeated)} 条画在两张无法仅凭底图区分的横线纸上。</p>
 ${line(["方式","放对","偏差","暂缓","风险合计","删页","复页","图变","同底"],[...penTags,"pf066_order"].filter(k=>q[k]).map(danger),"dense compareStack inkWide")}
 <p class="caption">前 3 列仅看应当放置的 ${fmt(q.pf063.known)} 条。风险合计只计另 ${fmt(total)} 条中给出落点的数量，右边 4 列逐类说明。同底或图变有时仍可使用，这里只说明未经确认就给出了位置。插件行按位置建议计。</p>
 <h3>为什么这里不能只加一个页码差</h3>
 <p>Cloner 按内容对齐，在唯一且未变的底页上，${fmt(q.cloner.position)} 条位置对，${fmt(q.cloner.attempt-q.cloner.position)} 条偏离。在另一侧又放置了 ${fmt(sumValues(q.cloner.placed))} 条。页渡 0.6.3 在这两处分别有 ${fmt(q.pf063.attempt-q.pf063.position)} 条偏差和 ${fmt(sumValues(q.pf063.placed))} 条风险放置。</p>
 <p>这里有重排证据，页渡没有提出整本顺延。即使工具曾正确判断一张横线纸，也不能由此断定两张底纸交换顺序后各属于哪页。</p>
 <p class="caption">两次都沿用相同笔迹。试验考查页面证据和笔迹几何，未测试识别手写文字、数学理解或套印在纸面上的墨迹。页面和笔迹全部由同一套脚本组合，未覆盖不同笔记软件的所有实现。</p>`,
 "页渡自动项 · 笔迹不按含义重新定位")
}
function sampleInk(){
 const paths=imgs.penPaths;
 if(!Array.isArray(paths))return "";
 return `<svg viewBox="0 0 630 66" role="img" aria-label="练习册第一页的十条原始笔画，按顺序排列"><path stroke="#bccac5" stroke-width="1" d="M0 12H630 M0 54H630"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.25">${paths.map((v,i)=>'<g transform="translate('+(i*63+8)+' 9)" stroke="'+(i===3||i===8?'#bc4525':'#224c5c')+'">'+v.map(p=>'<polyline points="'+p.map(([x,y])=>x+','+y).join(' ')+'"/>').join('')+'</g>').join("")}</g></svg>`;
}
function nativeAgain(){
 const records=side=>({...grades()[side]?.raw,...more[side]?.original});
 const a=records("readers"),b=records("reserve");
 const both=(k,n)=>a[k]&&b[k]?num(a[k][n]+b[k][n]):"—";
 const tags=["pf058","pf060","pf061","pf062","pf063","pf065","pf066","gamma","cloner","align","exactmap","cloner_guided","fixed","maforn"];
 const rows=tags.filter(k=>a[k]&&b[k]).map(k=>shown(k,[num(a[k].strict),num(b[k].strict),both(k,"provided"),both(k,"geometry"),both(k,"strict")]));
 const id=series("readers","cleandup"),id2=series("reserve","cleandup");
 const risks=["pf066","gamma","gamma_plain","cloner","align","exactmap"].filter(k=>id[k]&&id2[k]).map(k=>{
    const total=t=>id[k][t]+id2[k][t];
    return shown(k,[num(total("exact")),bad(total("miss")),num(total("absent")),num(total("fail")),bad(total("risk"))]);
 });
 return sheet("repeat","换种对齐方式","THE SAME 36 ORIGINAL FILES",`
 <h2>换一个设置，结果可以完全不同</h2>
 <p class="lede">36 份原件共 2,610 个对象。把 Cloner 配页设成自动，即可分别按内容、页面框或原坐标放置。三种方式都没给正确页码。表中的“指定页码”是单独的辅助对照。</p>
 ${line(["模式","首组严格","留出严格","写出对象","几何关系","合计严格"],rows,"dense compareStack")}
 <p class="caption">前两列分母为 1,172 与 1,438。后三列合并计数。几何关系统计正确页码、类型、坐标和关联，不要求正文或作者一致。写出是文件里出现的对象数量，可能包含多写或拆分。</p>
 <h3>如果底页不止加封面</h3>
 <p>另用编号版重排、删页、复页。页码唯一的 798 个对象才能判定放对或偏差。另外 1,812 个对象单独看风险放置。</p>
 ${line(["方式","完整","偏差","未写","失败","风险放置"],risks,"dense compareStack")}
 <p class="caption">这里合并同一任务两组结果，读者可在前面的分组表检查波动。文字是否对齐、回复关系是否完整，与页面图像有没有改变是不同问题。</p>`,
 "自动配页 · 对照设置全部保留")
}
function dualTrial(){
 const inputs=["readers","reserve"].flatMap(s=>["cleanfront","cleandup"].map(g=>more[s]?.render?.[g]));
 const view=inputs.map(r=>r?.checks);
 const tags=["self","pf060","pf061","pf062","pf063","pf065","pf066","cloner","align","gamma"];
 const rows=[];
 for(const k of tags){
   if(view.some(q=>!q?.[k]))continue;
   const sum=(e,v)=>view.reduce((n,q)=>n+(q[k][e]?.[v]||0),0);
   rows.push([accent(k),k==="self"?"原文件重复渲染":tools[k],num(view.reduce((n,q)=>n+q[k].files,0)),
       num(sum("pdfium","pages")),num(sum("mupdf","changed")),num(sum("pdfium","changed")),num(sum("pdfium","gt8"))]);
 }
 const same=[];
 for(const k of ["pf060","pf061","pf063","pf065","pf066","gamma","cloner","align"]){
   const parts=["readers","reserve"].map(s=>more[s]?.visual?.cleanfront?.[k]);
   if(!parts.every(Boolean))continue;
   const value=field=>num(parts.reduce((z,row)=>z+(row[field]||0),0));
   same.push(shown(k,["exact","recovered","lost","visual"].map(value)));
 }
 const links=[sourceLink("https://github.com/hypothesis/client/blob/1c9d82c8beed244d42cb2f685ae17fdf4824ad70/src/annotator/anchoring/pdf.ts","Hypothesis 定位函数"),sourceLink("https://www.zotero.org/support/kb/annotations_in_database","Zotero 批注存储说明")];
 return sheet("secondlook","两种独立读法","RENDERING AND TEXT RANGES",`
 <h2>坐标变了，看到的字也变了吗？</h2>
 <p class="lede">先重新读取编号版加封面的 PDF。保留页码、类型、正文、作者和关联要求，对可以核实的文字标记改用实际覆盖的字形。把两种读法都保留下来。</p>
 ${line(["模式","按坐标","改判为对","改判为偏差","按字形复核后"],same,"dense compareStack")}
 <p class="caption">只在能复原文字时改判。图形、空白选区和便签仍按原有几何要求检查。严格与复核两列均含非文字对象。</p>
 <h3>再关掉批注层，看底页</h3>
 <p>加封面和打乱各算一次，最多 72 份。各引擎分别比较目标和副本的像素。</p>
 ${line(["模式","文件","页次","MuPDF 差异页","PDFium 差异页","差异大于 8 的像素"],rows,"dense compareStack")}
 <p class="caption">MuPDF 用 0.68 倍，PDFium 用 1.25 倍。末列按 PDFium 像素各通道最大差值计。结果受渲染引擎、比例和字体取整影响，少量差异无法直接推断正文被改。失败或没有输出的文件不会计为相同。</p>
 <h3>补充定位对照</h3>
 <p>${links[0]} 仅作本机定位。两款 Zotero 插件接收由嵌入高亮转换的数据库位置，见${links[1]}。</p>`,
 "独立读取输出 · 同一份文件仅改评分方法")
}
