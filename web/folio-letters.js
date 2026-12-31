// The marked sentence stays on page four. The letter begins on page two.
async function letterExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#letters")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const [old,now]=LETTER_SAMPLE_FILES.map((s,i)=>new File([from64(s)],
      i?"灯塔来信 · 修订版.pdf":"灯塔来信 · 初稿.pdf",{type:"application/pdf"}));
    await begin(old,now,true);
    if(project?.isDemo&&project.rows.length===2&&!dirty)carryReady();
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#letters")window.addEventListener("load",letterExample,{once:true});
window.addEventListener("hashchange",letterExample);
