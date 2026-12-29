
// Measurement only. Run immediately before the existing QA object.
// No use of the labels, hashes, names, or correspondence tables.
window.secondLibrary=async ([first,second])=>{
 const {a,b,rows}=await compareFiles(asPDF(first,"input.pdf"),asPDF(second,"target.pdf"));
 try{
   if(b.signed||b.outputUnavailable)throw Error("output restricted");
   const transfer={n:rows.length,cases:{}};
   for(const key of ["raw","suggested"]){
     const exact=r=>r.status==="same"&&r.chosen===0&&r.batch&&r.choices[0]?.exact;
     const can=r=>r.status!=="unsupported"&&r.choices.length&&
         (writableType(r.type)||r.pens||r.onPaper)&&validTarget(b,r,r.choices[0].to);
     const selected=rows.filter(key==="raw"?exact:can)
       .map(r=>({...r,action:"keep",chosen:0}));
     transfer.cases[key]={items:selected.length,error:false};
     if(!selected.length)continue;
     try{transfer[key]=await to64(await writeCopy({a,b,rows:selected}))}
     catch{transfer.cases[key].error=true}
   }
   return transfer;
 }finally{await a.destroy();await b.destroy()}
};
