// Given the already scored automatic output, model a perfect reader who
// corrects a wrong candidate by selecting its text in one or several page rectangles.
window.testing.withKey=async ([a,b,answer])=>{
  const job=await compareFiles(asPDF(a,'a.pdf'),asPDF(b,'b.pdf'));
  const kept=[];
  try{
    for(const row of job.rows){
      const z=answer[row.body];
      if(!z||row.type!=="Highlight")throw Error('unexpected mark');
      const proposed=row.choices[0]?.to;
      const automatic=row.chosen===0&&row.status==="same"&&row.batch&&row.choices[0]?.exact;
      if(automatic!==z.automatic)throw Error('different batch decision');
      let current=proposed;
      if(!z.first){
        const grid=await job.b.grid(z.page);
        current=coveredSpan(job.b,z.page,grid,z.raw);
      }
      if(!current||!validTarget(job.b,row,current))continue;
      const item={...row,manual:!z.first,action:"keep",chosen:0,choices:[{to:current}]};
      kept.push({item,automatic});
    }
    const pdf=async rows=>rows.length?to64(await writeCopy({...job,rows})):null;
    // In the flagged-only pass, keep automatic decisions without looking at
    // the answer for them. Only the explicit full pass may replace them.
    const flagged=job.rows.filter(r=>answer[r.body].automatic).map(r=>({...r,action:"keep"}));
    flagged.push(...kept.filter(z=>!z.automatic).map(z=>z.item));
    return {flagged:await pdf(flagged),all:await pdf(kept.map(z=>z.item))};
  }finally{await job.a.destroy();await job.b.destroy()}
};
