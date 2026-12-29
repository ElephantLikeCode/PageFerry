// Read the actual output PDF. The verifier knows each registered name
// across every touched page, including replies, fragments and ink.
// Existing notes without an ID are allowed. Do not log names or bodies.
function savedMarkMatches(item,n){
  if(!zReadBack(item,n)||n.pfFlagBits!==item.readerFlags||n.pfConditional||
     n.subtype!==item.kind||item.paint&&(!n.hasAppearance||n.annotationFlags!==708)||
     item.kind==="FreeText"&&!n.hasAppearance)return false;
  if(item.paper)return editorialReadback(item,n);
  if(!citation.noteMatches(item.kind,n.subtype,item.author,readText(n.titleObj),
     item.body,readText(n.contentsObj),!!n.hasAppearance))return false;
  if(item.geometry)return !!n.pfGeometry&&citation.sameTrace(item.geometry,n.pfGeometry,false);
  if(item.strokes){
    return !!n.hasAppearance&&n.inkLists?.length===item.strokes.length&&
      item.strokes.every((v,i)=>!!n.inkLists[i]&&citation.sameTrace(v,n.inkLists[i],true));
  }
  if(item.quads)return !!n.pfQuad&&citation.sameTrace(item.quads,n.pfQuad,false);
  return (n.inReplyTo||null)===(item.parent||null);
}
async function verifyCopy(bytes,b,check){
  const {load}=await engine();
  const task=load(bytes);
  try{
    const doc=await task.promise;
    if(doc.numPages!==b.count)throw Error("导出副本页数不一致。");
    const audit=citation.exportAudit(doc.numPages);
    const touched=new Set();
    for(const item of check){
      if(!Number.isInteger(item.p)||item.p<0||item.p>=doc.numPages||typeof item.name!=="string"||
         !citation.auditExpect(audit,item.p,item.name))throw Error("导出清单有重复标识或无效页码，已停止导出。");
      touched.add(item.p);
    }
    for(const item of b.existing){
      if(touched.has(item.page)&&!citation.auditRetain(audit,item.page))throw Error("原页批注数量异常，已停止导出。");
    }
    if(!citation.auditSeal(audit))throw Error("未能确认导出清单，已停止导出。");
    for(const p of touched){
      const page=await doc.getPage(p+1);
      try{
        const notes=(await page.getAnnotations({intent:"any"})).filter(x=>!skipTypes.has(x.subtype));
        const missing=()=>Error("第 "+(p+1)+" 页有批注未能完整写出。");
        const conflict=()=>Error("第 "+(p+1)+" 页的批注回读核对失败。未生成可能不完整的文件。");
        if(!citation.auditOpen(audit,p,notes.length))throw missing();
        for(const note of notes){
          const index=citation.auditLookup(audit,typeof note.pfName==="string"?note.pfName:"");
          if(index===-1)continue;
          if(index<0||index>=check.length||
             !citation.auditRecord(audit,index,savedMarkMatches(check[index],note)))throw conflict();
        }
        if(!citation.auditClose(audit))throw missing();
      }finally{page.cleanup()}
    }
    if(!citation.auditComplete(audit))throw Error("导出清单中仍有批注未经核对，已停止导出。");
  }finally{await task.destroy().catch(()=>{})}
}
