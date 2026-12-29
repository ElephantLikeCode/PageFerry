import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
// No private records, document text, filenames or annotations are inputs.
const preview=process.argv.includes("--preview");
const file=preview?"local/round05/ledger/preview.json":"docs/review05.json";
const read=f=>fs.readFileSync(f,"utf8");
const data=JSON.parse(read(file));
assert.equal(data.preview,preview);
const {panels,fields:f}=data.trials;
const group=(k,t)=>({...panels[k]?.groups?.[t]?.results,...panels[k]?.locator?.[t]?.results,...panels[k]?.later?.groups?.[t]?.results});
const labels={pfproof:"页渡双栏校对版",pfwordB:"断词实验 B",pf0paper:"图文实验版",pf098:"页渡 0.9.8",pf099:"页渡 0.9.9",pf083:"页渡 0.8.3",pfprobe:"页渡 段落实验版",pf096:"页渡 0.9.6",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",zotero:"PDF Update",margin:"MarginCarry · MuPDF",margin11:"MarginCarry · JS",hypothesis:"Hypothesis",cloner:"Cloner 内容对齐",unique:"唯一相同页",align:"Cloner 默认",maforn:"maforn"};
const options=[];
const add=(key,label,heading,hint,detail,type,views,extra={})=>{
 const object={key,label,heading,hint,detail,type,views,...extra};
 assert(views.every(z=>z.choices.length>0));
 for(const {choices}of views)for(const entry of choices){
    assert(entry.rows.length>=2&&entry.n>0);
    for(const row of entry.rows){
      assert(row.length===5&&row[0]?.length>0);
      const bins=row.slice(1);
      assert(bins.every(x=>Number.isInteger(x)&&x>=0));
      assert.equal(bins.reduce((a,b)=>a+b,0),entry.n);
    }
 }
 options.push(object);
};
const show=(key,t)=>labels[key.replace(/_all$/,"")].replace(/ 默认$/u,t?"":" 默认")+(t?" · 全选":"");
function texts(source,app,name="全部",kind="text"){
 const run=(key,msg,ks,review=false)=>{
   const n=source[app].n;
   const rows=ks.filter(k=>source[k]).map(k=>{
     const x=source[k],ok=x.exact||0,bad=x.miss||0,err=x.fail||x.failed||0;
     assert.equal(x.n,n);
     return [show(k,review),ok,bad,n-ok-bad-err,err];
   });
   return {key,msg,id:name,n,rows};
 };
 return [
   run("自动与默认","页渡勾选自动迁移，Gamma 默认导出。“无提示”只保留 Gamma 没有警示的项目。",[app,"gamma","gamma_plain",...(kind==="psf"?["cloner"]:[])]),
   run("全选首项","脚本分别同意每个系统列出的可写首选，不能代替真人判断。没写入不等于有误。",[app+"_all","gamma_all"],true),
   run("看定位工具","对照各款工具给出的位置，页渡取自动写入的落点，Gamma 取默认导出的落点。其他方法只计定位，不考核作者和导出。",[app,"gamma","hypothesis","zotero","margin","margin11"])
 ];
}
const merge=m=>m[0].map(({key,msg},i)=>({title:key,foot:msg,choices:m.map(w=>w[i])}));
const paper=group("horizon","hold");
if(paper.pf098){
 const sets=f.cohorts.horizon;
 add("papers","论文改了版","原来划下的那句话还在吗？","60 篇修订论文，59 篇有可核验选区。页码和覆盖的字都一致才算对。","round60","真实改稿 · 模拟高亮",merge([
  texts(paper,"pf098"),texts(sets.literal,"pf098","字面相同"),texts(sets.hyphen,"pf098","仅差行末短横"),texts(sets.altered,"pf098","其他变化")
 ]),{note:"分组用的是事先核实过的两版原文。实际迁移时工具看不到答案。横线也可能是词里本来的连字符，位置吻合仍须判断旧意见是否合适。"});
}
if(f.publicLabels){
 const rows=[];
 const index={pfproof:"双栏校对版",pfletters:"连字初版",pfproof_all:"双栏校对版 · 全选",pfletters_all:"连字初版 · 全选",pfguard:"重页复核版",pfplate:"底图版",pf099:"页渡 0.9.9",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",hypothesis:"Hypothesis",quote:"引文定位",margin:"MarginCarry · MuPDF",margin11:"MarginCarry · JS",zotero:"PDF Update",align:"Cloner 默认",cloner:"Cloner 内容",maforn:"maforn",pdfanno:"pdfanno",unique:"唯一相同页",pfguard_all:"重页复核版 · 全选",gamma_all:"Gamma · 全选"};
 for(const [data,prefix,series]of [[f.publicLabels,"","world-reprints"],[f.publicExtra,"补测 · ","world-supplement"],[f.publicMore,"新选 · ","world-follow"]])if(data){
   for(const [key,caption]of [["explicit","版本明确"],["dated","按日期推断"]]){
     if(!data.locations[key]?.pfguard?.n)continue;
     const x={...data.locations[key]};
     if(series==="world-follow")Object.assign(x,f.proofRepeat?.locations[key]);
     else if(f.printCompare){
       for(const k of ["pfproof","pfletters"])for(const suffix of ["","_all"]){
         const score=f.printCompare[series+"-"+key+"/"+(suffix?"all":"auto")+"/known"]?.[k];
         if(score)x[k+suffix]={...score,invisible:score.noGeom,failed:score.fail};
       }
     }
     const n=x.pfguard.n;
     const mode=(title,foot,methods)=>({key:title,msg:foot,id:prefix+caption,n,rows:methods.filter(m=>x[m]).map(t=>{
       const a=x[t];assert.equal(a.n,n);
       return [index[t],a.exact,a.wrong,a.defer+a.invisible,a.failed];
     })});
     rows.push([
      mode("自动与默认","只统计能独立核对落点的部分。未放含缺少坐标。页渡为自动选择。Gamma 默认和无提示来自同份输出，后者排除原程序提示要核对的项目。",["pfproof","gamma_plain","gamma","pfletters","pfguard","pf099","pfplate","align","cloner","maforn","unique"]),
      mode("全选首项","两边都同意所有可写的首选，再检查导出的 PDF。这一步没有人替工具纠错。",["pfproof_all","gamma_all","pfletters_all","pfguard_all"]),
      mode("对照定位器","页渡与 Gamma 分别取自动和默认导出的落点。其他工具只要求给出位置。Hypothesis 从匿名重建的 PDF 选区重新取锚点。",["pfproof","pfguard","gamma","hypothesis","quote","zotero","margin","margin11","pdfanno"])
     ]);
   }
 }
 add("readers","真实读者怎么划","读者曾经选过的原句，改版后去了哪？","按公开读者选过的范围，在旧论文里还原匿名高亮。两边各取 32 个字，能在两版中唯一核对才进入此图。允许仅差行末短横。","human-set","真实改稿 · 公开选区重建",merge(rows),{note:"版本明确指来源链接自带版号。其余只按日期推断，可能选错旧版。另列含空字符的七对补测和新选的十五对论文。双栏校对版是修正后的追加对照，算法调整接触过首轮和补测。无法判定的选区另做目检。"});
}
if(f.proceedings){
 const {group:base,counts:c,supplemental:v,split,width}=f.proceedings;
 const g={...base,extra:v.groups.extra,lexical:v.groups["editorial-lexical"],isolated:{...base.printed,...split.overall}};
 const options=[
    ["printed","可核原句"],["moved","原句换页"],["stationary","原句同页"],["arm-short","短词"],["arm-two","两行"],["arm-hyphen","行末横线"],["editorial","局部改写"],["lexical","措辞、数值或公式"],["extra","补核的原句"]
 ].filter(([key])=>g[key]?.pf099.n);
 const views=merge(options.map(([key,id])=>{
    const subset=Object.fromEntries(Object.entries(g[key]).map(([name,item])=>[name,{...item,miss:item.wrong}]));
    const rows=texts(subset,"pf099",id);
    if(g[key].pfwordB){
       const add=key2=>{
           const r=g[key][key2];
           return [show(key2,key2.endsWith("_all")),r.exact,r.wrong,r.n-r.exact-r.wrong-r.failed,r.failed];
       };
       rows[0].rows.splice(1,0,add("pfwordB"));
       rows[1].rows.splice(1,0,add("pfwordB_all"));
    }
    return rows;
 }));
 views[2].choices.splice(1,0,texts(Object.fromEntries(Object.entries(g.isolated)
     .map(([id,r])=>[id,{...r,miss:r.wrong}])),"pf099","原句分开复测")[2]);
 views[2].foot+="「分开复测」把一个中断的共享进程拆开重试，其他输入不变。";
 if(width){
   const choices=[["printed","可核原句"],["extra","补核的原句"],["editorial","局部改写"]].map(([k,id])=>{
     const block=width.glyphs[k],n=block.pf099.n;
     const rows=["pf099","pfwordB","gamma","gamma_plain","pf099_all","gamma_all","hypothesis","zotero","margin","margin11"].filter(m=>block[m]).map(m=>{
        const a=block[m],ok=a.overlap||0,bad=(a.placed||0)-ok,err=g[k][m].failed||0;
        return [show(m,m.endsWith("_all")),ok,bad,n-ok-bad-err,err];
     });
     return {id,n,rows};
   });
   const b=width.glyphs.printed.gamma;
   views.push({title:"重合 ≥90%",near:true,choices,foot:"同页，字形交集的两倍除以两组选区字数之和达到 90%。原句组里 Gamma 默认有 "+b.less+" 条少选一个可见字符，"+b.more+" 条多选一个。在这里会计入达到标准的选区。"});
 }
 add("conference","作者正式更正","论文改过，原句去了哪里？","32 篇论文都有两版公开 PDF。先看能逐字核对的 "+c.printed+" 条原句。也可切换到“重合 ≥90%”看宽松标准。","proceedings","作者更正 · 模拟高亮",views,{note:"原句组中，两种标准下的领先者不同。换页、同页和不同长度都是其中的子集。另有 "+c.editorial+" 条文本改动，只评位置，不推断含义。"+c.joined+" 条需额外处理断词，"+c.unknown+" 条起初没有可靠目标，补看原文后又确认 "+v.sizes.extra+" 条，仍有 "+v.sizes.unresolved+" 条未知。补核由模型辅助，不计入原句组。B 为实验版。"});
}

if(f.guides){
 const g=f.guides.group;
 const choices=[["original","全部"],["hasHan","含汉字"],["noHan","没汉字"],["arm-han","一个汉字"],["arm-number","数字"],["arm-short","短词"],["arm-phrase","短句"],["arm-line","整行"],["moved","换到别页"],["stationary","同页"],["printed","两侧 32 字"],["shorter","两侧 16 字"]];
 const views=merge(choices.filter(([k])=>g[k]?.pf099.n).map(([k,t])=>texts(Object.fromEntries(Object.entries(g[k]).map(([key,v])=>[key,{...v,miss:v.wrong}])),"pf099",t)));
 add("guides","中文软件手册","一个数字能不能单独搬过去？","13 对 KiCad 与 Debian 手册，995 条高亮在两版里都能精确核对。可切换到只看汉字、数字或换页的情况。","language-guide","真实改版 · 模拟高亮",views,{note:"全部 2,175 条里，1,072 条含汉字。手册里也有英文和菜单项。另有 27 条已改写，1,153 条起初找不到可靠参照，均不进入这里的 995 条。旧版下载失败的 1 对也记在详表里。"});
}
const kinds={Highlight:"高亮",Ink:"手写",Text:"便笺",Square:"方框和图像",FreeText:"文本框",Underline:"下划线",StrikeOut:"删除线",Squiggly:"波浪线",Stamp:"图章",Line:"直线",Caret:"插入符",Circle:"椭圆"};
function nativeChoice(x,z,accept,t="",extra=false,route=null,after=null,printed=null,plate=null,guard=null){
 const methods=accept?(extra?["pf099_all","pf0paper_all","gamma_all"]:["pf099_all","gamma_all","pf098_all"]):
       ["pf099",...(extra?["pf0paper"]:[]),"gamma","unique","cloner","align","maforn"];
 const n=t?x.types[t].keep:x.truth.keep;
 const rows=methods.map(kw=>{
    const m=x.methods[kw],value=t?x.types[t][kw+"_"+z]||0:m[z]||0;
    const fails=t?x.types[t][kw+"_skipped"]||0:m.skipped||0;
    return [show(kw,accept),value,0,n-value-fails,fails];
 });
 const mounted=[];
 for(const [item,edition]of [[route,'整页实验版'],[after,'校对版'],[printed,'排印版'],[plate,'底图版'],[guard,'重页复核版']])if(item){
   const route=item;
   const k=m=>t?route.type[t]?.["new_"+m]||0:route.summary["new_"+m]||0;
   const v=k(z),skipped=k("skipped");
   assert(n===(t?route.type[t].keep:route.summary.keep));
   const name=edition+(accept?" · 全选":"");
   rows.splice(1,0,[name,v,0,n-v-skipped,skipped]);
   mounted.unshift([name,k("double")]);
 }
 const duplicate=x.truth.double?methods.map(kw=>[show(kw,accept),t?x.types[t][kw+"_double"]||0:x.methods[kw].double||0]):null;
 if(duplicate)duplicate.splice(1,0,...mounted);
 return {n,id:t?kinds[t]||t:"全部",rows,duplicate};
}
const mountedChoice=(form,k,accept)=>{
 if(!form)return null;
 const name=k+"/"+(accept?"suggested":"raw");
 return {summary:form.summary[name],type:form.types[name]};
};
const modes=[["只看位置","place",false],["位置和正文","text",false],["再核对作者","full",false],["全选看位置","place",true],["全选含作者","full",true]];
const meaning=(accept,z)=>(accept?"各自接受所有可写的首选。":"页渡开自动，Gamma 默认导出。")+
  (z==="full"?"还要求批注正文和作者相符。外观另测。":z==="text"?"还要求批注正文相符，不核对作者。":"不核对正文或作者。")+
  "所有选项都要求种类、位置和回复关系符合。";
if(f.library){
 const v=f.library.variants;
 for(const [k,h,heading,sub,id]of [
  ["cover","只加了一页封面","加上封面，批注会跟着换页吗？","25 份公开 PDF 里的真实笔记。清除副本的原有批注，加一页新封面。每个原始对象都有唯一去处。","lib-sizes"],
  ["inset","正文整体缩小","纸没变，正文缩到八分之七","同一批文件，页数和页面大小不变，正文居中缩到 87.5%。用实际变换后的坐标或可核验的原文字形判定。","lib-kinds"],
  ["mixed","删页和复制页","该写到哪一份？","把有标记的页轮流保留、删掉或复制一份，再打乱页序。这里只给有唯一去处的对象计分。","lib-duplicates"]
 ]){
  const x=v[k],d=x.truth;
  const views=modes.map(([title,z,accept])=>{
   const choices=["",...Object.keys(x.types).sort()].filter(t=>!t||x.types[t]?.keep)
     .map(t=>nativeChoice(x,z,accept,t,false,mountedChoice(f.library.form,k,accept),mountedChoice(f.library.policy,k,accept),mountedChoice(f.library.printed,k,accept),mountedChoice(f.library.plate,k,accept),mountedChoice(f.library.guard,k,accept)));
   return {title,foot:meaning(accept,z),choices};
  });
  add(k,h,heading,sub,id,"真实笔记 · 模拟变版",views,{native:true,note:k==="mixed"?"有 "+d.drop+" 个对象的原页消失，另有 "+d.double+" 个对象各有两处可能的去向。重页写入按输出数计，同一条可能写两次。":"没配上可能来自没写入、位置偏差或身份字段缺失。个别文件没能运行完，相应的条数单列为失败。原外观是另一项独立检查。"});
 }
}
if(f.library?.sensitivity){
 const x=f.library.sensitivity.groups;
 const tiers=["cover","inset","mixed"],title=["封面","缩版","剪页和重页"];
 const views=[];
 for(const [field,name]of [["before","首轮位置"],["place","补测后位置"],["full","补测后再查作者"]]){
  const choices=tiers.map((k,i)=>{
    const g=f.library.variants[k];
    const n=g.truth.keep,methods=["pf099","gamma","unique","align","cloner","maforn"];
    const rows=methods.map(m=>{
      const first=g.methods[m],alt=x[k+"/"+m];
      const v=alt?alt[field]:(field==="full"?first.full:first.place)||0;
      const fail=alt&&field!=="before"&&!alt.failed?0:first.skipped||0;
      return [labels[m],v,0,n-v-fail,fail];
    });
    const duplicate=g.truth.double?methods.map(m=>[labels[m],field==="before"?g.methods[m].double||0:x[k+"/"+m]?.double||g.methods[m].double||0]):null;
    return {id:title[i],n,rows,duplicate};
  });
  views.push({title:name,foot:field==="before"?"首轮失败仍在分母内，其余方法保持原样。":"补测替换法仅作敏感性分析。唯一页修复空数组，Gamma 独立重开一次。两项都只重试首次失败的文件。",choices});
 }
 add("retry","对照修复后再比","简单复制能有多好？","25 份带真实批注的 PDF，用相同的输入比较修复前后。","writer-null","首次与补测 · 同份文件",views,{native:true,note:"唯一相同页是实验用的简单脚本，不是现成产品。它只认两边各出现一次的同页，适合加封面与严格换页。原始数据、补测数据均保留。"});
}
if(f.morePaper){
 const v=f.morePaper.variants;
 const views=modes.map(([title,z,accept])=>{
   const options=[];
   for(const [k,h]of [["cover","加封面"],["inset","缩小"],["mixed","乱序删页"]]){
      const x=v[k],one=nativeChoice(x,z,accept,"",true,mountedChoice(f.morePaper.form,k,accept),mountedChoice(f.morePaper.policy,k,accept),mountedChoice(f.morePaper.printed,k,accept),mountedChoice(f.morePaper.plate,k,accept),mountedChoice(f.morePaper.guard,k,accept));
      options.push({...one,id:h});
   }
   for(const k of ["FreeText","Square","Ink","Highlight"])if(v.cover.types[k]?.keep)
     options.push({...nativeChoice(v.cover,z,accept,k,true,mountedChoice(f.morePaper.form,"cover",accept),mountedChoice(f.morePaper.policy,"cover",accept),mountedChoice(f.morePaper.printed,"cover",accept),mountedChoice(f.morePaper.plate,"cover",accept),mountedChoice(f.morePaper.guard,"cover",accept)),id:"封面 · "+kinds[k]});
   return {title,foot:meaning(accept,z),choices:options};
 });
 add("sheets","再验一批真实笔记","手绘图和文本框能跟过去吗？","新抽 31 份 PDF，来自相同的四个公开库。"+v.cover.truth.books+" 份含批注并用于封面对照。图文版在抽样前固定。整页版在看过文件概况后、查看评分前固定。校对、排印、底图和重页复核四版属于后续复验。","paper-hold","新文件 · 相同来源",views,{native:true,note:"这里把手绘图作为 PDF 对象计数，一张图可能有许多笔迹。外观一致也不保证能在原编辑器里逐笔修改。重页另计写入，不算命中。"});
}
const zh=group("hanbook","reviews");
if(zh.pf083)add("hanbook","中文教材修订","标题里只画了一个字","同一本中文教材的多次修订。只检查能确定正确位置的条目。0.8.3 参考了这套材料，是开发回测。","titles","真实修订 · 模拟选区",merge([texts(zh,"pf083")]),{note:"中文标题和目录可能重复。另有 "+(zh.pf083.total-zh.pf083.n)+" 条无法核实去处，不在上表。不把同一教材的多版当成独立书目。"});
const manuals=f.manuals?.sensitivity;
if(manuals){
 const {letter,revised}=manuals.groups;
 add("manuals","出版手册换纸或换版","页码不同，还是原来的段落吗？","取 Python 官方文档的 28 个共同书名。旧版为 3.11.0 A4，对照同版 Letter 和 3.11.10 A4。两列使用同一批旧版高亮。","manuals","官方手册 · 模拟高亮",merge([texts(letter,"pf096","换纸张","psf"),texts(revised,"pf096","换版本","psf")]),{note:"只用有唯一参考位置的条目。另有 "+letter.pf096.unknown+" 条换纸张、"+revised.pf096.unknown+" 条换版本未定。采用统一复验口径，初始中断、补跑和超长册另列。"});
}
function editions05(v,key,label,title,hint,detail,note,primary,withAll,recognition,complete){
 if(!v)return;
 const terms={pfproof:"页渡 · 双栏",pfseries:"页渡 · 年版",pfpages:"页渡 · 续页",pfcounter:"页渡 · 页脚实验",...{
   gamma:"Gamma · 默认",gamma_plain:"Gamma · 无提示",quote:"Hypothesis · 仅引文",pdfanno:"pdfanno",align:"Cloner · 默认",cloner:"Cloner · 按内容",maforn:"maforn",margin11:"MarginCarry · JS",margin:"MarginCarry · MuPDF",zotero:"PDF Update",hypothesis:"Hypothesis"}};
 const name=t=>t.endsWith("_all")?terms[t.slice(0,-4)].replace(" · 默认","")+" 全选":terms[t];
 const keys=[["printed","全部"],...v.titles.map((s,i)=>["vol-"+i,"第 "+s.split("-")[0]+" 编"]),["on","同页"],["off","换页"],
    ["arm-digits","数字"],["arm-short","短词"],["arm-recurring","跨节重复"],["arm-near-change","相邻改写"]];
 const group=(title,methods,foot)=>({title,foot,states:["精确","偏差","未放","失败等"],
    choices:keys.filter(([k])=>v.groups[k]?.[methods[0]]?.n).map(([k,id])=>{
       const library=v.groups[k],n=library[methods[0]].n;
       const rows=methods.map(t=>{
          const r=library[t];assert.equal(r.n,n);
          return [name(t),r.exact,r.wrong,r.defer,r.failed+r.invisible];
       });
       return {id,n,rows,denom:"条可核原句"};
    })});
 const auto=group("自动与默认",primary,"页渡允许自动迁移。Gamma 无提示剔除默认导出中有警示的记录。失败等包括运行失败、未运行或没有可核查的范围。");
 const all=group("全选首项",withAll,"让双方同意可以写入的第一项。没有依照答案手动改正。不包含原选区被改写或没有明确目标的记录。");
 const view=group("看定位工具",recognition,"对照工具只查建议位置。保留页渡自动和 Gamma 默认的实际落点。"+(v.groups.printed.margin?"MarginCarry 两行使用不同的文字读取方式。":""));
 const views=[auto,all,view];
 if(complete){
   const d=f.referencesByBody.affected;
   const tools=primary.concat(["hypothesis","zotero","margin11"]);
   const choose=(id,replace)=>({id,n:v.groups.printed.pfproof.n,denom:"条可核原句",
     rows:tools.map(t=>{
       const g=v.groups.printed[t];
       return [name(t),replace?d[t].newExact:g.exact,replace?d[t].newOff:g.wrong,g.defer,g.failed+g.invisible];
     })});
   views.push({title:"换一种参照",foot:"旧 (k) 和新 (j) 对应同一座桥。若沿用段号，高亮会指向另一座桥。第二种口径只换一个参照位置。主表保留最初登记的段号评分。",choices:[choose("按段号",false),choose("按整段正文",true)]});
 }
 add(key,label,title,hint,detail,"真实年版 · 模拟高亮",views,{note});
}
editions05(f.annual,"books","页眉更新了日期","日期变了，还会跟着原句吗？","首批四卷，旧版与新版各取三个区段。只看能逐字核实的原句。","issue-first","开发时，页渡双栏版对上 790 条，明显落后于 Gamma 默认的 961 条。改规则后在原题上多放对了 154 条，不能作为独立验证。",["pfproof","pfcounter","gamma","gamma_plain","align","cloner","maforn"],["pfproof_all","pfcounter_all","gamma_all"],["pfproof","gamma","hypothesis","zotero","margin","margin11","pdfanno"]);
editions05(f.editions,"annual","换六卷再比较","少看 101 条，付出了什么代价？","每卷各有三对节选。这里的年版是第一次实验，双栏版与 Desk 判断相同。","issue-pair","年版比双栏多放对 102 条，又将 1 条原本正确的落点留给了读者。比 Gamma 默认只多对 11 条。删去第 47 编则两边合计打平。请切换不同卷，观察结果是否稳定。",["pfproof","pfseries","gamma","gamma_plain","align","cloner","maforn"],["pfproof_all","pfseries_all","gamma_all"],["pfseries","gamma","hypothesis","zotero","margin","margin11","pdfanno"]);
editions05(f.follow,"carry","段号还是原文","同一座桥换了段号，跟哪一个？","第三批为另外六卷。按段号评时，页渡自动有一处偏差。点“换一种参照”看按整段原文配对会怎样。","issue-key","续页实验版比双栏版多放对 30 条，又少放对 3 条。所有新增都来自第 33 编。没有达到预定的跨卷提升条件，所以默认试用保留双栏版。",["pfproof","pfseries","pfpages","gamma","gamma_plain"],["pfproof_all","pfseries_all","pfpages_all","gamma_all"],["pfpages","gamma","hypothesis","quote","zotero","margin11"],true);
if(f.bind40){
 const x=f.bind40;
 const later={...x.groups.total};
 if(f.printCompare){
   for(const [mode,key]of [["auto","pfproof"],["all","pfproof_all"]]){
      const b=f.printCompare["bind40/"+mode+"/known"].pfproof;
      later[key]={...b,miss:b.wrong};
   }
 }
 const sets=[texts(x.groups.total,"pf099","原版 0.9.9"),texts(x.groups.total,"pfprobe","段落实验版")];
 if(later.pfproof)sets.push(texts(later,"pfproof","双栏校对版"));
 add("more","再验一组新论文","换一批文章，能复现吗？","另取 40 篇修订论文，"+x.active+" 篇有可计分的选区。比较 0.9.9、段落实验版和之后的双栏校对版。","trial-new","原先留出 · 模拟高亮",merge(sets),{note:"段落实验版核对段落前的短标题与印刷行。双栏校对版看过这批材料，只能算复验。双栏版自动精确数与 0.9.9 一样。全选首项时多对 4 条，仍有 24 条偏差，另有 30 条没放。"});
}
if(f.equalReview){
 const q=f.equalReview;
 const views=[["只看待办和警示","flagged"],["双方逐条看","all"]].map(([title,z])=>{
    const flag=z==="flagged",a=q.pf099,b=q.gamma;
    const label=d=>(flag?d.flagged:d.total)+" 条中需重选 "+(flag?d.flagged_fix:d.fix)+" 条";
    return {title,foot:"页渡查看 "+label(a)+"，Gamma 查看 "+label(b)+"。按导出的精确位置和原笔记共同计分。",
      choices:[{id:"全部",n:a.total,rows:[a,b].map((d,i)=>[i?"Gamma":"页渡 0.9.9",d[z+"_exact"]||0,d[z+"_off"]||0,d[z+"_missing"]||0,0])}]};
 });
 if(f.workload){
    const group=f.workload.bind40,v=group.methods;
    const both=[v.desk,v.gamma],n=group.kinds.score;
    const nearest=(u,flagged)=>flagged?u.remaining:u.fixed;
    const latest=(flagged)=>{
      const phrase=u=>(flagged?u.held:n)+" 条中需重选 "+nearest(u,flagged)+" 条";
      return {title:flagged?"当前版看待办":"当前版全查",foot:"页渡查 "+phrase(v.desk)+"，Gamma 查 "+phrase(v.gamma)+"。用相同的参考位置模拟补救，只查落点。",
        choices:[{id:"全部",n,rows:both.map((u,j)=>[j?"Gamma":"页渡 Desk",n-(flagged?u.off:0),flagged?u.off:0,0,0])}]};
    };
    views[0].title="旧版看待办";views[1].title="旧版全查";
    views.unshift(latest(true),latest(false));
 }
 add("review","逐条核对要改多少","如果看完每条建议，还要改几处？","同一批 40 篇论文。先核实双方原始结果，再用参考选区模拟正确重选。没有可用建议也算重选。","equal-work","事后模拟 · 计条数",views,{note:"重选次数只衡量需要补救多少处。可能还要检查语义、作者、用色和链接。知道答案的脚本不能代表人的判断和耗时。"});
}
if(f.remit){
 const x=f.remit,views=[];
 for(const [axis,name]of [["conditional","适用对象变更"],["stable","适用对象不变"]]){
   const choices=[];
   for(const [style,id]of [["flat","保留排版"],["reflow","换行并重排"]]){
      const data=x.groups[style+"/"+axis],n=data.pf099.n;
      const rows=["pf099","pfprobe","gamma","gamma_plain"].map(k=>{
        const a=data[k],g=a.exact||0,b=a.miss||0,e=a.fail||0;
        return [labels[k],g,b,n-g-b-e,e];
      });
      choices.push({id,n,rows});
   }
   views.push({title:name,foot:"按落点计数。未放置可能有多种原因，不能据此推断工具读懂了标题。",choices});
 }
 add("roles","适用对象变了","“访客”换成“员工”之后","中英文自制样例。高亮原句完全没变，适用人群、版本、年份或地点由前面的短标题限定。四份原件分别派生两种排版。","trial-roles","自制场景 · 不评语义",views,{note:"如果旧笔记只适用于原来的那一组人，即使位置完全正确，也可能更希望手动确认。另看“适用对象不变”，防止仅靠多留待办显得稳妥。"});
}
if(f.docWorker){
 const source=f.docWorker.stages;
 const q=Object.fromEntries(Object.entries(source).map(([k,row])=>[k,{...row,...f.printView?.stages?.[k],...f.deskOriginals?.stages[k]}]));
 const includeDesk=v=>Object.fromEntries(Object.entries(v).map(([k,t])=>[k,{...t,...f.deskRenewed?.stages[k]}]));
 const io=[...(f.deskOriginals&&f.deskRenewed?[["desk_zotero","页渡 Desk · 开"],["desk_standard","页渡 Desk · 关"]]:[]),...(f.printView?[["print_zotero","排印版 · 开"],["print_standard","排印版 · 关"]]:[]),["zotero","旧扩展 · 开"],["standard","旧扩展 · 关"],["reader","页渡校对版"],["gamma","Gamma 默认"],["unique","唯一相同页"],["align","Cloner 默认"],["cloner","Cloner 内容对齐"],["maforn","maforn"]];
 const labels=[["cover","加封面"],["inset","整体缩小"],["reverse","倒序"],["dual","两种署名"],["evidence","删页和重页"],["external","官方测试 PDF"]];
 const assemble=(q,labels)=>[["导入后完整","worker","complete","要对上类型、位置、署名、笔记、标签和原先能提取的引文。"],
              ["导入后同位","worker","at","导入模块返回同一类型和位置。这里不核对署名和标签。"],
              ["PDF 里同位","pdf","at","直接从导出的 PDF 读回，按类型、页码和几何位置一对一匹配。"],
              ["PDF 里含作者","pdf","complete","在 PDF 同位的基础上，要求常规作者和笔记正文也不变。"]].map(([title,unit,col,foot])=>({
    title,foot:foot+" 官方测试文件有 17 条原批注，其中 14 条在迁移前可被导入模块识别。",
    choices:labels.map(([k,id])=>{
       const n=q[k].zotero[unit].n;
       const visible=f.freshGamma&&["external","dual"].includes(k)&&q[k].gamma===f.docWorker.stages[k].gamma?[...io,["gamma_again","Gamma 复测"]]:io;
       const rows=visible.map(([m,label])=>{
          const v=(m==="gamma_again"?f.freshGamma.stages[k].gamma:q[k][m])[unit];assert.equal(v.n,n);
          return [label,v[col],0,n-v[col]-(v.fail||0),v.fail||0];
       });
       return {id,n,rows,duplicate:k==="evidence"?io.map(([m,t])=>[t,q[k][m][unit].repeat]):null};
    })
 }));
 add("worker","Zotero 导回去","笔记和署名还能一起读到吗？","用官方文档模块读回 PDF。前五种改动复用同一份自制文件的 96 条批注。另放入 4 份上游带注测试文件。","desk-origin","本机模块 · 导入前后",assemble(q,labels),{native:true,note:"开和关指是否勾选 Zotero 专用署名和标签。上游一份原件没有适用字段，两次均未显示开关。Gamma 复测只重做返回 409 的三个文件，分开工作区后再和原本成功的文件合计。额外字段由用户确认。结果不覆盖文库同步、版本合并和编辑体验。"});
 if(f.printFresh&&f.printView){
   const v=assemble(includeDesk(f.printFresh.stages),[["inset","整体缩小"],["cover","加封面"],["reverse","倒序"],["evidence","删页和重页"]]);
   for(const x of v)x.foot=x.foot.split(" 官方测试文件")[0];
   add("zoom","缩小后再导回","换字号、笔迹和版心，能留下多少？","第二份控制文件同样有 12 页、96 条批注，沿用生成方法，替换字体、位置、笔画和颜色。各个改动使用同一份原件。","print-other","新输入 · 自动写回",v,{native:true,note:"开和关指是否勾选 Zotero 专用字段。这里只验程序写出的批注和导回字段，无法说明文库同步或日常编辑体验。"});
 }
}
if(f.packets){
 const d=f.packets,packetValues={...d.notes,...f.deskNotes?.notes};
 const name={...labels,desk_zotero:"页渡 Desk · 开",desk_standard:"页渡 Desk · 关",guard:"重页复核版",guard_standard:"复核版 · 关",guard_zotero:"复核版 · 开",pixelcopy:"像素完全相同",imagefit:"图像内容对齐",plain:"页渡 0.9.9",plate:"底图版",print:"排印版",gamma:"Gamma 默认",unique:"唯一相同页",align:"Cloner 默认",cloner:"Cloner 内容",maforn:"maforn",
  print_standard:"排印版 · 关",print_zotero:"排印版 · 开",plate_standard:"底图版 · 关",plate_zotero:"底图版 · 开"};
 const others=["plain","gamma","unique","align","cloner","maforn"];
 const chart=["guard","plate","print",...others,"pixelcopy","imagefit"].filter(t=>d.groups.clean[t]);
 const units=["desk_zotero","desk_standard","guard_zotero","guard_standard","plate_zotero","plate_standard","print_zotero","print_standard",...others,"pixelcopy","imagefit"].filter(t=>packetValues[t]);
 const normal=(k,n,o,c)=>[name[k],o[c],0,n-o[c]-(o.fail||0),o.fail||0];
 const views=[["连同备注和署名","complete","坐标误差不超过 0.1 pt，正文、作者和显示标志也必须相同。"],
  ["只查位置","at","逐个顶点核对。误差上限 0.1 pt。"],
  ["放宽位置","near","每个坐标的容差放宽到 2.5 pt。单独匹配，仍要求同页同类。"]]
  .map(([title,col,foot])=>({title,foot,choices:[["clean","整体缩放"],["mixed","重页和删页"],["cover","只加封面"],["added","加题头"],["reencode","图像转存"]].map(([k,id])=>{
    const x=d.groups[k],n=x.plate.target;
    const rows=chart.map(t=>normal(t,n,x[t],col));
    return {n,id,rows,outside:chart.map(t=>[name[t],x[t].exported-x[t][col==="near"?"near":"at"]])};
  })}));
 add("charts","只有底图的图表","缩放图表，也能对准笔迹吗？","用不同随机数另画三种编码的统计图。每组 18 页，每页有一条直线、一枚方框、一条手写和一个文本框。重删页后只有 24 条去向唯一。","plates-clean","自制图表 · 自动导出",views,{native:true,note:"每个场景各用一组新文件。转存时 48 条所在页降低 JPEG 质量，24 条所在页仍为无损图。像素和图像是额外编写的两种基线。图像法遇到加题头有优势，在双份或遮挡时也可能照写，详见完整实测。"});
 const wb=[["导回后完整","worker","complete","同位置，且读到相同署名、正文、标签和原先可读的引文。"],
   ["导回后同位","worker","at","按 Zotero 官方模块读回的种类、页码和几何位置计数。"],
   ["PDF 里含作者","pdf","complete","直接打开输出的 PDF，核对种类、位置、正文和普通 PDF 作者。"],
   ["PDF 里同位","pdf","at","不要求正文和署名，只查 PDF 里的位置和类型。"]].map(([title,key,c,foot])=>{
     const n=d.notes.plate_zotero[key].n;
     return {title,foot,choices:[{id:"全部",n,rows:units.map(t=>normal(t,n,packetValues[t][key],c)),outside:units.map(t=>[name[t],packetValues[t][key].extra])}]};
   });
 add("notebooks","再验三本笔记","多换几份笔记，缩小后还能导回吗？","同样三本自制笔记，各 12 页、96 条，变换位置、字体和笔迹。Desk 直接用网页导出，按普通 PDF 和 Zotero 导入模块各读一次。界面宽度变成 375 像素，计数相同。","desk-worker","同一组输入 · 追加复测",wb,{native:true,note:"开和关表示额外写入 Zotero 专用署名和标签的选择。每个版本都只计自动选择。上游模块的读回结果不能代表所有版本的桌面软件。"});
}
if(f.typeGrid){
 const d=f.typeGrid.results;
 const names={pfguard:"重页复核版",pfletters:"连字初版",pfproof:"双栏校对版",pf099:"页渡 0.9.9",gamma:"Gamma 默认",gamma_plain:"Gamma 无提示",zotero:"PDF Update",margin:"MarginCarry · MuPDF",hypothesis:"Hypothesis",cloner:"Cloner 内容",maforn:"maforn",align:"Cloner 默认"};
 const tools=["pfproof","pfletters","pfguard","gamma_plain","gamma","pf099","hypothesis","zotero","margin","cloner","align","maforn"].filter(k=>d.clear[k]);
 const view=(title,options,foot,missing=false)=>{
   const choices=options.map(([k,id])=>{
     const n=d[k].gamma.n;
     return {id,n,denom:missing?"条无唯一去处的样例":"条可核位置的样例",rows:tools.map(name=>{
       const a=d[k][name],fail=a.failed;
       return [names[name],a.exact,missing?a.placed:a.wrong,n-a.exact-(missing?a.placed:a.wrong)-fail,fail];
     })};
   });
   return {title,choices,foot,...(missing?{states:["精确","放置","未放","失败"],noTarget:true}:{})};
 };
 const views=[
   view("只改排印",[["clear","全部"],["literal","保持字形"],["title","仅标题"],["phrase","仅正文"],["both","两处都改"]],"五种印刷连字，分别由两种工具写 PDF，正反方向各测一次。字形变化不涉及大小写、单位或否定词。"),
   view("文字也改了",[["change","全部"],["number","编号"],["audience","人群"],["second","页首第二行"],["unit","单位"],["caps","大小写"],["negative","否定词"]],"这组有标准位置，但笔记未必仍适用。精确只说明位置，不能把未放都算成错误。若希望改写先核对，应看未放多少。"),
   view("没有唯一去处",[["none","全部"],["removed","删页"],["twins","重复页"]],"移除或多了一张相同页面时，任何未经处理的选择都需要复核。未放不代表算法理解了删除或重复。",true)
 ];
 add("type","页首改了几个字","正文一样，就能直接搬吗？","同一套自制样本包含保持原文、改标题、改正文、删页和重页。观察不同方法鼓励自动写入还是先留给人。","type-grid","自制样例 · 位置与判断",views,{note:"页渡统计自动迁移。Gamma 另列去掉警告后的结果。另一些工具只输出位置建议，放置不表示应用会直接导出。双栏校对版根据这组样例修正过，另见新论文验证。"});
}
if(f.publicLabels?.sight&&f.publicExtra?.sight){
 const choices=[];
 const names={pfguard:"重页复核版",pfletters:"连字初版",gamma_plain:"Gamma 无提示",gamma:"Gamma 默认",pf099:"页渡 0.9.9",hypothesis:"Hypothesis",zotero:"PDF Update",margin:"MarginCarry · MuPDF",cloner:"Cloner 内容",align:"Cloner 默认",maforn:"maforn"};
 const sets=[[f.publicLabels,""],[f.publicExtra,"补测 · "],[f.publicMore,"新选 · "]];
 for(const [v,prefix]of sets)for(const [arm,title]of [["explicit","版本明确"],["dated","按日期推断"]]){
   const q=v?.sight?.scores?.[arm];
   if(!q)continue;
   const n=v.locations[arm+"-unknown"].pfguard.n;
   const rows=Object.entries(names).filter(([k])=>q[k]).map(([k,label])=>{
     const a=q[k],like=a.same||0,off=(a.bounds||0)+(a.changed||0)+(a.different||0);
     return [label,like,off,a.none||0,(a.absent||0)+(a.unclear||0)];
   });
   choices.push({id:prefix+title,n,rows,denom:"条没有可靠目标的划线"});
 }
 add("sight","没有标准答案","自动给出的位置，肉眼看得过去吗？","这批公开选区没通过唯一目标检查。把各工具不同位置打乱，遮住来源和分数，逐一看原文与候选截图。","human-visual","探索性目检 · 单个模型",[{title:"看旧句和前后文",states:["相符","有差","未放","不明"],foot:"有差包括边界、改写或疑似别处。不明包括无法画出、图不清、失败和缺失。未放仅指工具明确没有放置。",choices}],{note:"相符只表示可见范围内没发现明显变化。一次模型目检不能判断读者意图。未比较所有软件的原生交互，也没有把这些项目并入精确率。"});
}
if(!preview)assert.equal(options.length,23);
const result=JSON.stringify({preview,options}).replaceAll("<","\\u003c");
const output=(preview?"qa/results/":"dist/")+"PageFerry-Compare.html";
let doc=read("tools/brief.html").replace("@DATA@",()=>result).replace("@STYLE@",()=>read("tools/brief.css")).replace("@LOGIC@",()=>read("tools/brief.js"));
if(preview)doc=doc.replace("<header>","<header><div>内部校样，数据未齐</div>");
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,doc);
console.log(output,options.map(d=>d.key),doc.length,createHash("sha256").update(doc).digest("hex"));
