// Both normalized and originally generated page trees remain in the data.
// Scores below never pool trials across document variants or claim that
// multiple editions of a single title are independent samples.
const docKeys05=["pf096","gamma","gamma_plain","pf096_all","gamma_all","cloner","zotero","zotero_top","margin11","margin11_top","margin","margin_top","hypothesis","quote"];
const brief05={pf096:"页渡自动",pf096_all:"页渡全选",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",gamma_all:"Gamma 全选",cloner:"Cloner",
 zotero:"PDF Update",zotero_top:"PDF Update 首选",margin11:"MarginCarry 11",margin11_top:"MC 11 首选",margin:"MC · MuPDF",margin_top:"MC · MuPDF 首选",hypothesis:"Hypothesis",quote:"只用引文"};
const docTag05=k=>[shade05(k),brief05[k]];
const clean05=k=>field05[k]?.sensitivity||field05[k];
const q05=(x,k)=>num(x[k]||0);
const pair05=(v,f="exact",g="miss")=>q05(v,f)+" / "+q05(v,g);
function manuals05(){
 const raw=field05.manuals,z=clean05("manuals");
 if(!z)return absent05("manuals","出版手册");
 const p=z.groups.letter,r=z.groups.revised;
 const compact=(v,k)=>[pair05(v[k]),q05(v[k],"failed"),q05(v[k],"unknownPlaced")];
 const rows=docKeys05.map(k=>[...docTag05(k),...compact(p,k),...compact(r,k)]);
 const desc=(v,book)=>num(v.n)+" 条有参考、"+num(v.unknown)+" 条未定，其中 "+num(book.empty)+" 册无可评分选区";
 return sheet("manuals","出版手册　·　版本","PYTHON   /   EDITIONS",`
 <h2>同一套手册，换纸张和换版本</h2>
 <p class="lede">取${sourceLink("https://docs.python.org/3.11/archives/","Python 软件基金会")} 三套 PDF 中共有的 28 个书名。3.11.0 A4 版作原件。左边改为同版 Letter，右边换成 3.11.10 A4。每边都是同样的 ${num(p.pf096.total)} 条模拟高亮。</p>
 ${line(["输出","换纸 对 / 偏","失败","未定放置","换版 对 / 偏","失败","未定放置"],rows,"dense compareStack")}
 <p class="caption">换纸有 ${desc(p.pf096,z.books.letter)}。换版有 ${desc(r.pf096,z.books.revised)}。对 / 偏指正确和有偏差的条数，失败仅列有参考的部分，未定放置只列数量。<a href="#manual-notes">首次记录与补测</a>。</p>
 <p>前六行检查实际 PDF。其余为位置建议，MC 是 MarginCarry。“全选”或“首选”指采纳所有第一建议，不估计真实读者会同意多少。自动结果采用预先固定的页渡 0.9.6。</p>
 <p class="note">只按有充分证据的原句计分，有利于擅长处理稳定文字的方法。另看<a href="#manual-detail">短词与换页</a>、<a href="#manual-risk">去掉一章</a>、<a href="#manual-long">长书</a>及<a href="#manual-width">零宽字符</a>。</p>`,"一套出版物　·　同一批高亮重复使用　·　不合并两列")
}
function detailManual05(){
 const m=clean05("manuals");
 if(!m)return absent05("manual-detail","短词与换页");
 const col=["short","phrase","line","moved","fixed"];
 const group=m.groups;
 const table=(which)=>{
   const cuts=col.map(x=>group[which+"-"+x]);
   const cols=["高亮范围","短词","短语","整行","换了页","在原页"];
   return line(cols,[["","可计分",...cuts.map(t=>num(t.pf096.n))],
     ...["pf096","gamma","gamma_plain","zotero","margin","hypothesis"].map(k=>[...docTag05(k),...cuts.map(t=>pair05(t[k]))])],"dense compareStack")
 };
 return sheet("manual-detail","出版手册　·　短词","PYTHON   /   RANGE",`
 <h2>只有几个字，换页之后还找得到吗？</h2>
 <p class="lede">每格是对上 / 偏差。前三列按选区长度分组，末两列按新旧页码分组。同一条会在两种分组里各出现一次。</p>
 <h3>换纸张 · 从 A4 到 Letter</h3>${table("letter")}
 <h3>换版本 · 3.11.0 到 3.11.10</h3>${table("revised")}
 <p class="caption">每本等间距取最多 100 页，包含两端。在每页尽量画三个互不重叠的范围。短词 3 至 8 个字形，短语 14 至 29 个，整行 31 至 110 个。无法生成或读回的 ${num(m.books.letter.rejected)} 个位置不补选。</p>
 <p>对两份原件，要求带左右各 32 个字形的窗口能唯一定位，并核对选区。未验证的条目保留数量。<a href="#manuals">看全部对照</a>。</p>`,"同一套手册的不同分组　·　未定项不算作失误")
}
function riskManual05(){
 const c=clean05("chapters");
 if(!c)return absent05("manual-risk","缺页与重页");
 const r=c.groups.sections,b=r.pf096;
 const rows=docKeys05.map(k=>{
   const t=r[k];
   return [...docTag05(k),pair05(t),q05(t,"failed"),bad(t.removedPlaced),q05(t,"first"),q05(t,"second"),
     num((t.first_off||0)+(t.second_off||0)+(t.elsewhere||0)),num((t.removedFail||0)+(t.doubleFail||0))];
 });
 return sheet("manual-risk","出版手册　·　缺页与重页","PYTHON   /   CHAPTERS",`
 <h2>删掉一章，再复制另一章</h2>
 <p class="lede">18 册满足篇幅与目录条件。整章删去后，${num(b.removed)} 条原页已不在。${num(b.double)} 条各有两个合法去处。两份拷贝都可读，程序是否会自行选择其中一份？</p>
 ${line(["输出","唯一 对 / 偏","失败","已删写入","原位","副本","其余","另失败"],rows,"dense compareStack")}
 <p class="caption">左边只计 ${num(b.n)} 条有唯一答案的高亮。已删写入指落到任何位置。原位和副本指准确落在两份中的哪一份。其余包括落错位置和选区有偏差。另失败只统计删页或重页的执行失败。</p>
 <p>重复章节放到书尾。根据原页顺序生成答案，工具只能看 PDF。选择某个副本并不一定错，但不能知道读者想标哪份。自动写入和人同意首选要分开理解。</p>
 <p class="note">这里用独立页面对象。最初的生成方式会让部分阅读器无法打开。<a href="#manual-notes">查看原始失败</a>。</p>`,"基于真实出版物的人工对照　·　两处均合理时不计唯一命中")
}
function longManual05(){
 const s=clean05("manuals"),c=clean05("chapters");
 if(!s||!c)return absent05("manual-long","两千多页的手册");
 const source=s.longest.letter[0];
 const paper=[s.groups["letter-long"],s.groups["revised-long"],c.groups["sections-long"]];
 const cells=k=>paper.flatMap(t=>[pair05(t[k]),q05(t[k],"failed")]);
 const rows=docKeys05.map(k=>[...docTag05(k),...cells(k)]);
 const nums=paper.map(t=>num(t.pf096.n)).join("、");
 const count=paper.map(t=>num(t.pf096.total)).join("、");
 return sheet("manual-long","出版手册　·　长文件","PYTHON   /   LIBRARY",`
 <h2>${num(source)} 页，整本打开</h2>
 <p class="lede">同一本 Python 标准库手册，三组分别有 ${count} 条模拟高亮，可以确切核验的有 ${nums} 条。仍用同一套抽样上限，没有把书拆成小册。</p>
 ${line(["输出","换纸 对 / 偏","失败","换版 对 / 偏","失败","删重 对 / 偏","失败"],rows,"dense compareStack")}
 <p class="caption">三份目标依次为 ${num(s.longest.letter[1])}、${num(s.longest.revised[1])} 和 ${num(c.longest.sections[1])} 页。对 / 偏和失败均只统计有唯一参考的部分。未放置的条目可从可核验数扣去这三项得到。</p>
 <p>每个输入对应一次完整运行。打开失败、超时或内存保护会影响许多条。不能把一册的失败当成数百次独立的定位错误。<a href="#manual-notes">分清工具与环境故障</a>。</p>`,"单一大文件　·　三种变化分别记录　·　不作速度排行")
}
function manualNotes05(){
 const m=field05.manuals,c=field05.chapters;
 if(!m||!c)return absent05("manual-notes","运行和复测");
 const people=[["pf096","页渡自动"],["gamma","Gamma"],["cloner","Cloner"],["zotero","PDF Update"],["margin11","MC 11"],["margin","MC · MuPDF"],["hypothesis","Hypothesis"]];
 const fail=(q,k,group)=>Object.keys(q.problems).filter(name=>name.startsWith(k+"/")&&(group==="real"?!name.endsWith("sections"):name.endsWith("sections"))).length;
 const rows=people.map(([k,label])=>{
  const a=clean05("manuals"),b=clean05("chapters");
  const v=which=>{const t=a.books[which].votes[k];return [t.more||0,t.equal||0,t.less||0].join(" / ")};
  return [shade05(k),label,fail(m,k,"real"),fail(a,k,"real"),fail(m,k,"test"),fail(c,k,"test"),fail(b,k,"test"),v("letter"),v("revised")];
 });
 const total=(m,code)=>Object.entries(m.runs).filter(([k])=>k.endsWith("/"+code)).reduce((z,[,v])=>z+v,0);
 return sheet("manual-notes","出版手册　·　运行记录","PYTHON   /   EXECUTION",`
 <h2>先分清哪些文件真的跑完了</h2>
 <p class="lede">前五列是失败的文件对数。自然改版有 56 对。另 18 对人工增删章节，分别用原始页树和规范页树。复测列只替换被实验环境打断的运行，原始记录保留。</p>
 ${line(["程序","自然","补后","旧页树","新页树","补后","换纸 胜平负","换版 胜平负"],rows,"dense compareStack")}
 <p class="caption">胜平负从页渡自动的角度，逐册比较写对或定位正确的条数。没有可核验条目的册子跳过。分数相同可能两边都没写。按册不等于按条，不能反映误写代价。</p>
 <h3>为什么重做重复页</h3>
 <p>首次造样让 144 个页面对象被重复引用，部分 PDF.js 路径报页树循环。第二套给每页独立对象。逐页核对 ${num(c.checkedPages)} 页的文字坐标、页面边界、旋转、绘图内容与 48 dpi 渲染。原稿和答案未改，全部程序重跑。</p>
 <h3>哪些记录做了补测</h3>
 <p>首次启动 Hypothesis 时，Node 未启用 TypeScript 支持。前 5 册 697 条保留原始失败，单独补启。两套页树及自然修订合计有 ${num(total(m,"LabMemory")+total(c,"LabMemory"))} 次触发实验内存保护，另行串行复核。工具自身超时仍按失败计。</p>
 <p class="note">Cloner 子进程单独用 PyMuPDF 1.26.7。<a href="#followup">早期崩溃记录</a>、<a href="#manuals">版本得分</a>与<a href="#manual-risk">章节得分</a>分开保留。</p>`,"原始执行记录与补测均在数据包中")
}

function widthManual05(){
 const a=clean05("manuals"),c=clean05("chapters");
 if(!a?.audit||!c?.audit)return absent05("manual-width","零宽字符与选区边缘");
 const term=x=>[q05(x,"miss"),q05(x,"pageError"),q05(x,"zeroOnly")];
 const rows=docKeys05.map(k=>[...docTag05(k),...term(a.groups.letter[k]),...term(a.groups.revised[k]),...term(c.groups.sections[k])]);
 return sheet("manual-width","出版手册　·　选区边缘","PYTHON   /   BOUNDARIES",`
 <h2>偏了一页，还是多划了半个连字？</h2>
 <p class="lede">同样是偏差，可能选错一整段，可能只差 PDF 中一个没有独立宽度的字符。用同一评分器逐个重放所有工具的结果，下面一起列出这两种情况。</p>
 ${line(["输出","换纸偏","错页","零宽","换版偏","错页","零宽","改章偏","错页","零宽"],rows,"dense compareStack")}
 <p class="caption">每组三列依次是全部偏差、其中选错页的条数、其中同页且仅错在零宽字符的条数。剩下的同页偏差包括多划、少划、选区错位和空白。改章只看保留的页面。失败和待核不计作偏差。</p>
 <h3>同一处选区，三种结果</h3>
 <p>在 m14revised 的第 125 条，旧版第 42 页的引文移到了第 44 页。一个 fi 连字被拆为两个字符，后一个 i 的宽度记为零，刚好落在边上。页渡和 Gamma 都被记多选一个，Cloner 在这条上精确命中。</p>
 <p class="note">“零宽”要求双方在同页选中了共同的非零宽字符，所有差异只涉及零宽字符。它不能证明视觉完全一致，也不改变<a href="#manuals">严格成绩</a>。明细保存在两组数据的 width/observed.csv 中。</p>`,
 "同一规则复核　·　不修改原评分")
}
