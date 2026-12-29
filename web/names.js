// A change of subject always requires the reader. An unchanged line alone
// cannot settle it. Propose a whole group only on a reversible, repetitive
// substitution and at least two independent keys on separate lines.
// These proposals are never inserted into the ranking or automatic set.
async function nameProposals(a,b,rows,signal){
  if(a.failed.length||b.failed.length||b.signed||b.outputUnavailable||!a.core.repeatedEdit||
     rows.length<2||a.count+b.count>1200)return [];
  const sole=new Map(),dups=new Set(),pending=new Map();
  const cover=(s,t)=>{
    if(!s||!t)return;
    if(sole.has(s.page)&&sole.get(s.page)!==t.page)dups.add(s.page);
    sole.set(s.page,t.page);
  };
  for(const r of rows){
    if(r.status==="same"&&r.batch)cover(r.from,r.choices[0]?.to);
    const s=r.from;
    if(!checkSpan(a,s)||r.patch||s.parts||s.tail||s.pin||r.strokes||r.components||
       r.issue||r.brokenEdit||r.batch||r.status!=="review"||!r.anchored||!SUPPORTED.includes(r.type)||
       r.replyTo||r.replies.length||r.body.length>240||s.end-s.start>110||
       !r.risks.length||r.risks.some(z=>!["tie","claimed","scope","weak","short","many","collision","surrounding","heading_change"].includes(z)))continue;
    if(!pending.has(s.page))pending.set(s.page,[]);
    pending.get(s.page).push(r);
  }
  if(!Array.from(pending.values()).some(list=>list.length>1))return [];
  const index=book=>{
    const items=new Map(),seen=new Map();
    let budget=0;
    for(const [i,p]of book.pages.entries()){
      if((budget+=p.raw.length)>3800000)return null;
      // Index every occurrence, including pages ineligible for a proposal.
      // In particular an exact copy with a form field is still a copy.
      const body=p.raw.split("\n");
      const keys=new Map();
      for(const [j,line]of body.entries()){
        if(!line||!j)continue;
        const labels=(line.match(/[0-9]{3,18}/g)||[]).map(t=>"#"+t);
        if(line.length>=20&&line.length<=240&&new Set(line).size>9)labels.push("="+line);
        for(const key of labels){
          seen.set(key,seen.has(key)?-1:i);
          keys.set(key,j);
        }
      }
      if(p.dynamic||p.rotation||p.uncertain.length||p.raw.length<92||p.raw.length>14000||
         body.length!==p.lines.length||body.length<4||body.length>160||!body[0]||
         body[0].length>100||body.some(x=>!x||x.length>360)||/[\p{Cf}\p{Cc}]/u.test(body.join("")))continue;
      items.set(i,{body,keys});
    }
    return {items,seen};
  };
  const prev=index(a),next=index(b);
  if(!prev||!next)return [];
  function pair(from,to,i){
    const one=from.items.get(i);
    if(!one)return -1;
    let target=-1;
    const proof=new Set();
    for(const [k,line]of one.keys){
      if(from.seen.get(k)!==i)continue;
      const other=to.seen.get(k);
      if(other==null||other<0)continue;
      if(target>=0&&target!==other)return -1;
      target=other;
      if(to.items.get(target)?.keys.get(k)===line)proof.add(line);
    }
    return proof.size>=2?target:-1;
  }
  const unsafe=(u,v)=>{
    const no=s=>!s.trim()||s.length>54||!/[\p{L}].*[\p{L}]/u.test(s)||
      /[^\p{L}\p{M} .·'’\-]/u.test(s)||/(禁止|取消|不得|仅限|例外|适用|排除|停用|无效|不|未|否|免|另行|\b(?:not|no|never|except|without|exclude|only|restricted|cancelled)\b)/iu.test(s);
    return no(u)||no(v)||u===v;
  };
  // A drawing, a scanned background or a stamp can change the meaning
  // while the text layer stays unchanged. Offer this shortcut only on
  // ordinary text. This never changes the standard comparison.
  const simpleText=async(book,no)=>{
    const {pdf}=await engine();
    const bad=new Set(Object.entries(pdf.OPS).filter(([op])=>
      /^(?:paint|setGState|fill|stroke|constructPath|clip|eoClip|shadingFill|beginMarkedContent)/i.test(op)).map(([,id])=>id));
    const page=await book.doc.getPage(no+1);
    try{
      const ops=await page.getOperatorList({annotationMode:pdf.AnnotationMode.DISABLE});
      return ops.fnArray.every((op,i)=>!bad.has(op)&&(op!==pdf.OPS.setTextRenderingMode||ops.argsArray[i]?.[0]===0));
    }finally{page.cleanup()}
  };
  const proposals=[];
  for(const [i,candidates]of pending){
    signal?.throwIfAborted();
    if(candidates.length<2||dups.has(i)||a.rows.some(r=>r.page===i&&r.type==="Stamp"))continue;
    const j=pair(prev,next,i);
    if(j<0||pair(next,prev,j)!==i||sole.has(i)&&sole.get(i)!==j||b.existing.some(r=>r.page===j))continue;
    const p=a.pages[i],q=b.pages[j];
    if(!identicalArray(p.view,q.view)||p.unit!==q.unit)continue;
    const old=prev.items.get(i).body,now=next.items.get(j).body;
    const [l,r,...entries]=JSON.parse(a.core.repeatedEdit(JSON.stringify(old),JSON.stringify(now)));
    if(!entries.length||entries[0]!==0||entries.length%3)continue;
    const delta=now[0].length-old[0].length;
    const lo=entries[1]-l,hi=entries[2]+r;
    const u=old[0].slice(lo,hi),v=now[0].slice(lo,hi+delta);
    if(unsafe(u,v))continue;
    const cuts=new Map();
    for(let k=0;k<entries.length;k+=3){
      const [line,left,right]=entries.slice(k,k+3);
      cuts.set(line,[left-l,right+r]);
    }
    const once=(s,key,k)=>s.indexOf(key)===k&&s.lastIndexOf(key)===k;
    if(!old.every((s,id)=>{
      if(!cuts.has(id))return s===now[id]&&!s.includes(u)&&!now[id].includes(v);
      const [low,high]=cuts.get(id);
      return once(s,u,low)&&once(now[id],v,low)&&s.slice(0,low)+v+s.slice(high)===now[id];
    }))continue;
    if(!await simpleText(a,i)||!await simpleText(b,j))continue;
    signal?.throwIfAborted();
    const matches=[],seen=new Set();
    const g=await a.grid(i),h=await b.grid(j);
    const horizontal=(x,p,index)=>{
      const start=p.lines[index]*8;
      return Math.abs(x[start+3]-x[start+1])<.25&&x[start+2]>=x[start];
    };
    if(!p.lines.every((lo,k)=>{
      const x=lo*8,y=q.lines[k]*8;
      return horizontal(g,p,k)&&horizontal(h,q,k)&&Math.abs(g[x+1]-h[y+1])<.6&&
        Math.abs(g[x]-h[y])<.6&&Math.abs(g[x+5]-h[y+5])<.3;
    }))continue;
    for(const row of candidates){
      const x=row.from,idx=p.lines.findLastIndex(k=>k<=x.start);
      if(idx<=0||x.end>(p.lines[idx+1]??p.text.length))continue;
      const f=p.offsets[x.start]-p.offsets[p.lines[idx]],t=p.offsets[x.end-1]-p.offsets[p.lines[idx]]+1;
      const range=cuts.get(idx);
      if(range&&f<range[1]&&t>range[0])continue;
      const shift=range&&f>=range[1]?delta:0;
      const offset=q.offsets[q.lines[idx]]+f+shift;
      const start=q.offsets.indexOf(offset,q.lines[idx]);
      if(start<0)continue;
      const dest={page:j,start,end:start+x.end-x.start};
      if(!validTarget(b,row,dest)||dest.end>(q.lines[idx+1]??q.text.length)||
         p.text.slice(x.start,x.end)!==q.text.slice(start,dest.end)||
         !b.core.reversible(h,start,dest.end)||!a.core.reversible(g,x.start,x.end)||
         !inBounds(p,row.quad)||seen.has(spanKey(dest)))continue;
      const snippet=clipText(a,x);
      if(!snippet||snippet!==clipText(b,dest)||snippet.includes("\n"))continue;
      const points=quadFrom(b,dest,h);
      if(!points.length||!inBounds(q,points))continue;
      seen.add(spanKey(dest));
      matches.push({row,dest,snippet});
    }
    if(matches.length>1)proposals.push({i,j,u,v,titleA:old[0],titleB:now[0],occurrences:cuts.size,matches});
    if(i%5===4)await nextPaint();
  }
  return proposals;
}

// Clicking a name pair is always a manual review, separate from "same".
// No select-all. Reading one label must not authorize another label.
function availableNames(){
  const links=project?.names;
  if(!links?.length||mode==="done"||mode==="automatic"||listQuery)return [];
  const occupied=new Set(),forward=new Map(),back=new Map();
  const bind=(m,i,j)=>m.set(i,m.has(i)&&m.get(i)!==j?-1:j);
  for(const r of project.rows){
    const y=chosen(r),x=r.from;
    if(r.action!=="keep"||!y)continue;
    occupied.add(spanKey(y));
    if(x&&x.page!==undefined){bind(forward,x.page,y.page);bind(back,y.page,x.page)}
  }
  const groups=[];
  for(const info of links){
    if(!info.matches.length||forward.has(info.i)&&forward.get(info.i)!==info.j||
       back.has(info.j)&&back.get(info.j)!==info.i)continue;
    const matches=info.matches.filter(({row:r,dest})=>
      !r.action&&!r.manual&&!r.byRule&&!r.batch&&r.body===r.originalBody&&
      r.status==="review"&&matchesMode(r)&&!occupied.has(spanKey(dest)));
    if(matches.length>=2)groups.push({...info,matches});
  }
  return groups;
}
function updateNameEntry(){
  const groups=availableNames();
  hide("namePrompt",!groups.length);
  if(!groups.length)return new Set();
  const n=groups.reduce((s,g)=>s+g.matches.length,0);
  setText("nameReview","按名称核对 · "+groups.length+" 组");
  setText("nameCount",n+" 条划线没改，所属名称有变");
  $("nameReview").onclick=()=>openNames(availableNames());
  return new Set(groups.flatMap(g=>g.matches.map(t=>t.row)));
}
function openNames(groups){
  if(!groups.length)return;
  const origin=project;
  const heading=(s,term)=>{
    const i=s.indexOf(term);
    return esc(s.slice(0,i))+"<strong>"+esc(term)+"</strong>"+esc(s.slice(i+term.length));
  };
  const row=(g,k)=>'<li><label><input type="checkbox" data-name-page="'+k+'" aria-describedby="spans'+k+'">'+
    '<span class="pairTitle"><span><em>原</em>'+heading(g.titleA,g.u)+'</span><i aria-hidden="true">→</i><span><em>新</em>'+heading(g.titleB,g.v)+'</span></span>'+
    '<small>第 '+(g.i+1)+' → '+(g.j+1)+' 页　'+g.matches.length+' 条</small></label>'+
    '<div class="nameQuotes" id="spans'+k+'"></div></li>';
  closeSide();
  modal("核对名称变更",'<p class="namesLead">每组有一个名称在页内多次改动，其他文字和编号吻合。请核对新旧名称。只勾选仍指同一对象、笔记也仍适用的组。</p>'+
    '<ol id="nameList">'+groups.map(row).join("")+'</ol>',
    [["查看笔记",toggle,"quiet","nameNotes"],["返回",closeModal,"quiet","nameReturn"],["保留选中",save,"primary","nameKeep"]],"nameTable");
  const root=$("nameList");
  const selected=()=>Array.from(root.querySelectorAll("input:checked")).map(el=>groups[Number(el.dataset.namePage)]);
  let comments=false;
  function show(){
    groups.forEach((g,k)=>{
      const parts=g.matches.map(m=>{
        const phrase=esc(m.snippet);
        return comments?'<li><b>'+phrase+'</b>　'+esc(m.row.body||"未写笔记")+'</li>':'<span>'+phrase+'</span>';
      });
      put("spans"+k,comments?"<ul>"+parts.join("")+"</ul>":parts.join(""));
    });
    setText("nameNotes",comments?"只看划线":"查看笔记");
    $("nameNotes").setAttribute("aria-pressed",String(comments));
  }
  function toggle(){
    const top=$("modalContent").getBoundingClientRect().top;
    const visible=Array.from(root.children).find(node=>node.getBoundingClientRect().bottom>top);
    const y=visible?.getBoundingClientRect().top;
    comments=!comments;show();
    if(visible)$("modalContent").scrollTop+=visible.getBoundingClientRect().top-y;
  }
  function update(){
    const selectedNow=selected(),n=selectedNow.reduce((total,g)=>total+g.matches.length,0);
    $("nameKeep").disabled=!n;
    setText("nameKeep",n?"保留 "+n+" 条":"保留选中");
  }
  function save(){
    if(project!==origin||!root.isConnected||!$("modal").open)return;
    const chosenNow=selected();
    const current=new Set(availableNames().flatMap(g=>g.matches));
    const wanted=chosenNow.flatMap(g=>g?.matches||[]);
    if(!wanted.length||wanted.some(t=>!current.has(t)))return;
    const byRow=new Map(wanted.map(t=>[t.row,t.dest]));
    if(byRow.size!==wanted.length)return;
    closeModal();
    applyRows(Array.from(byRow.keys()),r=>{
      const to=byRow.get(r);
      r.chosen=r.choices.findIndex(c=>spanKey(to)===spanKey(c.to));
      if(r.chosen<0){
        r.choices=[{to,exact:false,evidence:"manual"},...r.choices];
        r.chosen=0;
      }
      r.manual=true;r.secondPage=false;r.action="keep";
    });
  }
  root.onchange=update;
  show();update();
}
