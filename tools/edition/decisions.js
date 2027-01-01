// Expose the effect of each action without changing what the writer accepts.
function labelChoices(field,links,row,fact,canTake){
  const apply=links.querySelector(".citeRevise");
  const radios=Array.from(field.querySelectorAll("label"));
  const textElement=label=>label.querySelector("span");
  const isPair=radios.length===2&&canTake;
  const plain=langPair("保留原笔记","Keep note");
  field.classList.add("sheetChoices");
  if(isPair&&fact&&row.body===row.originalBody&&row.reason!=="duplicate"){
    textElement(radios[0]).textContent=plain;
  }
  if(apply){
    const target=fact.fresh.print;
    apply.textContent=langPair("试改为 "+target,"Try "+target);
    // A preview always opens the editable note before any change is applied.
    apply.setAttribute("aria-haspopup","dialog");
    apply.title=langPair("先预览新笔记，再决定是否带到新稿","Preview the edit before adding it to the copy");
    field.insertBefore(apply,radios[0]);
    field.classList.add("offersNote");
  }
  if(radios.length){
    const skip=radios.at(-1);
    if(skip.querySelector("input").value==="-1"){
      textElement(skip).textContent=langPair("跳过这条","Skip");
      skip.title=langPair("保留在旧稿，不写入新稿副本","Leave this mark in the original only");
    }
  }
  if(!links.children.length)links.hidden=true;
  if(fact){
    const info=field.parentElement?.querySelector(".citeTip");
    if(info&&!fact.advice&&row.choices.length===1){
      const place=fact.zone==="Q"?
        langPair("数值在高亮内。","The value is inside the highlight. "):
        langPair("数值在高亮外。","The value is outside the highlight. ");
      const hint=apply?langPair("试改会先打开预览，确认后才会改动副本。","Preview the edit before keeping it."):
        langPair("请核对笔记是否还适用。","Check whether the note still applies.");
      info.textContent=place+hint;
    }
  }
}
function decisionCount(counter,kept,pending,total){
  const skipped=total-kept-pending;
  const label=langPair(["已选 "+kept,"待核对 "+pending,"已跳过 "+skipped],
    [kept+" kept",pending+" pending",skipped+" skipped"]);
  counter.textContent=(skipped?label:label.slice(0,2)).join("  ·  ");
}
