"use strict";
(()=>{
const by=id=>document.getElementById(id),set=(id,t)=>{by(id).textContent=t};
const make=(tag,txt="",cls="")=>{
 const el=document.createElement(tag);el.textContent=txt;if(cls)el.className=cls;return el;
};
const fmt=n=>n.toLocaleString("zh-CN"),inOrder=(a,key)=>a.filter(x=>key.includes(x));
const list=JSON.parse(by("facts").textContent);
const slices={
 bind40:["40 篇修订论文","trial-new","模拟高亮。沿用原来的逐条复核试验，计入全部 941 处有明确落点的选区，包括原文已改的情况。早期试验中的页渡为 0.9.9。此处代入 Desk 对应版本的原始位置，重选数可能不同。"],
 "guides-cn":["13 对中文软件手册","language-guide","中文、英文、数字都保留。位置评分限于中文软件手册中可逐字核验的原句。主试验未定目标的条目仍占用复核量，后续补查另计。"],
 proceedings:["32 对会议论文更正","proceedings-width","会议论文真实更正，模拟高亮。只比较可逐字核验的原句。Gamma 有一批结果仅差一个可见字符，按较宽的标准会得出不同结论。"],
 "world-reprints":["读者原始选区 · 第一批","human-set","真实公开选区，按原文还原为内嵌高亮。只核对有明确落点的条目。含根据公开时间推定版本的情况，可能不是读者当时打开的同一个文件。"],
 "world-supplement":["读者原始选区 · 第二批","human-extra","另选论文的公开划线。包含按发表日期推断版本的情况。页渡双栏版用过这批材料。"],
 "world-follow":["读者原始选区 · 第三批","read-fresh","15 对论文均有明确的旧版本信息，44 条公开选区中只有 25 条能核定去向。不能把另外 19 条当成容易的正确项。"],
 annual:["出版物年版 · 首批四卷","issue-first","4 卷，12 对真实节选。用出版方的 XML 记录对齐段落，模拟高亮，主表计可核原句。"],
 checked:["出版物年版 · 新六卷","issue-pair","首轮额外六卷，18 对节选。使用 Desk 双栏校对版。请另看年版实验的成败，两个版本的自动条件不同。"],
 follow:["出版物年版 · 再换六卷","issue-key","最后六卷，18 对节选。保留原协议的段号参照。第 33 编的一条在改用整段原文配对时会有不同结果，见详细报告。"]
};
const n1=el=>Number(el.value);
const pop=(s,fn)=>[...s].filter(fn).length;
const icons=[["good","精确"],["miss","偏差"],["rest","未放"]];
function count(input,amount,reverse){
 const all=Array.from(input);
 if(reverse)all.reverse();
 const queue=inOrder(all,"CDFH"),auto=inOrder(all,"ABEG");
 const seen=queue.concat(auto).slice(0,amount);
 const done=seen.filter(x=>"CD".includes(x)).length;
 const fixed=seen.filter(x=>"BD".includes(x)).length;
 const autoOff=pop(input,x=>x==="B"),hold=pop(input,x=>"CD".includes(x));
 const rechecked=seen.filter(x=>x==="B").length;
 const n=pop(input,x=>"ABCD".includes(x));
 const hit=n-autoOff-hold+done+rechecked;
 const err=autoOff-rechecked;
 const moved=queue.length;
 const visits=seen.filter(x=>"EFGH".includes(x)).length;
 const other=pop(input,x=>x==="E"),unverified=pop(input,x=>x==="G");
 const quota=Math.min(amount,moved),extra=amount-quota;
 const base=n-autoOff-hold;
 const low=base+Math.max(0,quota-(moved-hold))+Math.max(0,extra-(auto.length-autoOff));
 const high=base+Math.min(hold,quota)+Math.min(autoOff,extra);
 return {n,hit,err,gap:n-hit-err,held:moved,pending:moved-quota,corrected:fixed,low,high,visits,
    seenOK:seen.length-visits-fixed,other,unverified,amount,inspect:extra};
}
// Preserve the source identifiers when each method sends different items
// to its review queue. Only known targets can become hits.
function joint(keys,amount,reverse){
 const correct=code=>{
   const flag=Array(code.length).fill(false);
   let left=amount;
   for(const pending of [true,false])for(let j=0;j<code.length;j++){
     const i=reverse?code.length-1-j:j,c=code[i];
     if("CDFH".includes(c)!==pending)continue;
     if("ABCD".includes(c))flag[i]=c==="A"||left>0;
     if(left>0)left--;
   }
   return flag;
 };
 const a=correct(keys.desk),b=correct(keys.gamma),r=[0,0,0,0];
 for(let i=0;i<a.length;i++){
   if(!"ABCD".includes(keys.desk[i]))continue;
   r[a[i]?(b[i]?0:1):(b[i]?2:3)]++;
 }
 return r;
}
function band(title,q){
 const el=make("div","","band"),bar=make("div","","bar"),notes=make("div","","notes");
 bar.setAttribute("aria-hidden","true");
 const fraction=q.n?(100*q.hit/q.n).toFixed(1)+"%":"—";
 [q.hit,q.err,q.gap].forEach((n,i)=>{
   const [style,name]=icons[i],b=make("div","",style);b.style.width=(q.n?n*100/q.n:0)+"%";bar.append(b);
   const part=make("span");part.append(make("i","","chip "+style),make("b",fmt(n)),name);notes.append(part);
 });
 el.append(make("h3",title),bar,make("div",fraction,"pct"),notes);
 return el;
}
const buttons={zero:()=>0,few:n=>Math.round(n*.1),half:n=>Math.round(n*.5),full:n=>n};
let selected;
function draw(amount,keep=false){
 const methods=["desk","gamma"],n=selected.desk.length;
 amount=Math.min(n,Math.max(0,Math.round(Number(amount)||0)));
 by("number").max=by("range").max=n;
 if(!keep)by("number").value=String(amount);
 by("range").value=amount;
 by("range").setAttribute("aria-valuetext","核对 "+fmt(amount)+" 条，共 "+fmt(n)+" 条");
 set("of"," / "+fmt(n));by("number").setAttribute("aria-label","每种方法核对几条，共 "+fmt(n)+" 条");
 for(const [key,fn]of Object.entries(buttons))by(key).setAttribute("aria-pressed",String(fn(n)===amount));
 const [a,b]=methods.map(t=>count(selected[t],amount,by("order").value==="back"));
 if(a.n!==b.n)throw Error("不同的参照集合");
 const same=joint(selected,amount,by("order").value==="back");
 if(same[0]+same[1]!==a.hit||same[0]+same[2]!==b.hit||same.reduce((u,v)=>u+v)!==a.n)
   throw Error("复核后的落点计数不一致");
 ["both","deskOnly","gammaOnly","neither"].forEach((id,i)=>set(id,fmt(same[i])));
 const mode=by("batch").value;
 const about=mode==="*"?"想知道结果是否被某一份文件左右，试试在上方材料范围中排除条目最多的一对。":
   mode==="!"?"这里去掉了条目最多的一对。遇到并列取编号靠前的，按全部条目计大小。":"这里只看一对材料。";
 set("scope",a.n?"按原批注逐一对照。没对上包括偏差和未放。双方要查的条目可能不同。"+about:"这对没有可核的目标，四项都记为零，无法据此比较准确性。");
 const outside=n-a.n;
 set("scale",fmt(n)+" 条中可核 "+fmt(a.n)+" 条，百分比按可核条数算");
 by("bands").replaceChildren(band("页渡 Desk",a),band("Gamma 无提示",b));
 const span=v=>v.high===v.low?fmt(v.high):fmt(v.low)+" 至 "+fmt(v.high);
 set("balance",!a.n?"这对材料缺少可核目标，只看复核量和自动写入数。":
   a.low===a.high&&b.low===b.high?"先查待办，再查自动项。在当前复核量下，改变组内的顺序不影响能搬对的总数。":
   "先查待办，再查自动项。同样查 "+fmt(amount)+" 条，若改变两组内部的顺序，精确数可能是页渡 "+span(a)+" 条、Gamma "+span(b)+" 条。区间是数学上下限。");
 const tb=by("numbers");tb.replaceChildren();
 const measures=[["held","起初没放"],["pending","查完还剩的待办"],["inspect","抽查自动项"],["corrected","需重选或补放"],["seenOK","位置无需改动"]];
 if(outside)measures.push(["visits","查到但不计分"],["other","其他目标已放"],["unverified","未知中已自动放"]);
 for(const [key,title]of measures){
   const tr=make("tr","",key==="corrected"?"key":"");tr.dataset.stat=key;
   const th=make("th",title);th.scope="row";
   tr.append(th,make("td",fmt(a[key])),make("td",fmt(b[key])));tb.append(tr);
 }
 const unknown=pop(selected.desk,t=>"GH".includes(t));
 set("outside",outside?"另有 "+fmt(unknown)+" 条在主试验未能确定目标，"+fmt(outside-unknown)+" 条有其他参照但不属于本组计分范围。这些批注参与排队。这里只显示其原有的自动放置数，不假定复核后怎么办。":"本组每条都有目标。重选数和无需改动数之和就是两边各自检查的条数。");
}
function largest(papers){
 return Object.entries(papers).reduce((a,b)=>b[1]>a[1]?b:a)[0];
}
function subset(){
 const {events,papers}=list[by("dataset").value];selected=events;
 if(by("batch").value!=="*"){
   let a=0;
   for(const [k,size]of Object.entries(papers)){
     const pick=by("batch").value,drop=pick==="!";
     if(k===(drop?largest(papers):pick)){
       selected=Object.fromEntries(Object.entries(events).map(([t,z])=>[t,drop?z.slice(0,a)+z.slice(a+size):z.slice(a,a+size)]));
       break;
     }
     a+=size;
   }
 }
 draw(Math.min(100,Math.max(1,Math.round(selected.desk.length*.2))));
}
function load(){
 const k=by("dataset").value,b=by("batch"),v=list[k];
 set("story",slices[k][2]);
 by("detail").href="PageFerry-results.html#"+slices[k][1];
 b.replaceChildren(new Option("全部 "+Object.keys(v.papers).length+" 对","*"));
 const remove=largest(v.papers);
 if(v.papers[remove]<v.n)b.add(new Option("除 "+remove+"（"+fmt(v.papers[remove])+" 条）外","!"));
 for(const [name,n]of Object.entries(v.papers))b.add(new Option(name+"　"+fmt(n)+" 条",name));
 subset();
}
for(const [name,s]of Object.entries(slices))if(list[name])by("dataset").add(new Option(s[0],name));
const initial=location.hash.slice(1);
if(Object.hasOwn(list,initial))by("dataset").value=initial;
by("dataset").addEventListener("change",load);
by("batch").addEventListener("change",subset);
by("range").addEventListener("input",()=>draw(n1(by("range"))));
by("number").addEventListener("input",e=>{if(e.target.value!=="")draw(n1(e.target),true)});
by("number").addEventListener("change",e=>draw(n1(e.target)));
by("number").addEventListener("keydown",e=>{if(e.key==="Enter")e.target.blur()});
by("order").addEventListener("change",()=>draw(n1(by("range"))));
for(const [k,fn]of Object.entries(buttons))by(k).addEventListener("click",()=>draw(fn(selected.desk.length)));
load();
})();
