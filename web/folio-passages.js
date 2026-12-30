// Only the reader calls this comparison. It is kept outside the PDF
// matcher and has no entry point for changing an annotation.
const passageCache=new WeakMap();
function repeatedProse(row){
  const info=canSeePlaces(row);
  if(!info)return;
  if(passageCache.has(info))return passageCache.get(info);
  const at=i=>{
    const t=info.spans[i],book=i?project.b:project.a,p=book.pages[t.page];
    const a=p.offsets[t.start],b=p.offsets[t.end];
    let left=p.raw.slice(Math.max(0,a-464),a),right=p.raw.slice(b,b+464);
    if(/^[\uDC00-\uDFFF]/u.test(left))left=left.slice(1);
    if(/[\uD800-\uDBFF]$/u.test(right))right=right.slice(0,-1);
    return [left,info.text[i].src,right];
  };
  let result;
  // The same position can be proposed by several pieces of evidence.
  // Only distinct destinations count as a repeated passage.
  if(new Set(info.spans.slice(1).map(t=>spanKey(t))).size===row.choices.length){
    const values=passageEngine(info.spans.flatMap((_,i)=>at(i)));
    if(values.length>=9&&values.length%4===1){
      const label=n=>n>=65&&n<=90?"("+String.fromCharCode(n)+")":"";
      result=new Map([[0,{marker:label(values[0])}]]);
      for(let j=1;j<values.length;j+=4){
        result.set(1+values[j],{before:values[j+1],after:values[j+2],marker:label(values[j+3])});
      }
    }
  }
  passageCache.set(info,result);
  return result;
}

// An automatically included highlight is already on the export list.
// Show it in the overview, but never let previewing a second location
// replace it. The standard undo stack owns any explicit return to review.
function automaticPlace(row){
  return !!project&&!project.readOnly&&!!row.byRule&&!row.readerLocked&&
    !row.readerHold&&sampleEligible(row);
}
function automaticCompare(container,row){
  const label=container.querySelector(".deskPage > .readLabel");
  if(!label||!automaticPlace(row)||!canSeePlaces(row)||container.querySelector("#seePlaces"))return;
  const button=document.createElement("button");
  button.type="button";
  button.id="seePlaces";
  button.className="textLink";
  button.textContent=(repeatedProse(row)?"段落重复 · ":"")+"对读 "+row.choices.length+" 处";
  button.onclick=()=>openPlaces(row);
  label.insertAdjacentElement("afterend",button);
}
function placeActions(row,chosenAt,info,automatic){
  const actions=[["返回核对",closeModal,"soft","backPlaces"]];
  if(automatic)actions.unshift(["退回这条",()=>{
    if(rowAt()!==row||!automaticPlace(row)||chosenAt!==row.chosen||canSeePlaces(row)!==info)return;
    closeModal();
    applyRows([row],r=>r.action="",false);
    $("focus").focus({preventScroll:true});
    toast("已退回待办，可以重新选择位置或撤销。");
  },"quiet","returnPlace"]);
  return actions;
}
function passageLine(group,i,title){
  const x=group?.get(i);
  if(!x)return "";
  const parts=[];
  if(x.marker&&!String(title||"").includes(x.marker))parts.push("上文有 "+esc(x.marker));
  if(i)parts.push("前 "+x.before+" 字相同","后 "+x.after+" 字相同");
  return parts.length?'<div class="passageContext">'+parts.join("　")+'</div>':"";
}
function passageLegend(group,hasClue){
  const tag=group.get(0).marker;
  const ref=tag?"原批注靠近 "+esc(tag)+"。":"请核对章节或图号。";
  return '<p class="passageIntro">'+(group.size-1)+' 处前后文相似。'+ref+
    '<br><span>数字为两侧连续相同的字数，空白不计。'+(hasClue?"下划线标出相同的措辞。":"")+'</span></p>';
}
