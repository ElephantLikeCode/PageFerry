"use strict";
(()=>{
 const {options}=JSON.parse(document.getElementById("facts").textContent);
 if(!options.length)throw Error("Missing comparisons");
 const get=id=>document.getElementById(id);
 const fmt=n=>n.toLocaleString("zh-CN");
 const index=n=>String(n+1).padStart(2,"0");
 const el=(tag,t="",cls="")=>{
   const z=document.createElement(tag);
   if(cls)z.className=cls;
   if(t!=="")z.textContent=t;
   return z;
 };
 const mark=(box,value)=>Array.from(get(box).children).forEach((x,i)=>x.setAttribute("aria-pressed",i===value));
 const buttons=(box,texts,onClick,root=false)=>{
   const g=get(box);
   g.replaceChildren();
   texts.forEach((txt,i)=>{
     const b=el("button",txt);
     if(root)b.prepend(el("i",index(i)));
     b.type="button";
     b.addEventListener("click",()=>onClick(i));
     g.append(b);
   });
 };
 const scenario=get("mobile");
 let current,mode=0,tag=0;
 const states=[
   ["hit","精确","匹配"],["risk","偏差","偏差"],["skip","未放","未匹配"],["error","失败","失败"]
 ];
 function draw(i){
   tag=i;
   mark("tags",tag);
   const {views,note,detail,native,key}=current,view=views[mode],pick=view.choices[tag];
   const {n,rows,duplicate}=pick;
   const box=get("plot"),legend=el("div","","legend");
   box.replaceChildren(legend);
   const denom=el("strong","同一批 "+fmt(n)+" "+(pick.denom||(native?"条有唯一去处的批注":"条可核验选区")));
   legend.append(denom);
   const mask=states.map((_,j)=>j===0||j===2||j===1&&!native||rows.some(row=>row[j+1]));
   const names=view.states||states.map(([k,first,other])=>view.near&&k==="hit"?"重合":native?other:first);
   states.forEach(([k],j)=>{if(mask[j])legend.append(el("span",names[j],k))});
   for(const [name,...counts]of rows){
     const band=el("div","","band"),label=el("div","","tool"),b=el("strong",name.split(" · ")[0]);
     if(name.includes(" · "))b.append(el("span"," · "+name.split(" · ").slice(1).join(" · "),"rolelabel"));
     const nums=el("div","","numbers"),bar=el("div","","bar");
     bar.setAttribute("aria-hidden","true");
     counts.forEach((count,j)=>{
       if(!mask[j])return;
       const cls=states[j][0];
       const item=el("span",fmt(count),cls);
       item.append(el("em",names[j]));
       nums.append(item);
       if(count){
         const part=el("i","",cls);
         part.style.width=(count*100/n)+"%";
         bar.append(part);
       }
     });
     label.append(b,nums);
     band.append(label,bar);
     box.append(band);
   }
   box.append(el("p",view.foot,"limit"));
   if(duplicate)box.append(el("p","另有重页写入　"+duplicate.map(([name,total])=>name+" "+fmt(total)).join("，")+"。","limit"));
   if(pick.outside)box.append(el("p","另有输出未能配上位置　"+pick.outside.map(([name,total])=>name+" "+fmt(total)).join("，")+"。","limit"));
   get("call").textContent=({
     type:"为什么要分开看位置和含义？",
     sight:"为什么不能算正确率？",
     worker:"写上作者，为什么仍可能读不到？",
     zoom:"为什么要分开看导入和 PDF？",
     charts:"转存图像也算同一页吗？",
     readers:"这些原句怎样找回来？",
     notebooks:"这些设置改变了什么？",
     retry:"补测改变结论吗？",
     guides:"这些选区从哪来？",
     conference:"剩下的选区呢？",
     mixed:"碰到重页，再看它有没有动笔",
     papers:"只能事后知道原句变没变",
     roles:"这条笔记还适用吗？",
     cover:"未匹配的批注去了哪里？",
     inset:"未匹配的批注去了哪里？",
     manuals:"哪些批注没有答案？",
     hanbook:"这套材料用过几次？",
     sheets:"手绘图和笔迹有什么区别？",
     review:"能节省多少时间？",
     books:"为什么先看这一组？",
     annual:"净增数字掩盖了什么？",
     carry:"为什么保留原先的双栏版？",
     more:"多核对一行，值不值得？"
   })[key]||"怎样看这些结果？";
   get("reading").textContent=note;
   get("detail").href="PageFerry-results.html#"+detail;
 }
 function setMode(v){
   const last=current.views[mode]?.choices[tag]?.id;
   mode=v;
   const seq=current.views[mode].choices.map(x=>x.id);
   mark("modes",mode);
   get("tags").hidden=seq.length<2;
   buttons("tags",seq,draw);
   draw(Math.max(0,seq.indexOf(last)));
 }
 function loadScenario(i){
   current=options[i];
   const workload={readers:"world-follow",conference:"proceedings",guides:"guides-cn",books:"annual",annual:"checked",carry:"follow",more:"bind40",review:"bind40"}[current.key];
   get("effort").href="PageFerry-Workload.html"+(workload?"#"+workload:"");
   scenario.value=current.key;
   mark("choices",i);
   get("series").textContent="对照 "+index(i)+" / "+index(options.length-1);
   get("nature").textContent=current.type;
   get("title").textContent=current.heading;
   get("sub").textContent=current.hint;
   buttons("modes",current.views.map(x=>x.title),setMode);
   mode=tag=0;
   setMode(0);
 }
 function pick(i){
   if(location.hash==="#"+options[i].key)loadScenario(i);
   else location.hash=options[i].key;
 }
 function read(){loadScenario(Math.max(0,options.findIndex(o=>o.key===location.hash.slice(1))))}
 options.forEach(({label,key})=>scenario.add(new Option(label,key)));
 scenario.addEventListener("change",()=>pick(scenario.selectedIndex));
 buttons("choices",options.map(x=>x.label),pick,true);
 window.addEventListener("hashchange",read);
 read();
})();
