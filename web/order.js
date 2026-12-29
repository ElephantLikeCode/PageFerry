// The ordering hypothesis is presented to the reader. None of these
// choices may enter automatic, "confirm unchanged", or a silent restore.
function suggestedOrder(a,b,left,right,pair){
  const empty=[];
  if(!a.core.orderedSurfaces||left.length!==a.count||right.length!==b.count||
     a.failed.length||b.failed.length||b.signed||b.outputUnavailable)return empty;
  // At least two genuinely identifiable, non-blank sheets must establish
  // which file the pads belong to. Fingerprints alone cannot distinguish
  // a workbook made entirely of identical forms.
  if(pair.filter((k,i)=>k>=0&&left[i].startsWith("full/")).length<2)return empty;
  const order=JSON.parse(a.core.orderedSurfaces(JSON.stringify(left),JSON.stringify(right)));
  if(order.length!==left.length)return empty;
  return order.every((j,i)=>{
    if(!Number.isInteger(j)||j<0||j>=right.length||left[i]!==right[j]||i>0&&j<=order[i-1])return false;
    const p=a.pages[i],q=b.pages[j];
    return equalView(p,q)&&p.rotation===q.rotation&&p.raw===q.raw&&p.text===q.text;
  })?order:empty;
}
// Some notebooks consist solely of identical paper. In this case the
// reader may supply one page AND explicitly confirm a continuous range.
// Do not guess the anchor or extend a previous choice during automatic use.
function byPaper(work,anchor){
  if(!anchor)return work?.b?.sheetOrder||[];
  const {a,b}=work,loc=chosen(anchor),ids=b.sheetIDs;
  if(!ids||!loc||!anchor.manual||anchor.action||anchor.byRule||anchor.status!=="review"||
    anchor.reason!=="ink_choose"||!anchor.pens||b.signed||b.outputUnavailable||
    a.failed.length||b.failed.length||!validPatch(b,anchor,loc))return [];
  const delta=loc.page-anchor.page;
  if(!Number.isInteger(delta)||delta<0||delta+a.count>b.count||ids.left.length!==a.count||
    ids.right.length!==b.count)return [];
  const order=[];
  for(let i=0;i<a.count;i++){
    const j=i+delta,p=a.pages[i],q=b.pages[j];
    if(!ids.left[i]||ids.left[i]!==ids.right[j]||!equalView(p,q)||
       p.rotation!==q.rotation||p.raw!==q.raw||p.text!==q.text)return [];
    order.push(j);
  }
  return order;
}
function orderOptions(work,subset=()=>true,anchor=null){
  const order=byPaper(work,anchor),targets=[];
  if(!order.length)return [];
  for(const row of work.rows){
    const dest=chosen(row);
    if(!row.pens)continue;
    const page=order[row.page];
    if(dest&&row.action!=="skip"&&dest.page!==page)return [];
    if(!subset(row)||row.action||(row!==anchor&&(row.manual||row.chosen!==-1))||row.reason!=="ink_choose"||
       row.status!=="review"||row.batch||row.byRule)continue;
    const option=row.choices.findIndex(c=>c.exact&&c.to?.page===page&&validPatch(work.b,row,c.to));
    if(option<0||row===anchor&&row.chosen!==option)continue;
    targets.push({row,page,option,count:row.strokes.length});
  }
  if(!targets.length||anchor&&(!targets.some(t=>t.row===anchor)||orderCount(targets)<2))return [];
  // Perform a final collision check against both held and accepted groups.
  const pending=new Set(targets.map(t=>t.row)),taken=[];
  for(const r of work.rows){
    if(!r.pens||!pending.has(r)&&r.action!=="keep")continue;
    const page=pending.has(r)?order[r.page]:chosen(r)?.page;
    if(!Number.isInteger(page)||taken.some(x=>conflicts(r,page,x.r,x.page)))return [];
    taken.push({r,page});
  }
  return targets;
}
function orderCount(items){
  return new Set(items.map(t=>t.row.page)).size;
}
function orderLink(row){
  const anchor=row.manual?row:null;
  const list=orderOptions(project,matchesMode,anchor);
  if(!list.some(t=>t.row===row))return "";
  const n=orderCount(list);
  if(n<2&&row.choices.length<2)return "";
  return '<p class="orderLink"><button class="textLink" id="inspectOrder">'+(anchor?"按所选页码核对":"按原顺序核对")+(n>1?" "+n+" 页":"页码")+'</button></p>';
}
function acceptOrder(work,items,anchor=null){
  const order=byPaper(work,anchor);
  for(const t of items){
    if(t.row.action||(t.row!==anchor&&(t.row.chosen!==-1||t.row.manual))||t.row.batch||!t.row.pens||
       order[t.row.page]!==t.page||t.row.choices[t.option]?.to?.page!==t.page||
       !validPatch(work.b,t.row,t.row.choices[t.option].to))throw Error("候选已经改变，请再次核对页码。");
  }
  const at=new Map(items.map(z=>[z.row,z.option]));
  applyRows(items.map(t=>t.row),row=>{
    row.chosen=at.get(row);row.action="keep";row.manual=true;row.byRule=false;
  });
}
function inspectOrder(){
  const anchor=rowAt().manual?rowAt():null;
  const group=orderOptions(project,matchesMode,anchor),work=project;
  if(!group.length)return;
  const n=orderCount(group),marks=group.reduce((s,t)=>s+t.count,0);
  const cells=new Map();
  for(const t of group){
    const i=t.row.page;
    if(!cells.has(i))cells.set(i,{page:t.page,count:0});
    cells.get(i).count+=t.count;
  }
  const rows=[...cells].sort((a,b)=>a[0]-b[0]).map(([i,v])=>
    '<tr><td>第 '+(i+1)+' 页</td><td>第 '+(v.page+1)+' 页</td><td>'+v.count+' 个</td></tr>').join("");
  const extra=work.b.count-work.a.count;
  const intro=extra?"新版多了 "+extra+" 页。":"两份文件页数相同。";
  const premise=anchor?"你把旧版第 "+(anchor.page+1)+" 页对应到新版第 "+(chosen(anchor).page+1)+
      " 页。下表按这个位置推算。底纸相同，程序无法验证顺序。确定中间没有增删或换页时，才一起保留。":
      intro+"保留原顺序时，整本只有一种排法。相同底纸之间换过顺序，程序看不出来。";
  modal(anchor?"这些页也连续吗？":"这些页的顺序变过吗？",'<p>'+premise+'</p>'+
    '<table class="orderTable"><thead><tr><th>旧版</th><th>新版</th><th>标记数</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p>这 '+n+' 页共有 '+marks+' 个标记。仅处理表中列出的页，可整批撤销。</p>',
    [["逐页选择",closeModal],[(anchor?"连续，保留":"顺序没变，保留")+(n>1?" "+n+" 页":"这一页"),()=>{
      const updated=orderOptions(project,matchesMode,anchor);
      if(project!==work||updated.length!==group.length||updated.some((t,i)=>t.row!==group[i].row||t.page!==group[i].page||t.option!==group[i].option)){
        closeModal();toast("候选已经改变，请再次核对。");return;
      }
      closeModal();acceptOrder(work,group,anchor);
      toast("已按你确认的顺序保留 "+n+" 页，可整批撤销。");
    },"primary","acceptSheetOrder"]]);
}
