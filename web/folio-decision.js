  const controls=[control("看原页",inspect,"textLink","proofPage")];
  if(at>0)controls.push(previous);
  const laterButton=control("稍后",()=>choose(false),"soft","proofLater");
  const memo=r.body?'<p class="proofMemo">笔记　<bdi>'+esc(r.body)+'</bdi></p>':"";
  const confirmEdit=()=>{
    if(!unchanged()){cancel();return}
    const warning='<div class="proofLead"><strong>批注 '+(r.index+1)+'</strong>　'+
      "请比较两版完整选区。"+memo+'</div>'+
      wholeExcerpts(entry)+
      '<p class="proofKey">保留了原换行和空格。部分差异可能没有着色。拿不准时选「稍后」。</p>';
    // The affirmative action moves away from the advance button. Tapping
    // the bottom right twice must never commit an editorial revision.
    modal("这条笔记还适用吗？",warning,[
      control("返回对读",()=>presentSheet(run,stack),"textLink","proofBackToText"),
      control("仍选入",()=>{
        if(!unchanged()){cancel();return}
        choose(true);
      },"soft","proofChoose"),
      control("稍后",()=>choose(false),"primary","proofLater")
    ],"proofDesk proofReview");
    redraw();
  };
  controls.push(laterButton,entry.delta===2?
    control("核对差异",confirmEdit,"primary","proofReview"):
    control(entry.anchor&&entry.anchor.count>1?"选入第 "+(chosen(r).page+1)+" 页":"选入",()=>choose(true),"primary","proofChoose"));
