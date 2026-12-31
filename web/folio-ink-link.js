// The same words shown in the reading window are also keyboard shortcuts.
// Resolve by text region, never by the spelling of the highlighted word.
function connectEditionWords(){
  let requested=0;
  const status=node("span","traceStatus");
  status.setAttribute("role","status");
  status.hidden=true;muted.after(status);
  const selectSpot=()=>{
    if(!requested||!current()||!open||disposed||panel.dataset.traced===undefined)return;
    const entry=jumpTo.find(t=>t.side===requested);
    requested=0;
    if(entry){
      useChange(entry);
      status.hidden=true;
      entry.button.focus({preventScroll:true});
      showTop();
    }else{
      status.hidden=false;
      status.textContent="无法可靠定位这处改动。页面只标出原高亮和新版候选，请在原文中核对。";
      nav.after(status);pages.focus({preventScroll:true});
    }
  };
  function showTop(){
    if(current()&&open)root.scrollTop=0;
  }
  function reset(){
    requested=0;status.hidden=true;
  }
  text.addEventListener("click",reset);
  if(jumpBar)jumpBar.addEventListener("click",reset);
  mag.addEventListener("click",reset);
  const listenToText=()=>{
    for(const section of pairs.querySelectorAll("section")){
      const heading=section.querySelector("h3")?.textContent;
      const side=heading==="高亮之前"||heading==="图注前文有改动"?-1:
        heading==="高亮之后"||heading==="图注后文需要核对"?1:0;
      if(!side||!nearby.some(item=>item.side===side))continue;
      for(const word of section.querySelectorAll("mark:not(.absent)")){
        const go=()=>{
          if(!current()||open||disposed)return;
          status.hidden=true;
          requested=side;
          choose(true);
          pages.focus({preventScroll:true});
          selectSpot();
        };
        word.setAttribute("role","button");word.tabIndex=0;
        word.setAttribute("aria-controls","comparePaper");
        word.setAttribute("aria-label","在两版原页查看改动 "+word.textContent.trim());
        word.title="在两版原页查看改动";
        word.addEventListener("click",go);
        word.addEventListener("keydown",e=>{
          if(e.key==="Enter"||e.key===" "){e.preventDefault();if(!e.repeat)go()}
        });
      }
    }
  };
  listenToText();
  return selectSpot;
}
