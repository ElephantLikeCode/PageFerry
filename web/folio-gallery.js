// Built into the local file. Opening a sample never replaces a user's work.
async function mapExample(fromMenu=false){
  if(fromMenu!==true&&!["#maps","#maps-index"].includes(location.hash))return;
  if(readingOnly||project||abort||files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("paperDemo").disabled=true;
  try{
    const [a,b]=FOLIO_MAPS.map((bytes,i)=>new File([from64(bytes)],i?"地图抽屉 · 修订稿.pdf":"地图抽屉 · 旧稿.pdf",{type:"application/pdf"}));
    await begin(a,b,true);
    if(project?.isDemo&&project.rows.length===3){
      if(fromMenu!==true&&location.hash==="#maps-index")openOverview();else openProofDemo();
    }
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("paperDemo").disabled=false}
}
window.addEventListener("load",mapExample,{once:true});
window.addEventListener("hashchange",mapExample);
