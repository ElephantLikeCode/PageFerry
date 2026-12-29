// A mark in a PDF review may be a collection of objects. Treat a grouped
// strikeout and the corresponding insertion as one decision. A separate
// Text reply is still a reply. ISO 32000-1, 12.5.6.2.
function editorialRows(a,rows){
  const byID=new Map(rows.map(r=>[r.id,r]));
  const kids=new Map(),skip=new Set();
  for(const r of rows){
    if(r.paper?.role!=="Group")continue;
    const parent=byID.get(r.paper.parent);
    if(!parent||parent===r){
      r.brokenEdit=true;
      continue;
    }
    if(!kids.has(parent))kids.set(parent,[]);
    kids.get(parent).push(r);
  }
  for(const [parent,items]of kids){
    if(parent.type!=="Caret"||parent.replyTo||items.some(r=>r.type!=="StrikeOut"||r.page!==parent.page||
      r.replies.length||kids.has(r))){
      parent.brokenEdit=true;
      for(const r of items)r.brokenEdit=true;
      continue;
    }
    parent.components=items;
    for(const r of items){
      skip.add(r);
      // PDF.js presents the parent values for a group. Keep the subordinate
      // strings from the source for lossless readback of that dictionary.
      r.author=tidy(r.paper.author||"");
      r.body=tidy(r.paper.body||"");
    }
    const fragments=items.map(r=>clipText(a,r.from)).filter(Boolean);
    parent.replaced=fragments.join(" … ");
    parent.labelText=parent.replaced?"替换「"+parent.replaced+"」":"成组替换";
  }
  return rows.filter(r=>!skip.has(r));
}
function editorialBox(book,r){
  const p=r.paper,bb=p?.rect,page=book.pages[r.page].view;
  if(!p||p.blocked||!bb||bb.length!==4||!bb.every(finiteInk)||
    p.flags<0||p.flags>28||(p.flags&~28)||!(p.alpha>0&&p.alpha<=1)||
    p.color&&(![0,1,3,4].includes(p.color.length)||p.color.some(q=>q<0||q>1))||
    [p.name,p.task,p.symbol,p.role,p.parent].includes("?"))return null;
  const [l,b,h,t]=bb;
  if(l<page[0]-.01||b<page[1]-.01||h>page[2]+.01||t>page[3]+.01||
    h-l<.2||t-b<.2||!checkQuads(book,{page:r.page},rectQuad(bb)))return null;
  if(p.margin&&(p.margin.length!==4||p.margin.some(x=>!finiteInk(x)||x<0)||
      p.margin[0]+p.margin[2]>=h-l||p.margin[1]+p.margin[3]>=t-b))return null;
  if(r.type==="Text"&&(!r.body||p.margin||p.symbol||p.task))return null;
  if(r.type==="Caret"&&(p.symbol&&!["None","P"].includes(p.symbol)||p.name))return null;
  return bb;
}
function atSamePlace(other,r){
  if(other.type!==r.type)return false;
  const field=r.paper.rect,here=other.paper?.rect;
  if(!here||here.length!==4||other.body&&other.body===r.body&&other.author===r.author)return true;
  const [a,b,c,d]=field;
  return here[0]<=c+1&&here[2]>=a-1&&here[1]<=d+1&&here[3]>=b-1;
}
function validEdit(a,b,r,page){
  if(r.brokenEdit||r.replyTo||r.paper?.role||!editorialBox(a,r))return false;
  const all=[r,...(r.components||[]),...r.replies];
  const nodes=new Map([r,...r.replies].map(q=>[q.id,q]));
  if(nodes.size!==r.replies.length+1)return false;
  for(const item of all){
    if(item.page!==r.page||!editorialBox(a,item)||
      b.existing.some(m=>m.page===page&&atSamePlace(m,item)))return false;
  }
  for(const c of r.components||[]){
    if(c.paper.parent!==r.id||c.paper.role!=="Group"||!c.anchored||!safeQuad(c.quad)||
      !checkQuads(b,{page},c.quad)||c.paper.symbol||c.paper.margin||c.paper.name)return false;
  }
  for(const child of r.replies){
    const trail=new Set();
    let t=child;
    while(t!==r){
      if(!t||t.type!=="Text"||(!["","R"].includes(t.paper.role))||!t.replyTo||
        t.paper.parent!==t.replyTo||trail.has(t.id))return false;
      trail.add(t.id);t=nodes.get(t.replyTo);
    }
  }
  return true;
}
async function editorialPlans(a,b,rows,plans,progress,signal){
  const pending=[];
  const hold=(r,reason)=>plans.set(r,{status:"unsupported",reason,risks:[reason],choices:[]});
  for(const r of rows){
    if(r.brokenEdit){hold(r,"edit_link");continue}
    if(r.type==="Caret")hold(r,"edit_hold");
    if(r.type==="Caret"||r.type==="Text")pending.push(r);
  }
  if(!pending.length||a.failed.length||b.failed.length||b.signed||b.outputUnavailable)return;
  // Only unique pages with actual, varied text can place a free-standing
  // note without a human choosing a position. Never rely on a page number.
  const witness=p=>p.text.length>=80&&new Set(p.text.slice(0,2048)).size>=13?p.text:"";
  const map=pairPages(a.core,a.pages.map(witness),b.pages.map(witness));
  const seen=new Map();
  for(const [index,r]of pending.entries()){
    signal?.throwIfAborted();
    const i=r.page,j=map[i];
    if(!(j>=0)||!validEdit(a,b,r,j))continue;
    if(!seen.has(i)){
      progress?.(index+1,pending.length,"sheets");
      try{seen.set(i,await proveSheet(a,i,b,j,signal))}
      catch{signal?.throwIfAborted();seen.set(i,false)}
    }
    if(!seen.get(i))continue;
    const reason=r.type==="Text"?"note_sheet":r.components?"edit_sheet":"caret_sheet";
    if(r.type==="Caret"&&r.paper.symbol==="P")r.labelText="另起一段"+(r.labelText?" · "+r.labelText:"");
    const label=r.type==="Text"?r.body:r.labelText||r.body||"插入位置";
    plans.set(r,confirmedPlacement(a,b,r,j,reason,label,rectQuad(r.paper.rect)));
    r.onPaper=true;
    if((index&31)===31)await nextPaint();
  }
}

// Construct fresh annotation objects. Never copy an arbitrary dictionary,
// rich text, an appearance stream, a URL or an action from the source.
function paragraphPath(w,h,band,rgb){
  const size=Math.min(w*.91,band*.93);
  const u=num(size);
  return ["q",u+" 0 0 "+u+" "+num((w-size)*.5)+" "+num(h-(size+band)*.5)+" cm",
    rgb+" rg","0.49 0.07 0.105 0.81 re 0.70 0.07 0.105 0.81 re f",
    "0.88 0.93 m 0.42 0.93 l 0.04 0.93 0.04 0.38 0.43 0.38 c 0.52 0.38 l 0.52 0.835 l 0.88 0.835 l h f Q"].join("\n");
}
function caretSign(ctx,member){
  const p=member.paper,[l,b,r,t]=p.rect,[a,c,d,e]=p.margin||[0,0,0,0];
  const w=r-l,h=t-b;
  const state={Type:"ExtGState",ca:p.alpha,CA:p.alpha};
  const rgb=member.color.map(num).join(" ");
  // Draw the paragraph symbol (/Sy /P) with paths only. No fonts
  // from the original document, and no embedded program or action.
  const para=p.symbol==="P",margin=para&&e>h*.30;
  const top=para&&!margin?c+(h-e-c)*.40:c+(h-e-c)*.89;
  const marker=para?paragraphPath(w,h,margin?e:h*.52,rgb):"";
  const ops=["q /Mark gs",marker,rgb+" RG","1 J 1 j",num(Math.max(para ? .07 : .4,Math.min(w,h)*(para ? .073 : .13)))+" w",
    num(a+(w-d-a)*.09)+" "+num(c+(h-e-c)*.10)+" m",
    num((a+w-d)*.5)+" "+num(top)+" l",
    num(a+(w-d-a)*.91)+" "+num(c+(h-e-c)*.10)+" l S Q"].join("\n")+"\n";
  return ctx.register(ctx.flateStream(ops,{Type:"XObject",Subtype:"Form",BBox:[0,0,w,h],
    Resources:{ExtGState:{Mark:state}}}));
}
function writeEditorial(ctx,page,common,r,index,nm,s,check){
  const ids=new Map();
  const roles=[r,...(r.components||[]),...r.replies];
  for(const n of roles)ids.set(n.id,ctx.nextRef());
  if(ids.size!==roles.length)throw Error("批注的关联标识重复，已阻止导出。");
  for(const [j,row]of roles.entries()){
    const a=row.paper;
    const uid=j?nameFor(index+"-part-"+j):nm;
    const parent=a.parent?ids.get(a.parent):null;
    if(j&&!parent)throw Error("一条修改缺少原来的关联批注，已阻止导出。");
    const group=a.role==="Group";
    const spec={...common(row,uid),Subtype:row.type,Rect:a.rect,F:a.flags,C:a.color||undefined,CA:a.alpha,
      IT:a.task||undefined,IRT:parent||undefined,RT:parent?(group?"Group":"R"):undefined};
    const wanted={name:uid,p:s.page,kind:row.type,body:row.body,author:row.author,
      paper:{...a,parent:parent?parent.toString().replace(/ 0 R$/,"R"):"",role:parent?(group?"Group":"R"):""}};
    if(row.type==="Text"){
      spec.Name=a.name||"Note";spec.Open=false;
    }else if(row.type==="Caret"){
      spec.RD=a.margin||undefined;spec.Sy=a.symbol||undefined;
      spec.AP={N:caretSign(ctx,row)};
    }else if(row.type==="StrikeOut"&&group){
      spec.QuadPoints=row.quad;
      spec.AP={N:appearance(ctx,row.quad,"StrikeOut",row.color,a.alpha,a.rect)};
      wanted.quads=row.quad;
    }else throw Error("修改标记的类型不受支持。");
    const ref=ids.get(row.id);
    ctx.assign(ref,ctx.obj(spec));putAnnotation(page,ref);
    check.push(wanted);
  }
}
function editorialReadback(item,n){
  const a=item.paper,b=n.pfPaper;
  const equal=(left,right)=>(left==null&&right==null)||
    (left?.length===right?.length&&!!left&&left.every((v,k)=>Math.abs(v-right[k])<.0001));
  if(!b||b.blocked||a.role!==b.role||a.parent!==b.parent||a.flags!==b.flags||
    a.task!==b.task||a.symbol!==b.symbol||a.name&&a.name!==b.name||
    !equal(a.rect,b.rect)||!equal(a.color,b.color)||!equal(a.margin,b.margin)||
    Math.abs(b.alpha-a.alpha)>.0001||item.quads&&!equal(item.quads,n.pfQuad))return false;
  const plain=v=>tidy(v||"").replace(/\r\n?/g,"\n");
  const author=b.author??readText(n.titleObj),body=b.body??readText(n.contentsObj);
  return plain(author)===plain(item.author)&&plain(body)===plain(item.body);
}

// For a note on a verified page, one view is more useful than repeating
// its message under the two file names and again above every reply.
function paperSummary(row,s){
  const page=(id,tag,k)=>'<button class="sheetLink" id="zoom'+id+'" aria-label="查看'+tag+'第 '+(k+1)+' 页原稿"><b>'+tag+'</b><span>第 '+(k+1)+' 页</span>'+icon("area")+'</button>';
  return '<figure class="verifiedSpot"><figcaption>'+page("old","旧版",row.page)+'<span aria-hidden="true">→</span>'+page("new","新版",s.page)+
    '<small>位置示意</small></figcaption><button class="crop" id="cropnew" aria-label="放大查看新版落点"><canvas id="canvasnew"></canvas></button></figure>';
}
function markSpot(ctx,view,row,x,y){
  const at=q=>viewQuads(view,q);
  const [l,t,r,b]=viewportBounds(at(rectQuad(row.paper.rect)));
  ctx.save();
  ctx.translate(-x,-y);
  ctx.lineWidth=Math.max(1.8,view.scale*1.35);
  ctx.lineJoin="round";ctx.lineCap="round";
  ctx.strokeStyle="#1141b4";ctx.fillStyle="#fff9df";
  if(row.type==="Text"){
    const tip=Math.min(b-t,r-l)*.23;
    ctx.beginPath();ctx.moveTo(l,t);ctx.lineTo(r,t);ctx.lineTo(r,b-tip);ctx.lineTo(r-tip,b);
    ctx.lineTo(l,b);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(r-tip,b);ctx.lineTo(r-tip,b-tip);ctx.lineTo(r,b-tip);ctx.stroke();
    for(const f of [.30,.53]){
      ctx.beginPath();ctx.moveTo(l+(r-l)*.21,t+(b-t)*f);
      ctx.lineTo(l+(r-l)*(f<.4 ? .78 : .60),t+(b-t)*f);ctx.stroke();
    }
  }else{
    ctx.strokeStyle="#b7341b";
    const para=row.paper.symbol==="P";
    if(para){
      ctx.font=Math.max(3,Math.min(r-l,(b-t)*.54))+"px serif";
      ctx.fillStyle=ctx.strokeStyle;ctx.textAlign="center";ctx.textBaseline="top";
      ctx.fillText("¶",(l+r)/2,t);
    }
    ctx.beginPath();ctx.moveTo(l,b);ctx.lineTo((l+r)/2,para?t+(b-t)*.59:t);ctx.lineTo(r,b);ctx.stroke();
    for(const sub of row.components||[]){
      const a=at(sub.quad);
      for(let j=0;j<a.length;j+=8){
        ctx.beginPath();ctx.moveTo((a[j]+a[j+4])*.5,(a[j+1]+a[j+5])*.5);
        ctx.lineTo((a[j+2]+a[j+6])*.5,(a[j+3]+a[j+7])*.5);ctx.stroke();
      }
    }
  }
  ctx.restore();
}
