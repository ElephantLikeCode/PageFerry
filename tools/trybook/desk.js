
let generation=0,current=null,task=null,session=null,mode="insert",paintQueue=Promise.resolve();
const warning=t=>{update("warning",t||"");display("warning",!!t)};
const enabled=(id,p)=>{$(id).disabled=!p};
function progress(label,k,n){
 update("task",label+(n>1?"　"+Math.min(k+1,n)+" / "+n:""));
 if(n>1)$("bar").value=Math.max(2,Math.min(100,100*k/n));
 else $("bar").removeAttribute("value");
}
function lock(on){
 display("working",on);
 for(const b of document.querySelectorAll("button:not(#cancel),select"))b.disabled=on;
 enabled("cancel",true);
 if(!on&&current){enabled("next",!!current.exported);enabled("plain",!!current.control)}
}
async function perform(fn){
 if(task)return;
 task=new AbortController();const signal=task.signal;
 warning("");lock(true);progress("准备练习",0,1);
 try{
   await nextPaint();await fn(signal);
 }catch(e){
   const t=e?.message||"";
   warning(signal.aborted?"已停止，没有修改原件。":/[\u3400-\u9fff]/u.test(t)?t:"无法完整处理这个文件，请换一份没有编辑限制的标准 PDF。");
   if(!signal.aborted&&!/[\u3400-\u9fff]/u.test(t))console.warn("Practice file unavailable",e?.name);
 }finally{
   task=null;
   lock(false);
   if(current)showScores();
   if(!$("warning").hidden)$("warning").scrollIntoView({block:"nearest"});
 }
}
function clearResult(){
 ++generation;current=null;display("result",false);
 for(const name of ["left","right"]){const c=$(name);c.width=1;c.height=1;c.hidden=true}
 $("scores").replaceChildren();$("which").replaceChildren();$("one").replaceChildren();
 update("detail","");
}
function reset(){
 if(task)return;
 clearResult();session=null;mode="insert";
 $("runs").replaceChildren();$("paperline").replaceChildren();
 $("source").value="";$("foreign").value="";update("name","");
 for(const id of ["again","history","room"])display(id,false);
 display("entrance",true);warning("");$("pick").focus();
}
function describe(){
 const section=cases.find(([tag])=>tag===mode);
 update("scene",section[2]);update("instruction",section[3]);
 for(const b of $("cases").children)b.setAttribute("aria-pressed",String(b.dataset.key===mode));
 const stripe=$("paperline");
 stripe.replaceChildren(el("em","","新版从左到右，数字是原页码"));
 const order=orderFor(session.n,session.active,mode);
 for(const i of order.slice(0,12)){
    const page=el("span",i<0?"cover":session.active.has(i)?"marked":"",i<0?"＋":String(i+1));
    page.title=i<0?"新插入的一页":session.active.has(i)?"带标记的原页":"没有练习标记";
    stripe.append(page);
 }
 if(order.length>12)stripe.append(el("b","","… 共 "+order.length+" 页"));
 if(!order.some(j=>session.active.has(j)))stripe.append(el("b","","这份练习没有保留标记页"));
}
function switchMode(key){
 if(!task&&mode===key&&current)return;
 clearResult();warning("");mode=key;describe();
 if(!task){
    const stored=session.recent.get(key);
    if(stored){current=stored;showScores()}
    else if(session.issues.has(key))warning(session.issues.get(key));
    else if(session.remember.some(x=>x.case===key))
      update("instruction",$("instruction").textContent+"　为节省内存，已释放这组副本。点「开始试迁」重新生成，原对照记录会被替换。");
 }
}
function retain(item){
 const cache=session.recent;
 cache.delete(item.mode);
 cache.set(item.mode,item);
 let bytes=0;
 for(const [key,q]of [...cache].reverse()){
   const cost=q.bytes.length+(q.exported?.length||0)+(q.control?.length||0)+q.scores.length*session.rows.length*330;
   if(bytes+cost>45*1024**2)cache.delete(key);
   bytes+=cost;
 }
}
async function input(source){
 return perform(async signal=>{
   const file=typeof source==="function"?await source():source;
   signal.throwIfAborted();
   const study=await openStudy(file,progress,signal);
   signal.throwIfAborted();clearResult();mode="insert";session=study;
   display("history",false);display("entrance",false);
   display("room",true);display("again",true);
   update("name",file.name);
   update("size",study.n+" 页　/　"+study.rows.length+" 条标记　/　分布在 "+study.active.size+" 页");
   update("omitted","标记已编号。"+(study.skipped?"另有 "+study.skipped+" 条回复、隐藏或不支持的对象不计分。":"")+"原评论和外观只在原件里保留。");
   describe();
   window.scrollTo(0,0);
 });
}
function sample(k,title){
 if(task)return;
 return input(async()=>pdfFile(await resource(k),title));
}
function storeHistory(s){
 const past={case:mode,tool:s.mode,...s.totals};
 const original=session.remember.findIndex(t=>t.case===past.case&&t.tool===past.tool);
 if(original<0)session.remember.push(past);
 else session.remember[original]=past;
}
function totalsList(rows,cols,primary=false){
 const table=el("table");
 const head=table.createTHead().insertRow();
 for(const name of cols){const h=el("th","",name);h.scope="col";head.append(h)}
 const body=table.createTBody();
 for(const [j,row]of rows.entries()){
    const line=body.insertRow();
    if(primary&&j===0)line.className="main";
    if(primary&&row.slice(4).every(v=>v===0))line.classList.add("compact");
    const fail=row.includes("未完成");
    if(fail)line.classList.add("unavailable");
    for(const [i,v]of row.entries()){
      const cell=line.insertCell();
      cell.textContent=v;cell.dataset.title=cols[i];
      if(!primary&&i>=4&&v===0)cell.classList.add("zero");
      if(!primary&&i===0){
         const item=session.remember[j],tag=item.case;
         if(session.recent.has(tag)){
           const a=el("button","",v);
           a.type="button";a.setAttribute("aria-label","查看"+v+"的"+item.tool);
           a.addEventListener("click",()=>{
             if(task)return;
             switchMode(tag);
             if(current){
               current.selected=Math.max(0,current.scores.findIndex(s=>s.mode===item.tool));
               showScores();
               $("outcome").scrollIntoView({block:"start"});
             }
           });
           cell.replaceChildren(a);
         }
      }
      if(["偏差","需查落点","未认领输出","无法归因"].includes(cols[i])&&Number(v)>0)cell.className="warn";
    }
 }
 return table;
}
function historyTable(){
 const saved=session.remember;
 if(!saved.length){display("history",false);return}
 display("history",true);
 const list=saved.map(s=>[cases.find(x=>x[0]===s.case)[1],s.tool,...numberFields(s,true)]);
 update("histHelp","点击有下划线的情形可抽查。重做某一组会替换该组记录。");
 $("runs").replaceChildren(totalsList(list,["情形","输出方式","吻合 / 可测","偏差","未带走","需查落点","无法归因","未认领输出"]));
}
function numberFields(s,denominator=false){
 if(s.failed)return ["未完成","—","—","—","—","—"];
 return [denominator?(s.eligible?s.ok+" / "+s.eligible:"无唯一页"):s.ok,s.off,s.held,s.hazard,s.open,s.extra];
}
function readable(error){
 const t=error?.message||"";
 return /[\u3400-\u9fff]/u.test(t)?t:"文件无法完整核对，请换用标准 PDF。";
}
async function apply(signal){
 clearResult();
 const study=session;
 study.remember=study.remember.filter(x=>x.case!==mode);
 study.issues.delete(mode);study.recent.delete(mode);historyTable();
 let cmp;
 try{
   cmp=await exercise(study,mode,progress,signal);
   signal.throwIfAborted();
 }catch(e){
   signal.throwIfAborted();
   study.issues.set(mode,readable(e));
   storeHistory({mode:"生成练习稿",totals:{failed:true}});
   historyTable();
   throw e;
 }
 // A matcher that fails must not prevent the coordinate control or the
 // import of other tools from running on exactly this target.
 for(const [label,run]of [["页渡自动迁移",runNative],["同页复制",runControl]]){
   signal.throwIfAborted();
   let entry;
   try{
     const raw=await run(study,cmp,progress,signal);
     signal.throwIfAborted();
     entry=await score(study,cmp,raw.rows,label,progress,signal,raw.excluded);
   }catch(err){
     signal.throwIfAborted();
     if(run===runNative)cmp.exported=null;else cmp.control=null;
     entry={mode:label,totals:{failed:true},results:[],error:readable(err)};
   }
   cmp.scores.push(entry);
 }
 signal.throwIfAborted();
 current=cmp;retain(cmp);
 for(const t of cmp.scores)storeHistory(t);
 historyTable();
}
async function allScenarios(signal){
 // No discarded cases. Keep an explicit list of unsupported scenarios.
 const failed=[];
 for(const [id,title]of cases){
   switchMode(id);
   try{await apply(signal);if(current.scores.some(s=>s.totals.failed))failed.push(title)}
   catch(e){signal.throwIfAborted();failed.push(title);if(!/[\u3400-\u9fff]/u.test(e?.message||""))console.warn("No result",title,e?.name)}
 }
 if(failed.length)warning(failed.join("、")+" 没有完成。选中该项单独重试可查看原因。");
}
async function supplement(file){
 if(!file||!current||!session)return;
 return perform(async signal=>{
   const other=await auditOther(current,file,progress,signal);
   signal.throwIfAborted();
   const label="对照 "+(current.scores.length-1);
   const value=await score(session,current,other.rows,label,progress,signal,other.excluded);
   signal.throwIfAborted();current.scores.push(value);storeHistory(value);retain(current);historyTable();
   current.selected=current.scores.length-1;
 });
}
function showScores(){
 if(!current)return;
 display("result",true);
 const scores=current.scores;
 const a=scores[0].totals,values=scores.map(({totals:s,mode:k})=>[k,...numberFields(s)]);
 update("outcome",a.failed?"页渡这组未能完成，仍可对照其他工具":a.eligible?"页渡对上 "+a.ok+" / "+a.eligible+" 条可核实标记":"这些标记没有唯一的目标页");
 $("scores").replaceChildren(totalsList(values,["输出方式","吻合","偏差","未带走","需查落点","无法归因","未认领输出"],true));
 const remarks=scores.filter(s=>s.error).map(s=>s.mode+"未完成。"+s.error);
 const valid=scores.filter(s=>!s.totals.failed),control=scores[1].totals;
 const av=valid[0]?.totals;
 if(av?.danger){
   remarks.push("被删页有 "+av.deleted+" 条，重复页有 "+av.repeated+" 条，都不计入吻合率。");
   if(av.deleted&&av.repeated)remarks.push("其中删掉的标记仍被写入新版的数量，"+valid.map(s=>s.mode+" "+s.totals.putDeleted+" 条").join("、")+"。");
 }
 if(control.eligible)remarks.push("同页复制直接按旧页码搬，"+(control.eligible===control.ok?"这组全部对上。":"这组对上 "+scores[1].totals.ok+" 条。"));
 if(av&&av.eligible===0)remarks.push("本组只看工具有没有在无法唯一确定的页面上放置标记。");
 if(mode==="raster")remarks.push("图片版已经失去文字层，按页码复制可能更合适。");
 if(scores.some(z=>z.totals.geometryOnly))remarks.push("有标记失去编号，已按唯一位置配对。");
 if(scores.some(z=>z.totals.extra))remarks.push("存在未能配对或不支持的输出，没法认领的原标记暂不判定。");
 update("verdict",remarks.join(""));
 $("which").replaceChildren(...scores.flatMap((v,k)=>v.totals.failed?[]:[new Option(v.mode,String(k))]));
 current.selected=current.selected||0;
 if(scores[current.selected]?.totals.failed)current.selected=scores.findIndex(s=>!s.totals.failed);
 display("compareView",current.selected>=0);
 if(current.selected>=0){$("which").value=String(current.selected);enableViewer()}
 enabled("next",!!current.exported);enabled("plain",!!current.control);
}
function selection(){return current.scores[Number($("which").value)||0]}
function enableViewer(){
 const items=selection().results;
 const filters=["off","hazard","open","held","ok","safe"];
 const bins=filters.map(s=>[s,items.filter(x=>x.status===s).length]).filter(x=>x[1]);
 $("filter").replaceChildren(...bins.map(([k,n])=>new Option(phrasing[k]+" · "+n,k)),new Option("全部 · "+items.length,"all"));
 listObjects();
}
function listObjects(){
 const t=$("filter").value;
 const seen=selection().results.filter(v=>t==="all"||v.status===t);
 $("one").replaceChildren(...seen.map(x=>new Option(String(x.m.index+1).padStart(3,"0")+"　"+nameOf(x.m.type)+" · 第 "+(x.m.page+1)+" 页",String(x.m.index))));
 showOne();
}
function showOne(){
 if(!current||task)return;
 const order=$("one"),pos=order.selectedIndex;
 enabled("prev",pos>0);enabled("forward",pos>=0&&pos+1<order.options.length);
 const row=selection().results[Number(order.value)];
 if(!row)return;
 const {m,targets,actual,proof,status,multi,identified}=row;
 let desc=targets.length===0?"原页不在新版。":targets.length>1?"新版第 "+targets.map(p=>p+1).join("、")+" 页是同一张原页。":"应在新版第 "+(targets[0]+1)+" 页。";
 if(actual){
   desc+="实际在第 "+(actual.page+1)+" 页。";
   if(multi>1)desc+="同一编号写了 "+multi+" 次，图中显示第一处。";
   if(!identified)desc+="未保留编号，按位置认领。";
   if(proof)desc+=proof+"吻合。";
   else if(multi<2&&targets.length===1&&targets[0]===actual.page)desc+=actual.type!==m.type?"标记类型改变。":"页码吻合，但范围或坐标不同。";
 }else desc+=status==="open"?"有输出无法按编号或位置配对。":"未发现这条标记。";
 $("detail").replaceChildren(el("b","",phrasing[status]),document.createTextNode(desc));
 update("beforeTitle","旧版第 "+(m.page+1)+" 页 · "+nameOf(m.type));
 const q=actual?.page??targets[0];
 update("afterTitle",q==null?"新版删去了这一页":actual?"输出位置 · 新版第 "+(q+1)+" 页":"原页在新版第 "+(q+1)+" 页 · "+(status==="open"?"未能配对":"未写入"));
 const token=++generation;
 $("left").hidden=true;$("right").hidden=true;
 const render=async()=>{
    if(token!==generation)return;
    await paintPage(session.old,m.page,m,$("left"),token);
    if(token!==generation)return;
    await paintPage(current.bytes,q,actual||(targets.length===1?m:null),$("right"),token,!actual);
 };
 paintQueue=paintQueue.then(render,render).catch(()=>{if(token===generation)warning("这页无法显示缩略图，位置核对表仍可使用。")});
}
function save(data,mime,name){
 const url=URL.createObjectURL(new Blob([data],{type:mime}));
 const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function keep(which){
 if(!current)return;
 const b=which==="old"?session.old:which==="new"?current.bytes:which==="control"?current.control:current.exported;
 if(b)save(b,"application/pdf","practice-"+mode+"-"+which+".pdf");
}
function spreadsheet(output,name){
 const str=output.map(r=>r.map(y=>'"'+String(y??"").replaceAll('"','""')+'"').join(",")).join("\r\n");
 save("\ufeff"+str+"\r\n","text/csv;charset=utf-8","practice-"+name+".csv");
}
function overview(){
 const output=[["引擎版本","练习","方式","状态","唯一目标","吻合","偏差","未带走","无唯一目标","删除标记","删除仍放置","重复标记","重复仍放置","无法归因","未认领输出","仅靠位置认领"]];
 for(const s of session.remember)output.push([$("version").textContent,s.case,s.tool,s.failed?"未完成":"已完成",s.eligible,s.ok,s.off,s.held,s.danger,s.deleted,s.putDeleted,s.repeated,s.putRepeated,s.open,s.extra,s.geometryOnly]);
 spreadsheet(output,"summary");
}
function csv(){
 const output=[["练习","方式","编号","类型","原页","对应页","输出页","同编号输出数","状态","位置依据","保留编号"]];
 for(const entry of current.scores){
   if(entry.totals.failed)output.push([mode,entry.mode,"","","","","","","未完成","",""]);
   for(const r of entry.results){
   output.push([mode,entry.mode,r.m.id,r.m.type,r.m.page+1,r.targets.map(x=>x+1).join(" "),r.actual?r.actual.page+1:"",r.multi,phrasing[r.status],r.proof,r.identified?"是":"否"]);
 }
 }
 spreadsheet(output,mode);
}
function button(id,handler){$(id).addEventListener("click",handler)}
for(const [id,title]of cases){
 const b=el("button");b.dataset.key=id;b.append(el("span","",String($("cases").children.length+1).padStart(2,"0")),title);
 b.addEventListener("click",()=>{if(!task)switchMode(id)});
 $("cases").append(b);
}
button("pick",()=>$("source").click());
button("example",()=>sample("demoA","讲义样本"));
button("penexample",()=>sample("inkA","手写观察图"));
button("again",reset);button("cancel",()=>{enabled("cancel",false);task?.abort()});
button("begin",()=>perform(apply));button("replay",()=>perform(allScenarios));
button("saveA",()=>keep("old"));button("saveB",()=>keep("new"));button("next",()=>keep("result"));button("plain",()=>keep("control"));button("saveRuns",overview);
button("other",()=>$("foreign").click());button("csv",csv);
button("prev",()=>{$("one").selectedIndex--;showOne()});
button("forward",()=>{$("one").selectedIndex++;showOne()});
$("source").onchange=e=>{const t=e.target.files[0];e.target.value="";if(t)input(t)};
$("foreign").onchange=e=>{const t=e.target.files[0];e.target.value="";if(t)supplement(t)};
$("one").onchange=showOne;
$("filter").onchange=listObjects;
$("which").onchange=()=>{current.selected=Number($("which").value);enableViewer()};
window.addEventListener("dragover",e=>{e.preventDefault();if(!task&&!session)document.body.classList.add("over")});
window.addEventListener("dragleave",()=>document.body.classList.remove("over"));
window.addEventListener("drop",e=>{
 e.preventDefault();document.body.classList.remove("over");
 if(task||session)return;
 const list=e.dataTransfer?.files;if(list?.length===1)input(list[0]);else warning("请只拖入一份带批注的 PDF。");
});
})();
