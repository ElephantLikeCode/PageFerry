// Annotation-only export. In particular, don't rewrite a target with a
// signature marker. Nothing in this module validates a digital signature.
// No document path, remote href, rich text, actions, JS or form values.
const XF_NS="http://ns.adobe.com/xfdf/";
function xfText(s){
  const str=tidy(String(s??"")).replace(/\r\n?/g,"\n");
  if(/[\uD800-\uDFFF\uFFFE\uFFFF]/u.test(str))throw Error("笔记含有 XML 不支持的字符。请检查标记和署名。");
  return str;
}
async function writeXFDF({b,rows}){
  const keep=rows.filter(r=>r.action==="keep");
  if(!keep.length)throw Error("请先确认要带走的批注。");
  if(keep.some(r=>!writableType(r.type)||r.strokes))throw Error("XFDF 仅支持文字标记、便签和回复。请用未签名的工作副本保留手写、图形或文本框。");
  const xml=document.implementation.createDocument(XF_NS,"xfdf");
  const add=(parent,name)=>parent.appendChild(xml.createElementNS(XF_NS,name));
  xml.documentElement.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");
  const container=add(xml.documentElement,"annots");
  const expected=[];
  const now=pdfTime();
  const emit=(p,info,kind,q,body,replyTo=null)=>{
    const pin=kind==="Text";
    const tag=kind.toLowerCase(),nm=nameFor(expected.length);
    const a=add(container,tag),bb=viewportBounds(q);
    const rect=pin?bb:[bb[0]-.8,bb[1]-.8,bb[2]+.8,bb[3]+.8];
    const nums=v=>v.map(num).join(",");
    const rgb="#"+info.color.map(x=>Math.round(Math.max(0,Math.min(x,1))*255).toString(16).padStart(2,"0")).join("").toUpperCase();
    const attributes={page:String(p),rect:nums(rect),name:nm,title:info.author||"",flags:"print",
      color:rgb,opacity:num(Math.min(1,Math.max(.07,info.opacity))),subject:info.subject||"",date:now,
      creationdate:info.created||info.modified||now};
    if(pin)attributes.icon="Comment";else attributes.coords=nums(q);
    if(replyTo){attributes.inreplyto=replyTo;attributes.replyType="R"}
    for(const [k,v] of Object.entries(attributes))a.setAttribute(k,xfText(v));
    add(a,"contents").textContent=xfText(body);
    expected.push({tag,attributes,body:xfText(body)});
    return nm;
  };
  for(const [j,r] of keep.entries()){
    const s=chosen(r);
    if(!validTarget(b,r,s))throw Error("有一条批注缺少有效位置。");
    const q=await destination(b,s,r);
    if(!checkQuads(b,s,q))throw Error("标记超出页面。");
    const parent=emit(s.page,r,r.type,q,r.body);
    if(s.tail){
      const tail=await destination(b,s.tail);
      if(!checkQuads(b,s.tail,tail))throw Error("后一段标记超出页面。");
      emit(s.tail.page,r,r.type,tail,"");
    }
    const bb=viewportBounds(q),pg=b.pages[s.page].view;
    const ids=new Map([[r.id,parent]]);
    // Resolve parent names in any source object order.
    const pending=r.replies.slice();
    while(pending.length){
      const k=pending.findIndex(m=>ids.has(m.replyTo));
      if(k<0)throw Error("批注的回复链不完整。");
      const [info]=pending.splice(k,1);
      const x=Math.max(pg[0]+2,pg[2]-21),y=Math.max(pg[1],Math.min(pg[3]-18,bb[3]-17-ids.size*17));
      ids.set(info.id,emit(s.page,info,"Text",rectQuad([x,y,x+16,y+16]),info.body,ids.get(info.replyTo)));
    }
    if(j%40===39)await nextPaint();
  }
  const result='<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(xml);
  const verified=new DOMParser().parseFromString(result,"application/xml");
  const annots=verified.documentElement.firstElementChild?.children;
  if(verified.documentElement.namespaceURI!==XF_NS||annots?.length!==expected.length)throw Error("批注文件未通过结构核对。");
  for(const [i,q]of expected.entries()){
    const node=annots[i];
    if(node.localName!==q.tag||node.firstElementChild?.textContent!==q.body||
      Object.entries(q.attributes).some(([key,v])=>node.getAttribute(key)!==xfText(v)))
      throw Error("批注文件回读核对失败，未下载。");
  }
  return {result,count:expected.length};
}
async function exportXFDF(){
  if(exporting)return;
  exporting=true;
  $("modalX").disabled=true;
  try{
    const {result,count}=await writeXFDF(project);
    const filename=fileBase()+"-批注.xfdf";
    const save=()=>saveBlob(result,"application/vnd.adobe.xfdf",filename);
    save();
    modal("已生成独立批注",'<p>已回读 '+count+' 个标记。打开对应的新版 PDF，在支持 XFDF 的阅读器里选择导入批注。</p>'+
      '<p>页渡没有改动 PDF。能否导入取决于阅读器和文档权限。请在原件之外的工作副本上操作，签名文件建议先征得签署方同意。</p>'+
      '<p class="saveName">'+esc(filename)+'</p>',
      [["保存进度",saveSession],["重新下载",save,"soft","xfAgain"],["返回清单",closeModal,"primary"]]);
  }catch(e){
    modal("未能导出批注","<p>"+esc(reportError(e))+"</p>",[["返回选项",exportOptions]]);
  }finally{exporting=false;$("modalX").disabled=false}
}
