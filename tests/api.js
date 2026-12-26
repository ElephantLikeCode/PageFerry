window.testing={engine,resource,async inspect(bytes,idx=0){
  const {lib,load}=await engine();
  const job=load(from64(bytes));
  try{
    const doc=await job.promise, page=await doc.getPage(idx+1);
    const data=await page.getTextContent({disableNormalization:true});
    const a=await page.getAnnotations();
    const ex=data.items.filter(x=>x.str.trim())[0];
    const pick=z=>({str:z?.str?.slice(0,60),pf:z?.pf?.slice(0,2),dir:z?.dir,sty:data.styles[z?.fontName]});
    return {count:doc.numPages,ex:pick(ex),page:page.view,items:data.items.slice(0,16).map(x=>[x.str.slice(0,40),x.hasEOL]),a:a.slice(0,3).map(({id,annotationType,subtype,hasAppearance,rect,quadPoints,titleObj,contentsObj,inReplyTo,replyType,color,opacity})=>({id,annotationType,subtype,hasAppearance,rect,q:quadPoints?Array.from(quadPoints).slice(0,8):undefined,titleObj,contentsObj,inReplyTo,replyType,color,opacity}))};
  } finally {await job.destroy()}
}};
const asPDF=(s,name)=>new File([from64(s)],name,{type:"application/pdf"});
const to64=async bytes=>new Promise(resolve=>{
  const r=new FileReader(); r.onload=()=>resolve(r.result.split(",")[1]);r.readAsDataURL(new Blob([bytes]));
});
window.testing.align=async ([a,b,save=false])=>{
  const {a:old,b:next,rows}=await compareFiles(asPDF(a,"a.pdf"),asPDF(b,"b.pdf"));
  try{
    const out=[];
    for(const row of rows){
      const opts=[];
      for(const cand of row.choices){
        const s=cand.to;
        const q=await destination(next,s).catch(()=>[]);
        const pg=await next.doc.getPage(s.page+1);
        const view=pg.getViewport({scale:1});
        const rect=[];
        for(let j=0;j<q.length;j+=8){
          const box=[];
          for(let t=j;t<j+8;t+=2)box.push(...view.convertToViewportPoint(q[t],q[t+1]));
          rect.push(viewportBounds(box))
        }
        opts.push({page:s.page+1,rect,quote:clipText(next,s).slice(0,200),...cand});
      }
      out.push({id:row.id,note:row.body,type:row.type,count:row.replies.length,old:row.page+1,
        quote:clipText(old,row.from).slice(0,200),status:row.status,reason:row.reason,risks:row.risks,opts});
    }
    let pdf=null;
    if(save&&typeof writeCopy==="function"){
      for(const r of rows)if(r.status==="same")r.action="keep";
      if(rows.some(r=>r.action==="keep"))pdf=await to64(await writeCopy({a:old,b:next,rows}));
    }
    return {out,pdf};
  }finally{await old.destroy();await next.destroy()}
};
window.testing.demo=async()=>{
  const docs=await Promise.all(["demoA","demoB"].map(async key=>to64(await resource(key))));
  return await testing.align([...docs,true]);
};
window.testing.around=async([o,n])=>{
 const {a,b,rows}=await compareFiles(asPDF(o,"a.pdf"),asPDF(n,"b.pdf"));
 try {
  return rows.map(r=>{
   const x=r.from,v=a.pages[x.page].text;
   const contextStart=v.slice(x.start-27,x.start),contextEnd=v.slice(x.end,x.end+26);
   const parts=[];
   for(const k of [16,10,7]){
     const l=contextStart.slice(-k),r=contextEnd.slice(0,k);
     if(!l)continue;
     for(const [j,p] of b.pages.entries()){
       let off=-1;while((off=p.text.indexOf(l,off+1))>=0){
         if(parts.length<10)parts.push([j+1,k,p.text.slice(off-10,off+k+45)]);
       }
     }
   }
   return {old:clipText(a,x),contextStart,contextEnd,reason:r.reason,parts};
  })
 }finally{await a.destroy();await b.destroy()}
};
