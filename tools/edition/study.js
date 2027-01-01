// Read only the published counts. Changing the rule does not run a matcher.
(()=>{
"use strict";
const samples={
 "all": {
  "title": [
   "eLife 216 对",
   "eLife · 216 pairs"
  ],
  "count": 5153,
  "items": [
   [
    "Gamma",
    5077,
    76,
    0,
    21
   ],
   [
    "pf",
    4333,
    2,
    818,
    0
   ],
   [
    "earlier",
    4302,
    2,
    849,
    0
   ],
   [
    "MarginCarry",
    4537,
    1,
    615,
    0
   ],
   [
    "maforn",
    1893,
    3023,
    237,
    0
   ]
  ],
  "why": [
   "主要对照，回看 144 对和新抽 72 对合列。MarginCarry 统计推荐位置，其他三种读取实际导出的 PDF。",
   "The main comparison pools 144 earlier pairs and 72 new ones. MarginCarry supplied recommendations. The other tools were scored on saved PDFs."
  ],
  "strict": [
   "严格逐字计算，Gamma 多命中 744 条。",
   "Gamma matched 744 more targets under the strict rule."
  ],
  "accept": [
   "放宽这一项后，Gamma 多计 21 条，页渡多计 0 条。",
   "Tolerating line-end hyphens adds 21 matches for Gamma and none for PageFerry."
  ],
  "slices": [
   [4335,4333,4290,21],
   [818,0,787,0]
  ]
 },
 "recent": {
  "title": [
   "eLife 新抽 72 对",
   "eLife · 72 new pairs"
  ],
  "count": 1715,
  "items": [
   [
    "Gamma",
    1689,
    26,
    0,
    7
   ],
   [
    "pf",
    1434,
    1,
    280,
    0
   ],
   [
    "earlier",
    1421,
    1,
    293,
    0
   ],
   [
    "MarginCarry",
    1513,
    0,
    202,
    0
   ],
   [
    "maforn",
    626,
    1019,
    70,
    0
   ]
  ],
  "why": [
   "新抽样的批注使用锁定后的自动规则，没有据此再调整。MarginCarry 统计推荐位置，其他三种读取实际导出的 PDF。",
   "Automatic placement rules were fixed before opening these files. MarginCarry supplied recommendations. The other tools were scored on saved PDFs."
  ],
  "strict": [
   "严格逐字计算，Gamma 多命中 255 条。",
   "Gamma matched 255 more targets under the strict rule."
  ],
  "accept": [
   "放宽这一项后，Gamma 多计 7 条，页渡多计 0 条。",
   "Tolerating line-end hyphens adds 7 matches for Gamma and none for PageFerry."
  ],
  "slices": [
   [1435,1434,1417,7],
   [280,0,272,0]
  ]
 },
 "old": {
  "title": [
   "eLife 既有 144 对",
   "eLife · 144 earlier pairs"
  ],
  "count": 3438,
  "items": [
   [
    "Gamma",
    3388,
    50,
    0,
    14
   ],
   [
    "pf",
    2899,
    1,
    538,
    0
   ],
   [
    "earlier",
    2881,
    1,
    556,
    0
   ],
   [
    "MarginCarry",
    3024,
    1,
    413,
    0
   ],
   [
    "maforn",
    1267,
    2004,
    167,
    0
   ]
  ],
  "why": [
   "这批文件以前用于其他实验。MarginCarry 统计推荐位置，其他三种读取实际导出的 PDF。",
   "These files had appeared in earlier experiments. MarginCarry supplied recommendations. The other tools were scored on saved PDFs."
  ],
  "strict": [
   "严格逐字计算，Gamma 多命中 489 条。",
   "Gamma matched 489 more targets under the strict rule."
  ],
  "accept": [
   "放宽这一项后，Gamma 多计 14 条，页渡多计 0 条。",
   "Tolerating line-end hyphens adds 14 matches for Gamma and none for PageFerry."
  ],
  "slices": [
   [2900,2899,2873,14],
   [538,0,515,0]
  ]
 },
 "acl": {
  "title": [
   "ACL 83 对",
   "ACL · 83 pairs"
  ],
  "count": 4141,
  "items": [
   [
    "Gamma",
    3836,
    305,
    0,
    299
   ],
   [
    "pf",
    4015,
    0,
    126,
    0
   ],
   [
    "earlier",
    4015,
    0,
    126,
    0
   ]
  ],
  "why": [
   "Gamma 取自先前发布的同批逐条记录，页渡另作复测。这批未在本轮运行另外两种工具。",
   "Gamma results come from the earlier scored records. We ran PageFerry again. The other two tools were not run in this check."
  ],
  "strict": [
   "严格逐字计算，页渡多命中 179 条。",
   "PageFerry matched 179 more targets under the strict rule."
  ],
  "accept": [
   "放宽这一项后，Gamma 多计 299 条，页渡多计 0 条。",
   "Tolerating line-end hyphens adds 299 matches for Gamma and none for PageFerry."
  ],
  "slices": [
   [4015,4015,3720,290],
   [126,0,116,9]
  ]
 }
};
const en=document.documentElement.lang==="en";
const say=(zh,english)=>en?english:zh;
const titles={pf:say("页渡","PageFerry"),earlier:say("前一版","Earlier")};
const $=s=>document.getElementById(s),num=n=>n.toLocaleString("en-US");
const sample=$("sample"),hyphen=$("hyphen"),out=$("outcome");
function render(){
 const data=samples[sample.value],loose=hyphen.checked;
 const fmt=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x};
 const cap=fmt("p",say(...data.title)+" · "+num(data.count)+say(" 条有指定落点"," known targets"));
 const table=document.createElement("table");
 cap.className="count";
 const label=fmt("caption",say("按工具列出命中、偏差、暂缓和命中比例","Matches, deviations and held annotations by tool"));
 label.className="sr";table.append(label);
 const header=table.createTHead().insertRow();
 const fields=say(["工具",loose?"命中":"精确","偏差","暂缓","占比"],["Tool",loose?"Match":"Exact","Off","Held","Share"]);
 for(const c of fields){const t=fmt("th",c);t.scope="col";header.append(t)}
 const body=table.createTBody();
 for(const [name,exact,error,pending,dash] of data.items){
  const el=body.insertRow(),h=fmt("th",titles[name]||name),delta=loose?dash:0;
  h.scope="row";el.append(h);
  if(name==="pf")el.className="accent";
  for(const v of [exact+delta,error-delta,pending])el.append(fmt("td",num(v)));
  const r=100*(exact+delta)/data.count;
  const last=fmt("td",r.toFixed(2)+"%");
  const bar=document.createElement("span");bar.className="bar";bar.setAttribute("aria-hidden","true");
  const fill=document.createElement("i");fill.style.width=r+"%";bar.append(fill);last.prepend(bar);el.append(last);
 }
 const note=fmt("p",say(...data.why)+say(""," ")+say(...(loose?data.accept:data.strict)));
 note.className="dataNote";
 const parts=document.createElement("dl");parts.className="bothWays";
 for(const [idx,[n,p,g,h]] of data.slices.entries()){
  const div=document.createElement("div");
  const heading=fmt("dt",say((idx?"页渡暂缓的 ":"双方都写入的 ")+num(n)+" 条",
   num(n)+(idx?" held by PageFerry":" written by both")));
  const hits=num(g+(loose?h:0));
  const phrase=fmt("dd",say((idx?"":"页渡命中 "+num(p)+" 条，")+"Gamma 命中 "+hits+" 条。",
    (idx?"":"PageFerry matched "+num(p)+". ")+"Gamma matched "+hits+"."));
  div.append(heading,phrase);parts.append(div);
 }
 out.replaceChildren(cap,table,note,parts);
}
sample.addEventListener("change",render);hyphen.addEventListener("change",render);render();
})();
