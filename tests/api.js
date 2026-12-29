window.testing={completeXref,samePageProgram,engine,resource,async inspect(bytes,idx=0){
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
window.testing.align=async ([a,b,save=false,saveFirst=false])=>{
  const {a:old,b:next,rows}=await compareFiles(asPDF(a,"a.pdf"),asPDF(b,"b.pdf"));
  try{
    const out=[];
    for(const row of rows){
      const opts=[];
      for(const cand of row.choices){
        const s=cand.to;
        const q=await destination(next,s,row).catch(()=>[]);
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
    let pdf=null,xfdf=null,xfdfAll=null;
    if(save&&typeof writeCopy==="function"){
      for(const r of rows)if(r.status==="same"&&r.chosen===0&&r.batch&&r.choices[0]?.exact)r.action="keep";
      if(rows.some(r=>r.action==="keep")){
        const session={a:old,b:next,rows};
        if(next.signed)xfdf=(await writeXFDF(session)).result;
        else pdf=await to64(await writeCopy(session));
      }
    }
    // This second copy is only for scoring candidates, never offered
    // by the product. It has no knowledge of the true positions.
    let pdfAll=null;
    if(saveFirst){
      const first=rows.filter(r=>!r.strokes&&r.status!=="unsupported"&&r.choices.length&&
        writableType(r.type)&&validTarget(next,r,r.choices[0].to))
        .map(r=>({...r,chosen:0,action:"keep"}));
      if(first.length){
        const session={a:old,b:next,rows:first};
        if(next.signed)xfdfAll=(await writeXFDF(session)).result;
        else pdfAll=await to64(await writeCopy(session));
      }
    }
    return {out,pdf,pdfAll,xfdf,xfdfAll,signed:!!next.signed};
  }finally{await old.destroy();await next.destroy()}
};
window.testing.demo=async()=>{
  const docs=await Promise.all(["demoA","demoB"].map(async key=>to64(await resource(key))));
  return await testing.align([...docs,true]);
};

window.testing.cacheIndex=async([old,newer])=>{
 const a=await createBook(asPDF(old,"a.pdf"),"old");
 const b=await createBook(asPDF(newer,"b.pdf"),"new");
 try {
   return {a:plainPages(a),b:plainPages(b),src:a.rows.map(r=>({span:r.from,issue:r.issue,id:r.body.slice(0,80)}))};
 }finally{await a.destroy();await b.destroy()}
};

window.testing.ink=async(A,B,reviewedPages=null)=>{
  const job=await compareFiles(asPDF(A,"source.pdf"),asPDF(B,"replacement.pdf"));
  try{
    const stats={};
    let pdf=null;
    for(const r of job.rows){
      if(!r.strokes||r.type!=="Ink")continue;
      stats[r.reason]=(stats[r.reason]||0)+r.strokes.length;
      if(r.batch&&r.status==="same"&&r.chosen===0&&r.pens)r.action="keep";
      if(r.reason==="ink_choose"){
        if(r.chosen!==-1||r.batch)throw Error("ambiguous sheet preselected");
        if(reviewedPages){
          const selected=r.choices.findIndex(o=>o.to.page===reviewedPages[r.page]);
          if(selected>=0){r.chosen=selected;r.manual=true;r.action="keep";stats.reviewed=(stats.reviewed||0)+r.strokes.length}
        }
      }
    }
    if(job.rows.some(r=>r.action==="keep"))pdf=await to64(await writeCopy(job));
    return {stats,pdf};
  }finally{await job.a.destroy();await job.b.destroy()}
};

// Separate QA adapter for grouped text boxes. An optional selected page
// can only pick one of the existing choices after matching is complete.
window.testing.textBoxes=async(A,B,reviewedPages=null)=>{
  const job=await compareFiles(asPDF(A,"source.pdf"),asPDF(B,"replacement.pdf"));
  try{
    const out=job.rows.filter(r=>r.type==="FreeText").map(r=>({
      kind:r.type,count:r.strokes?.length||1,mode:r.status,old:r.page+1,
      reason:r.reason,pages:r.choices.map(o=>o.to.page+1)
    }));
    for(const r of job.rows){
      if(!r.strokes||r.type!=="FreeText"||!r.pens)continue;
      if(r.batch&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact)r.action="keep";
      if(r.reason==="ink_choose"){
        if(r.chosen!==-1||r.batch)throw Error("ambiguous box page preselected");
        if(reviewedPages){
          const i=reviewedPages==="first"?0:r.choices.findIndex(o=>o.to.page===reviewedPages[r.page]);
          if(r.choices[i]){r.chosen=i;r.manual=true;r.action="keep"}
        }
      }
    }
    const pdf=job.rows.some(r=>r.action==="keep")?await to64(await writeCopy(job)):null;
    return {out,pdf};
  }finally{await job.a.destroy();await job.b.destroy()}
};

// QA only. Deterministically inject a first-render disagreement on one
// copy of a repeated sheet. All actual proofs and writers stay intact.
window.testing.twins=async(A,B,side,slots)=>{
  const saved=inkIndex;
  let edits=0;
  try{
    inkIndex=async function(...args){
      const ids=await saved(...args);
      if(args[0].role===side){
        for(const k of slots){
          if(!ids[k])throw Error("missing twin");
          ids[k]+="-test-"+k;edits++;
        }
      }
      return ids;
    };
    const {out,pdf}=await window.testing.textBoxes(A,B);
    return {edits,out,wrote:!!pdf};
  }finally{inkIndex=saved}
};

window.testing.restoreLayer=async(A,B,save=false)=>{
  const job=await layerStudy(asPDF(A,"source.pdf"),asPDF(B,"clean.pdf"));
  try{
    const rows=job.rows.map(x=>({old:x.old+1,page:x.page+1,kind:x.bag.kind,parts:x.bag.parts,
      shift:x.shift,identity:x.identical,spelling:x.spelling,box:x.rect}));
    const result={summary:job.info,details:job.details,rows,n:job.a.count,m:job.b.count};
    if(save&&job.rows.length){
      const pick=save==="one"?job.rows.slice(-1):job.rows;
      try{result.pdf=await to64(await writeLayers(job,pick))}catch(e){result.err=e.message.slice(0,120)}
    }
    return result;
  }finally{
    await job.a.destroy();await job.b.destroy();await job.sample?.destroy();
  }
};

// A separately built proof can disagree with itself transiently.
// Exercise every refusal without touching the live renderer or UI.
window.testing.repaintScenarios=async()=>{
  const original=fingerprintPrint;
  const proof="seen",sample={},saved={};
  try{
    const decision=async(ui,identical,read,approve=true)=>{
      const item={page:0,proof,...(ui?{screenProof:proof}:{})};
      const job={sample,checked:new WeakMap()};
      if(approve)job.checked.set(item,proof);
      let n=0;
      fingerprintPrint=async(book,i,size)=>{
        if(++n>26||i!==0||![1040,1740].includes(size))throw Error("unbounded readback");
        return read(book===saved,size,n);
      };
      return samePrintedCopy(job,saved,item,identical);
    };
    const same=(saved,size,n)=>n===1?"first":"consistent";
    const different=(saved,size,n)=>saved?"output":"preview";
    return [
      await decision(true,true,()=>"seen"),
      await decision(true,false,(saved,size,n)=>n===1?"transient":"seen"),
      await decision(false,true,same),
      await decision(true,true,same),
      await decision(true,false,same),
      await decision(true,true,same,false),
      await decision(true,true,different),
      await decision(false,true,different),
      await decision(true,true,(out,size)=>size===1740?"x":out?"old":"new"),
      await decision(false,true,(out,size)=>size===1040?"x":out?"old":"new"),
      await decision(false,false,different)
    ];
  }finally{fingerprintPrint=original}
};

// Independent pixel confirmation of the preview on a changed paper.
// The full document is made by the normal writer and reopened separately.
window.testing.inspectPlate=async([a,b])=>{
  const project=await compareFiles(asPDF(a,"handwritten.pdf"),asPDF(b,"handout.pdf"));
  let doc;
  try{
    const rows=project.rows.filter(r=>r.pens&&r.status==="same"&&r.batch&&chosen(r));
    const results=[];
    for(const row of rows){
      const target=chosen(row),p=target.page;
      const copy={...project,rows:[{...row,action:"keep"}]};
      const bytes=await writeCopy(copy);
      const {load}=await engine();
      const job=load(bytes);
      doc={doc:await job.promise,destroy:()=>job.destroy()};
      const pg=await project.b.doc.getPage(p+1);
      const first=pg.getViewport({scale:1});
      const view=pg.getViewport({scale:960/Math.max(first.width,first.height)});
      const canvas=document.createElement("canvas");
      canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
      document.body.append(canvas);
      try{
        const g=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
        const {pdf}=await engine();
        const paint=async doc=>{
          await doc.render({canvasContext:g,canvas,viewport:view,annotationMode:pdf.AnnotationMode.ENABLE,
            background:"rgb(255,255,255)"}).promise;
          return g.getImageData(0,0,canvas.width,canvas.height).data;
        };
        const clear=await paint(pg);
        const marks=await previewPlate(project.b,p,row,view,canvas);
        if(!marks)throw Error("missing preview");
        g.drawImage(marks,0,0);
        const sample=g.getImageData(0,0,canvas.width,canvas.height).data;
        const output=await paint(await doc.doc.getPage(p+1));
        let visible=0,weight=0,off=0,extra=0;
        for(let i=0;i<sample.length;i++){
          const x=Math.abs(clear[i]-sample[i]),y=Math.abs(clear[i]-output[i]);
          if(x>=12||y>=12){
            visible++;weight+=x+y;
            off+=Math.abs(sample[i]-output[i]);
            extra+=Number((x>=12)!==(y>=12));
          }
        }
        results.push({kind:row.type,n:row.pens.length,channels:visible,
          relative:2*off/Math.max(1,weight),mask:extra/Math.max(1,visible)});
      }finally{canvas.remove();await doc.destroy();doc=null}
    }
    return results;
  }finally{await doc?.destroy();await project.a.destroy();await project.b.destroy()}
};

// Require the fallback to stand on its own even when ordinary page
// rasterization happens to be deterministic on the machine running CI.
window.testing.penTrial=async (a,b,mode)=>{
  const orig=paperPixels,prove=penControl;
  let inject=mode!=="real",proofs=0,control;
  try{
    penControl=async(...args)=>{
      proofs++;
      const z=await prove(...args);
      control=z?.book;
      return z;
    };
    paperPixels=async(...args)=>{
      const pixels=await orig(...args);
      if(inject&&!args[0].bytes&&args[2]===1440&&args[3]===false&&args[4]){
        inject=false;pixels[0]^=1;
      }
      if(mode==="control"&&control&&args[0]===control)pixels[4]^=1;
      return pixels;
    };
    const result=await window.testing.restoreLayer(a,b,true);
    return {proofs,count:result.rows.length,pdf:result.pdf,err:result.err};
  }finally{paperPixels=orig;penControl=prove}
};

window.testing.penReads=async()=>{
  const test=(m,n)=>penTwin("a","b",()=>m.shift(),()=>n.shift());
  return [
    await test(["z","z","z","z"],["z","z","z","z"]),
    await test(["a","a","a","a"],["b","b","b","b"]),
    await test(["a","b","a","c"],["b","c","c","b"]),
    await test(["c","e","c","g"],["d","e","h","i"]),
    await test(["b","b","a","b"],["a","a","b","a"])
  ];
};

// Test-only perturbations of individual renders, never the PDF bytes.
window.testing.checkedPrint=async (a,b,mode)=>{
  const render=paperPixels;
  let primary=0,independent=0;
  try{
    paperPixels=async(...args)=>{
      const [book,,width]=args,values=await render(...args);
      if(book.role==="new"&&width===1664&&mode!=="real"&&(mode!=="target"||args[1]===3)){
        values[0]^=1;
        primary++;
      }
      if(!book.bytes&&width===1664){
        independent++;
        if(mode==="independent"&&independent%2===0)values[0]^=1;
      }
      if(mode==="secondary"&&book.role==="new"&&width===1037)values[0]^=1;
      return values;
    };
    const {out,pdf}=await window.testing.align([a,b,true,false]);
    return {out:out.map(r=>[r.status,r.reason]),pdf,primary,independent};
  }finally{paperPixels=render}
};
