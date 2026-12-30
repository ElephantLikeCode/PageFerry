// Home buttons use the same two self-contained samples as direct links.
// A selection, open session or pending import must win over any sample.
listen("panelsDemo",async()=>{
  if(readingOnly||project||abort||files.A||files.B||$("demo").disabled)return;
  await openPanels(true);
  if(project?.isDemo&&rowAt()&&canSeePlaces(rowAt()))openPlaces(rowAt());
});
listen("formulaDemo",()=>{
  if(readingOnly||project||abort||files.A||files.B||$("demo").disabled)return;
  void equationExample(true);
});

listen("moreSamples",()=>{
  const inUse=()=>readingOnly||project||abort||files.A||files.B||$("demo").disabled;
  if(inUse())return;
  const examples=[
    ["pageExample","同页多选","只确认第 1、3 条，留下中间一条。"],
    ["passageDemo","跨页段落","看看一条批注在换页后怎样接起来。"],
    ["inkDemo","手写标记","对照两版野外观察簿，检查笔迹的位置。"],
    ["deskDemo","条款改写","一句话在别处照旧，原条款却改了。"],
    ["demo","笔记和回复","看看回复是否还跟着原来的笔记。"]
  ];
  modal("更多示例",'<div id="otherSamples"></div>',[],"sampleContents");
  for(const [id,name,hint] of examples){
    const link=document.createElement("button");
    link.type="button";
    const title=document.createElement("strong"),detail=document.createElement("span");
    title.textContent=name;detail.textContent=hint;
    link.append(title,detail);
    link.onclick=()=>{
      if(inUse())return;
      closeModal();
      $(id).click();
    };
    $("otherSamples").append(link);
  }
  $("otherSamples").firstElementChild.focus();
});
