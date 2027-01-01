// A presentation layer for literal readings. Never call this from a matcher,
// a transfer rule, or the writer. Keep the spelling on the printed page.
const printedQuantities=(()=>{
  const atom=String.raw`[+\-−]?(?:[0-9]+(?:[.,][0-9]+)*|[.,][0-9]+)(?:[eE][+\-−]?[0-9]+)?(?:[%‰％])?`;
  const range=String.raw`(?:[ \u00a0\u202f]*(?:[-–—−~～]|至|±)[ \u00a0\u202f]*`+atom+")?";
  const bare=String.raw`(?:mm[²³]?|cm[²³]?|km[²³]?|m[²³]?|ha|nm|[μµ]m|[μµ]g|kg|mg|g|mL|ml|L|ms|min|ns|s|h|[kMGT]?Hz|[kmM]?W|[hkM]?Pa|°[CF]|℃|%|％|‰|毫米|厘米|千米|公里|米|毫克|千克|克|秒|分钟|小时|个月|工作日|年|月|日|天|周|岁|元|次|份|件)`;
  const units=String.raw`[ \t\u00a0\u202f]*`+bare;
  const boundary=String.raw`[\p{Script=Latin}\p{N}_%‰％/⁄±+\-−–—~～]`;
  const tokens=new RegExp("(?<!"+boundary+")(?<![0-9][:.,])("+atom+range+")("+units+")?(?!"+boundary+"|[:.,][0-9])","gu");
  function pair(a,b){
    if(!a||!b||a===b||Math.max(a.length,b.length)>960||!/[0-9]/.test(a)||!/[0-9]/.test(b))return;
    const left=Array.from(a.matchAll(tokens)),right=Array.from(b.matchAll(tokens));
    if(!left.length||left.length!==right.length)return;
    let answer;
    for(let i=0;i<left.length;i++){
      const x=left[i],y=right[i];
      if(x[0]===y[0])continue;
      if(answer||x.index!==y.index||x[0].length>39||y[0].length>39)return;
      const pre=a.slice(0,x.index),tail=a.slice(x.index+x[0].length);
      if(pre!==b.slice(0,y.index)||tail!==b.slice(y.index+y[0].length))return;
      // A blank inserted between value and unit is not a new measurement.
      const unit=(x[2]||"").trim()!==(y[2]||"").trim(),value=x[1]!==y[1];
      const compact=t=>t.replace(/[ \t\u00a0\u202f]/gu,"");
      if(compact(x[0])===compact(y[0])||(!unit&&!value))return;
      const full=x[2]!==y[2],before=full?x[0]:x[1],after=full?y[0]:y[1];
      const post=full?tail:(x[2]||"")+tail;
      if(pre+before+post!==a||pre+after+post!==b)return;
      answer={pre,post,before,after,value,unit};
    }
    return answer;
  }
  // Yellow refers to the proven /QuadPoints. Only the change markup uses
  // this pair. Do not reconstruct, offset or widen a selection here.
  function show(row){
    if(!row||row.type!=="Highlight"||project.readOnly||row.byRule||row.manual||row.readerHold||row.readerLocked||
       row.status==="unsupported"||row.reason==="duplicate"||row.changedHeading||publicationAlerts.has(row)||contactDisputes.has(row))return;
    const sheet=$("focus").querySelector(".editionDesk.selectedText:not(.readingExercise)");
    if(!sheet)return;
    const old=sheet.querySelector(".old .excerpt"),fresh=sheet.querySelector(".new .excerpt");
    const head=sheet.querySelector(".readLabel h2"),tip=sheet.querySelector(".explain > p");
    if(!old||!fresh||!head||!tip||tip.childElementCount||head.childElementCount)return;
    const note=sheet.querySelector(".readLabel .changedCue");
    if(note&&!note.textContent.startsWith("单位有变　"))return;
    const label=note||sheet.querySelector(".readLabel .changedNumber");
    const hit=pair(old.textContent,fresh.textContent);
    if(!hit)return;
    const {value,unit,before,after}=hit;
    const zone=(el,quoted)=>{
      const u=el.querySelector("u"),m=el.querySelector("mark");
      if(!u||!m||el.querySelectorAll("mark").length!==1||m.textContent!==quoted)return;
      if(u.contains(m))return "内";
      if(!m.contains(u))return u.compareDocumentPosition(m)&Node.DOCUMENT_POSITION_FOLLOWING?"后":"前";
    };
    const where=zone(old,before);
    if(!where||where!==zone(fresh,after))return;
    const inside=where==="内",kind=unit?(value?"数字和单位":"单位"):"数字";
    if(note&&!unit)return;
    const change=before+" → "+after;
    if(label&&!note)label.textContent=kind+"有变　"+change;
    const advice=row.body?"请核对旧笔记是否还适用。":"";
    if(inside){
      if(head.textContent!=="核对改写"||
         !["请核对数字、时间或单位。","前后文吻合，请核对中间的改写。","请核对数字或单位。"].includes(tip.textContent.trim()))return;
      head.textContent="高亮里的"+kind+"变了";
      tip.textContent=row.body?"带到新版后，旧笔记会附在改过的文字上。请核对笔记是否还适用。":
        "带到新版后，会标黄新版的文字。两份原文件都不变。";
    }else{
      if(old.querySelector("u").textContent!==fresh.querySelector("u").textContent)return;
      const plain=head.textContent==="前后文有改动"&&tip.textContent==="黄色是高亮范围。删除线和下划线标出原文改动。";
      const numeric=head.textContent==="数字变了，高亮没变"&&tip.textContent.startsWith("改动的数字在高亮");
      if(!plain&&!numeric)return;
      head.textContent=kind+"变了，高亮没变";
      tip.textContent="改动在高亮"+where+"面。"+(unit?"修改后的单位":"新数值")+"不在黄色范围内。"+advice;
    }
    if(label)label.textContent=change;
    else head.parentElement.append(editionText("span","changedNumber",change));
  }
  return {pair,show};
})();
export {printedQuantities};
