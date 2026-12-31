// Changing the cover does not change any candidate or apply any decision.
// The receipt sheet opens only for these two built-in, fictional files.
async function jarExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#jar")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("paperDemo").disabled=true;
  try{
    const [old,now]=JAR_SAMPLE_FILES.map((s,i)=>new File([from64(s)],
      i?"蓝罐 · 修订版.pdf":"蓝罐 · 初稿.pdf",{type:"application/pdf"}));
    await begin(old,now,true);
    if(project?.isDemo&&project.rows.length===2&&!dirty)openCutDesk();
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("paperDemo").disabled=false}
}
if(location.hash==="#jar")window.addEventListener("load",jarExample,{once:true});
window.addEventListener("hashchange",jarExample);
