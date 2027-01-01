// Presentation only. The decision array, source notes and PDF bytes never
// come from the visual diff. Do not replace a specific safety warning.
function clarifyMark(r){
  if(!r||r.type!=="Highlight"||project.readOnly||r.byRule||r.readerHold||r.readerLocked||
     r.status==="unsupported"||r.reason==="duplicate"||publicationAlerts.has(r)||contactDisputes.has(r))return;
  const sheet=$("focus").querySelector(".editionDesk.selectedText:not(.readingExercise)");
  if(!sheet)return;
  const old=sheet.querySelector(".old .excerpt"),after=sheet.querySelector(".new .excerpt");
  const headline=sheet.querySelector(".readLabel h2"),meaning=sheet.querySelector(".explain > p");
  if(!old||!after||!headline||!meaning)return;
  const simple=s=>s.replace(/\s+/gu," ").trim();
  const standard=meaning.textContent==="黄色是高亮范围。删除线和下划线标出原文改动。";
  const canRename=headline.textContent==="前后文有改动";
  const strict=e=>{
    const highlights=e.querySelectorAll("u"),marks=e.querySelectorAll("mark");
    if(highlights.length!==1||marks.length>1)return;
    const u=highlights[0],mark=marks[0];
    if(!u.textContent.trim()||u.querySelector("mark")||mark?.contains(u))return;
    return {words:simple(u.textContent),mark,token:mark?simple(mark.textContent):"",
      side:!mark?"":(u.compareDocumentPosition(mark)&Node.DOCUMENT_POSITION_FOLLOWING?"后":"前")};
  };
  const x=strict(old),y=strict(after);
  if(!x)return;
  const labels=sheet.querySelectorAll(".refine button[data-alt]");
  const isCue=s=>/^(?:not|never|no|without|未|不|并非|并不|没有|无法|不能)$/iu.test(s);
  const spanPlain=s=>s&&!s.tail&&!s.pin&&!s.parts&&!s.patch&&Number.isInteger(s.start)&&Number.isInteger(s.end);
  // Two choices can only be described as width differences if they end on
  // the very same printed letter. A similar quote elsewhere is a location.
  if(labels.length===2&&r.choices.length===2){
    const choices=r.choices.map((c,idx)=>({c,idx,t:c.to}));
    if(choices.every(({c,t})=>c.evidence!=="manual"&&spanPlain(t))){
      const [wide,short]=choices.sort((a,b)=>a.t.start-b.t.start);
      if(wide.t.page===short.t.page&&wide.t.end===short.t.end&&wide.t.start<short.t.start){
        const a=simple(clipText(project.b,short.t)),b=simple(clipText(project.b,wide.t));
        const cue=b.endsWith(a)?b.slice(0,b.length-a.length).trim():"";
        if(a===x.words&&isCue(cue)&&(b===cue+" "+a||(!/^[a-z]/i.test(cue)&&b===cue+a))){
          const wideNow=r.chosen===wide.idx;
          if(r.manual&&headline.textContent==="核对所选位置"&&
             meaning.textContent==="你已手动选择新版位置，请确认选中的文字范围。"&&
             simple(clipText(project.b,chosen(r)))===(wideNow?b:a)){
            headline.textContent=wideNow?"高亮包含 "+cue:"高亮未包含 "+cue;
            meaning.textContent="这两种范围都在同一句。黄色是要带到新版的高亮，请核对范围。";
            // The selection-only view drops the sentence when changing the
            // width. Restore the physical line only if both sides agree.
            const printed=(book,t)=>{
              if(!spanPlain(t))return;
              const page=book.pages[t.page],lo=page.offsets[t.start],hi=page.offsets[t.end];
              if(!Number.isInteger(lo)||!Number.isInteger(hi)||hi<=lo)return;
              const raw=page.raw,word=raw.slice(lo,hi),tail=word.match(/\s*$/u)[0];
              const line=raw.indexOf("\n",hi);
              const left=raw.slice(raw.lastIndexOf("\n",lo-1)+1,lo);
              const right=tail+raw.slice(hi,line===-1?raw.length:line);
              if(left.length+right.length>165||/[\n\r]/.test(word)||simple(word)!==simple(clipText(book,t)))return;
              return {left,right};
            };
            const from=printed(project.a,r.from),to=printed(project.b,wide.t);
            if(from&&to&&simple(from.left)===simple(to.left)&&simple(from.right)===simple(to.right)&&
               simple(old.textContent)===a&&simple(after.textContent)===(wideNow?b:a)){
              old.prepend(document.createTextNode(from.left));
              old.append(document.createTextNode(from.right));
              if(!wideNow)after.prepend(editionText("mark","",b.slice(0,b.length-a.length)));
              after.prepend(document.createTextNode(to.left));
              after.append(document.createTextNode(to.right));
            }
          }
          const explain=sheet.querySelector(".refine h3");
          if(explain&&!explain.querySelector(".extentTitle"))explain.prepend(editionText("span","extentTitle","新版高亮范围"));
          const compare=sheet.querySelector("#seePlaces");
          if(compare)compare.textContent="比较范围";
          for(const el of labels){
            const idx=Number(el.dataset.alt),inc=idx===wide.idx;
            const title=el.querySelector("span");
            if(title)title.textContent=inc?"连同 "+cue+" 标黄":"只标原短语";
            el.title=inc?b:a;
          }
        }
      }
    }
  }
  if(!y||!standard||!canRename||x.words!==y.words||r.manual||!y.mark)return;
  const numeric=t=>/^[+\-−]?\d+(?:[.,]\d+)*%?$/u.test(t);
  if(x.side===y.side&&numeric(x.token)&&numeric(y.token)&&x.token!==y.token&&sheet.querySelector(".changedNumber")){
    headline.textContent="数字变了，高亮没变";
    meaning.textContent="改动的数字在高亮"+y.side+"面，没有标黄。"+(r.body?"请看旧笔记是否还适用。":"可以保留原来的高亮。");
    // Keep a short printed unit with its number, even on narrow screens.
    for(const el of [x.mark,y.mark]){
      const next=el.nextSibling;
      const hit=next?.nodeType===Node.TEXT_NODE&&next.textContent.match(/^[ \t](?:mm|cm|km|kg|mg|ml|mL|ms|Hz|kHz|MHz|kW|MPa|Pa|m|g|s|h|°C|°F|%)(?=$|[\s,.;:，。)])/u);
      if(hit){
        next.splitText(hit[0].length);
        const group=document.createElement("span");
        group.style.whiteSpace="nowrap";
        el.before(group);group.append(el,next);
      }
    }
    return;
  }
  if(!x.mark&&isCue(y.token)&&sheet.querySelector(".changedCue")){
    headline.textContent="高亮"+y.side+"多了 "+y.token;
    meaning.textContent="黄色仍只标出原短语。新增的否定词可能改变句意。"+
      (sheet.querySelector(".extentTitle")?"可以在“新版高亮范围”里选择。":"请核对原句再决定。");
  }
}
