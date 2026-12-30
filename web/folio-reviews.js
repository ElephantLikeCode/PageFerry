// One fictional reading exercise, with no publisher material.
async function reviewExample(fromHome=false){
  if((fromHome!==true&&location.hash!=="#reviews")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const [old,now]=REVIEW_SAMPLE_FILES.map((s,i)=>new File([from64(s)],
      i?"审稿与回复 · 新版.pdf":"审稿意见 · 原稿.pdf",{type:"application/pdf"}));
    await begin(old,now,true);
    if(project?.isDemo&&project.rows.length===1&&rowAt()&&canSeePlaces(rowAt())){
      openPlaces(rowAt());
    }
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#reviews")window.addEventListener("load",reviewExample,{once:true});
window.addEventListener("hashchange",reviewExample);
