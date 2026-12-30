// Shareable fictional example. Never choose, accept or download a hit.
async function pierExample(fromIndex=false){
  if((fromIndex!==true&&location.hash!=="#piers")||readingOnly||project||abort||
     files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("replyDemo").disabled=true;
  try{
    const [a,b]=PIER_SAMPLE_FILES.map((s,i)=>new File([from64(s)],
      i?"两座栈桥 · 校样.pdf":"两座栈桥 · 初稿.pdf",{type:"application/pdf"}));
    await begin(a,b,true);
    if(project?.isDemo&&project.rows.length===1&&rowAt()&&!rowAt().action){
      await findTarget();
      $("findSource")?.click();
      if($("findSource")&&$("hits")?.querySelectorAll("[data-quote-hit]").length===2){
        setText("positionText","旧笔记写的是东栈桥（East Pier）。两处都能读通，点一处对照原页。");
      }
    }
  }catch(e){formError(reportError(e))}
  finally{$("demo").disabled=$("replyDemo").disabled=false}
}
if(location.hash==="#piers")window.addEventListener("load",pierExample,{once:true});
window.addEventListener("hashchange",pierExample);
