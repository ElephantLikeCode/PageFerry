// Offline reader build. Treat F as a PDF attribute, never an access control.
// We may carry restricted material only unchanged on a verified page.
// No evidence for hidden/conditional visibility or unknown bits is trusted.
function sourceMarkPolicy(item){
  const value=item.pfFlagBits;
  if(!Number.isSafeInteger(value)||value<0||value>1023||item.pfConditional||(value&291))return {hold:true};
  return {value,locked:!!(value&(64|128|512))};
}
function originalParts(row){
  const out=[],seen=new Set(),todo=[row];
  for(let i=0;i<todo.length;i++){
    const n=todo[i];
    if(!n||seen.has(n))continue;
    seen.add(n);
    if(!n.strokes)out.push(n);
    if(n.strokes)for(const entry of n.strokes)todo.push(entry);
    if(n.replies)for(const entry of n.replies)todo.push(entry);
    if(n.components)for(const entry of n.components)todo.push(entry);
  }
  return out;
}
function guardReaderRows(rows,b){
  for(const r of rows){
    const pieces=originalParts(r),anyLock=pieces.some(p=>p.readerPolicy?.locked);
    const hidden=pieces.some(p=>p.readerPolicy?.hold);
    const outputOnly=!!(b.signed||b.outputUnavailable);
    r.readerLocked=anyLock;
    const allow=anyLock&&r.status==="same"&&r.chosen===0&&!!r.choices[0]?.to&&!r.choices[0].to.tail;
    if(!hidden&&(!anyLock||(allow&&!outputOnly))){
      if(anyLock)r.readerAnchor=spanKey(r.choices[0].to);
      continue;
    }
    // Keep the original book untouched. Remove writable choices for this group.
    r.readerHold=true;
    r.reason=hidden?"flag_visibility":outputOnly?"flag_sidecar":"flag_position";
    r.preselect=r.batch=false;
    r.action="";r.chosen=-1;r.choices=[];r.status="unsupported";r.risks=[r.reason];
    r.inkPlacement=null;r.reorder=null;
    if(r.pens)r.pens=null;
  }
}
function guardedOutput(row,sidecar){
  if(row.readerHold)throw Error("含有未能安全保留的显示或保护属性，不能写入。请保留旧版。");
  if(row.readerLocked&&(row.manual||row.body!==row.originalBody||!chosen(row)||spanKey(chosen(row))!==row.readerAnchor)){
    throw Error("受限批注的内容或位置发生变化。请撤销修改或跳过。");
  }
  for(const p of originalParts(row)){
    if(p.readerPolicy?.hold)throw Error("这组标记有受限的显示属性。请保留旧版。");
    if(p.readerPolicy?.locked&&sidecar)throw Error("XFDF 在不同阅读器中可能丢失锁定属性。请选择 PDF 副本或跳过带锁的批注。");
  }
}
function carryFlag(info,name,destination){
  const val=info.readerPolicy?.value;
  if(info.readerPolicy?.hold||!Number.isSafeInteger(val))throw Error("读不到完整的原始批注标志。请保留旧版。");
  destination.set(name,val);
  return val;
}
function exchangeFlags(info){
  const v=info.readerPolicy?.value;
  if(!Number.isSafeInteger(v)||v<0||v>28||(v&3))throw Error("批注标志无法完整写入 XFDF，请改用 PDF 副本。");
  return [[4,"print"],[8,"nozoom"],[16,"norotate"]].filter(([bit])=>v&bit).map(([,name])=>name).join(",");
}
function readerAdvice(row){
  if(row.reason==="flag_visibility")return "这项或其中的回复含隐藏、分层显示或无法识别的属性。整组留在旧版，避免在新文件中意外显示。";
  if(row.reason==="flag_sidecar")return "这项或回复有锁定或只读属性。目标文件只允许导出单独的批注，无法可靠传递限制，整组保留在旧版。";
  if(row.reason==="flag_position")return "这项或其中的回复受保护。未核对到一致的位置，整组保留在旧版。";
  if(row.readerLocked)return "保留原有的只读或锁定属性。不能在这里改写或换位置。";
  return "";
}

// The MoonBit comparison supplies the changed tokens. Preserve the two original
// strings; refine their highlighting only. Never alter matcher offsets or scores.
function letterPair(before,after){
  if(!before||!after||before===after||before.length>160||after.length>160)return;
  if(!globalThis.Intl?.Segmenter)return;
  const breaker=new Intl.Segmenter(undefined,{granularity:"grapheme"});
  const split=s=>Array.from(breaker.segment(s),x=>x.segment);
  const a=split(before),b=split(after);
  let l=0,r=0;
  const lim=Math.min(a.length,b.length);
  while(l<lim&&a[l]===b[l])l++;
  while(l+r<lim&&a.at(-r-1)===b.at(-r-1))r++;
  if(!l&&!r)return;
  const inner=x=>x.slice(l,x.length-r).join("");
  const x=inner(a),y=inner(b);
  if(!x.trim()&&!y.trim())return;
  const pre=a.slice(0,l).join(""),post=a.slice(a.length-r).join("");
  return {pre,post,before:x,after:y};
}
function letterHint(d){
  const q=letterPair(d.before,d.after)||d;
  if(!q||!q.before||!q.after||q.before===q.after||q.before.length>9||q.after.length>9)return "";
  if(!q.before.trim()||!q.after.trim()||/[\r\n]/.test(q.before+q.after))return "";
  const digits=/[\p{N}]/u.test(q.before+q.after);
  const backwards=q.before.length===2&&q.before===Array.from(q.after).reverse().join("");
  return (backwards?"顺序变了":digits?"数字有变":"字面有变")+"，从「"+q.before+"」变为「"+q.after+"」。";
}
function markLetters(d,key){
  if(d.same)return esc(d[key]);
  const mark=v=>v?"<mark>"+esc(v)+"</mark>":"";
  const q=letterPair(d.before,d.after);
  return q?esc(q.pre)+mark(q[key])+esc(q.post):mark(d[key]);
}

function readingCorrection(r,s){
  if(!s||r.strokes||!r.from||r.type==="Text"||r.patch)return "";
  const source=clipText(project.a,r.from),target=clipText(project.b,s);
  if(!source||!target||source===target||Math.max(source.length,target.length)>640)return "";
  const diffs=JSON.parse(project.a.core.comparison(source,target)).parts.filter(d=>!d.same);
  return diffs.length===1?letterHint(diffs[0]):"";
}
