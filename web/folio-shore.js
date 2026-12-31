// Examples never act on user documents. The hash can select only
// one of these built-in synthetic pairs. No outside URL or file is read.
async function shoreExample(fromMenu=false){
  const routes=new Map([["#shore",2],["#shore-wrap",1],["#shore-time",3],["#shore-reverse",4],["#shore-both",5]]);
  const i=fromMenu===true?2:routes.get(location.hash);
  if(!i||readingOnly||project||abort||files.A||files.B||$("demo").disabled)return;
  $("demo").disabled=$("paperDemo").disabled=true;
  try{
    const bytes=__SHORE_FILES__;
    const labels=["旧稿","只改换行","前文新增否定","时间有变","后文删去否定","前后文均有改动"];
    const file=j=>new File([from64(bytes[j])],"海岸记录 · "+labels[j]+".pdf",{type:"application/pdf"});
    await begin(file(0),file(i),true);
  }catch(error){formError(reportError(error))}
  finally{$("demo").disabled=$("paperDemo").disabled=false}
}
window.addEventListener("load",shoreExample,{once:true});
window.addEventListener("hashchange",shoreExample);
