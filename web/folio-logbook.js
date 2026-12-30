// The two marked words have identical typography changes. Only one of
// the sections is renamed. No personal document can trigger this action.
async function logbookExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#logbook")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const [old,now]=LOGBOOK_SAMPLE_FILES.map((s,i)=>new File([from64(s)],
      i?"值班日志 · 修订版.pdf":"值班日志 · 初稿.pdf",{type:"application/pdf"}));
    await begin(old,now,true);
    if(project?.isDemo&&project.rows.length===2&&!dirty)carryReady();
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#logbook")window.addEventListener("load",logbookExample,{once:true});
window.addEventListener("hashchange",logbookExample);
