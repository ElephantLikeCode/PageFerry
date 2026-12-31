// These are fictional files embedded at build time. Normal PDFs open
// in the reader without a demo or a forced selection.
async function harbourExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#harbour")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("paperDemo").disabled=true;
  try{
    const pair=HARBOUR_FILES.map((s,i)=>new File([from64(s)],
      i?"潮汐簿 · 修订稿.pdf":"潮汐簿 · 旧稿.pdf",{type:"application/pdf"}));
    await begin(pair[0],pair[1],true);
    if(project?.isDemo&&project.rows.length===5&&!dirty){
      const row=project.rows.find(r=>plateFor(r)?.note?.number===3);
      if(row)visitComparison(row);
    }
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("paperDemo").disabled=false}
}
if(location.hash==="#harbour")window.addEventListener("load",harbourExample,{once:true});
window.addEventListener("hashchange",harbourExample);
