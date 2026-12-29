// The reader knows the correct page but cannot fabricate an unsupported
// object. Compare the page picker to supplying a ranges file in Cloner.
window.testing.byPage=async ([a,b,seq])=>{
  const job=await compareFiles(asPDF(a,"a.pdf"),asPDF(b,"b.pdf"));
  try{
    const stats={};
    for(const row of job.rows){
      const ok=row.chosen===0&&row.status==="same"&&row.batch&&row.choices[0]?.exact;
      if(ok)row.action="keep";
      if(row.reason==="ink_choose"&&row.pens){
        if(row.chosen!==-1||row.batch)throw Error("unverified selection");
        const pick=row.choices.findIndex(c=>c.to.page===seq.indexOf(row.page));
        if(pick>=0){row.chosen=pick;row.action="keep";row.manual=true;}
      }
      const key=row.reason+(row.action==="keep"?"/accept":"/defer");
      stats[key]=(stats[key]||0)+(row.strokes?.length||1);
    }
    const pdf=job.rows.some(r=>r.action==="keep")?await to64(await writeCopy(job)):null;
    return {pdf,stats};
  }finally{await job.a.destroy();await job.b.destroy()}
};
