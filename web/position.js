async function findTarget(){
  const row=rowAt(),book=project.b;
  if(row.strokes||row.type==="Caret"||row.brokenEdit)return;
  const pin=row.type==="Text";
  let boxesMode=false,head=null;
  let page=chosen(row)?.page??Math.min(book.count-1,row.page), proposed=null,first=null,serial=0;
  const prompt='<div class="findTools"><div class="findBar"><label for="needle">搜索新版</label><input type="search" autocomplete="off" maxlength="250" id="needle" placeholder="搜几个未改动的字"><button id="runSearch" class="soft">查找</button></div>'+
    '<div id="hits" hidden></div><div class="manualTools"><label>第 <input type="number" id="manualP" min="1" max="'+book.count+'" value="'+(page+1)+'"> / '+book.count+' 页</label><button class="mini" id="manualL" aria-label="前一页">'+icon("prev")+'</button><button class="mini" id="manualR" aria-label="后一页">'+icon("next")+'</button>'+
    (pin?"":'<button class="textLink" id="boxMode" aria-pressed="false">分段框选</button><button class="textLink" id="undoBox" hidden>撤回</button><button class="textLink" id="nextPart" hidden>接下一页</button><button class="textLink" id="backPart" hidden>返回前段</button>')+
    '<span id="manualHint"></span></div>'+
    '<div id="positionText" role="status"></div></div><div id="targetCanvas"></div>';
  modal(pin?"在新版放置便签":"在新版另找位置",prompt,[["取消",closeModal],["使用选中位置",()=>{
    if(!proposed)return;
    const s=proposed;
    closeModal();
    applyRows([row],r=>{
      r.choices=[{to:s,exact:false,evidence:"manual"},...r.choices.filter(c=>c.evidence!=="manual"&&spanKey(c.to)!==spanKey(s))];
      r.chosen=0;r.secondPage=false;r.action="";r.manual=true;
    },false);
  },"primary","usePick"]],"wide finder");
  const token=modalToken;
  if(pin)document.querySelector(".findBar").hidden=true;
  const setProposed=s=>{
    proposed=head&&s?{...head,tail:s}:s;
    $("usePick").disabled=!s||!validTarget(book,row,proposed);
    if(pin){
      setText("positionText",s?"便签放在第 "+(s.page+1)+" 页的蓝色方框处。可再次点选。":short(row.body||"独立便签",85));
      return;
    }
    hide("nextPart",!s||!!head||s.page+1>=book.count||$("usePick").disabled);
    hide("backPart",!head);
    const note=head?"已留第 "+(head.page+1)+" 页的前段。请在下一页选后段。":"选择新版中要标记的文字。";
    const picked=s?(head?
      "第 "+(head.page+1)+"–"+(s.page+1)+" 页 · "+short(clipText(book,head),42)+" ／ "+short(clipText(book,s),65):
      "第 "+(s.page+1)+" 页 · "+short(clipText(book,s),135)):note;
    setText("positionText",picked);
  };
  async function draw(index,s=null){
    const seq=++serial;
    page=Math.min(book.count-1,Math.max(0,index));
    first=null;
    if(!pin){
      if(s)boxesMode=false;
      $("boxMode").setAttribute("aria-pressed",String(boxesMode));
      $("boxMode").textContent=boxesMode?"改用起止点":"分段框选";
      hide("undoBox");
    }
    setProposed(null);
    $("manualP").value=page+1;
    $("manualP").disabled=!!head;
    $("manualL").disabled=!!head||!page;$("manualR").disabled=!!head||page===book.count-1;
    put("targetCanvas",'<canvas id="manualCanvas" role="img" aria-label="点击新版起点和终点"></canvas>');
    const canvas=$("manualCanvas");
    const valid=()=>seq===serial&&token===modalToken&&canvas.isConnected;
    const tip=pin?"点选页边空白处，为便签留出空间。":boxesMode?
      "点选矩形的两个对角，可以连续框选多处文字。":"依次点首字和末字，或直接搜词。";
    setText("manualHint",tip);
    if(boxesMode)canvas.setAttribute("aria-label","点选同一页上的矩形对角，可重复选取多段文字");
    try{
      const [view,grid]=await Promise.all([renderPage(book,page,[],canvas,true),pin?null:book.grid(page)]);
      if(!valid()||!view)return;
      if(!pin&&!grid.length){setText("positionText",head?"这页没有可定位的文字。点「返回前段」保留之前的选区。":"这页没有可定位的文字，请换页。");return}
      const base=document.createElement("canvas");
      base.width=canvas.width;base.height=canvas.height;base.getContext("2d").drawImage(canvas,0,0);
      const ctx=canvas.getContext("2d");
      const show=(span,scroll=false)=>{
        ctx.drawImage(base,0,0);
        const q=pin?rectQuad(pinBounds(book,span)):quadFrom(book,span,grid);
        if(!q.length){setProposed(null);return}
        const coords=viewQuads(view,q);
        paintQuads(ctx,coords,"rgba(100,163,255,.50)");
        setProposed(span);
        if(scroll){
          const y=viewportBounds(coords)[1]*canvas.clientWidth/view.width;
          const box=$("modalContent");
          box.scrollTop=Math.max(0,y-140);
        }
      };
      if(s)show(s,true);
      const boxes=[];
      let corner=null;
      const refreshBoxes=()=>{
        corner=null;
        const chosen=boxes.length?coveredSpan(book,page,grid,boxes.flat()):null;
        if(!chosen){
          ctx.drawImage(base,0,0);
          setProposed(null);
        }else show(chosen);
        hide("undoBox",!boxes.length);
        setText("manualHint",boxes.length?"已框 "+boxes.length+" 处。"+(head?"笔记保留在前一页。":"可以继续选。"):tip);
      };
      if(boxesMode)$("undoBox").onclick=()=>{
        if(!corner)boxes.pop();
        refreshBoxes();
      };
      canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect();
        const [x,y]=view.convertToPdfPoint((e.clientX-rect.left)*view.width/rect.width,(e.clientY-rect.top)*view.height/rect.height);
        if(pin){
          const point={page,pin:true,x,y};
          if(validTarget(book,row,point))show(point);
          return;
        }
        if(boxesMode){
          if(!corner){
            corner=[x,y];
            const factor=canvas.width/Math.max(1,rect.width);
            ctx.save();
            ctx.beginPath();
            ctx.arc((e.clientX-rect.left)*factor,(e.clientY-rect.top)*factor,4.2*factor,0,2*Math.PI);
            ctx.fillStyle="#174b9c";ctx.fill();
            ctx.strokeStyle="white";ctx.lineWidth=1.65*factor;ctx.stroke();ctx.restore();
            setText("manualHint","再点对角，框住这一段文字。可以撤回重选。");
            $("usePick").disabled=true;hide("nextPart");
            hide("undoBox",false);
            return;
          }
          const [cx,cy]=corner;
          const q=rectQuad([Math.min(x,cx),Math.min(y,cy),Math.max(x,cx),Math.max(y,cy)]);
          if(boxes.length>=64||!coveredSpan(book,page,grid,[...boxes.flat(),...q])){
            refreshBoxes();
            setText("manualHint",boxes.length>=64?"最多合并 64 个框。":"这里没有选到完整文字，已保留之前的选区。");
            return;
          }
          boxes.push(q);refreshBoxes();
          return;
        }
        let best=-1,min=Infinity;
        for(let k=0;k<grid.length;k+=8){
          const scale=(grid[k+6]+grid[k+7])*.5;
          const d=Math.hypot(x-(grid[k]+grid[k+2])*.5-grid[k+4]*scale,y-(grid[k+1]+grid[k+3])*.5-grid[k+5]*scale);
          if(d<min&&d<=Math.max(8,Math.hypot(grid[k+4],grid[k+5])*1.2)){best=k/8;min=d}
        }
        if(best<0){setText("manualHint","请点在具体文字上。");return}
        if(first===null){
          first=best;show({page,start:best,end:best+1});
          $("usePick").disabled=true;hide("nextPart");setText("manualHint","再点选末字。只标一个字时，请再点它一次。");
        }else{
          const map=book.pages[page];
          let start=Math.min(best,first),end=Math.max(best,first)+1;
          while(start>0&&map.offsets[start]===map.offsets[start-1])start--;
          while(end<map.text.length&&map.offsets[end]===map.offsets[end-1])end++;
          show({page,start,end});first=null;
          setText("manualHint","请核对蓝色文字。再点原页可以重新选择。");
        }
      };
    }catch(e){if(valid())setText("targetCanvas",reportError(e))}
  }
  const search=()=>{
    const term=norm($("needle").value);
    if(!term){hide("hits");return}
    const matches=[];
    for(const [i,map] of book.pages.entries()){
      if(head&&i!==head.page+1)continue;
      let pos=0;
      while(pos<map.text.length&&matches.length<80){
        const k=map.text.indexOf(term,pos);if(k<0)break;
        matches.push({page:i,start:k,end:k+term.length});
        pos=k+Math.max(1,term.length);
      }
      if(matches.length>=80)break;
    }
    hide("hits",false);
    if(!matches.length){
      setText("hits","没有完全相同的文字。可以缩短关键词，或直接在下方页面点选。");
      setProposed(null);return;
    }
    put("hits",matches.map((s,i)=>{
      const map=book.pages[s.page];
      return '<button data-hit="'+i+'"><b>第 '+(s.page+1)+' 页</b><span>'+
        esc(describe(map,s.start-14,s.start))+'<mark>'+esc(clipText(book,s))+'</mark>'+
        esc(describe(map,s.end,s.end+14))+'</span></button>';
    }).join("")+(matches.length>=80?"仅显示前 80 个结果。":""));
    $("hits").onclick=e=>{
      const target=e.target.closest("[data-hit]");if(!target)return;
      const s=matches[+target.dataset.hit];
      hide("hits");draw(s.page,s);
    };
    if(matches.length===1){hide("hits");draw(matches[0].page,matches[0])}
    else{setProposed(null);setText("positionText","多个位置包含关键词，请选择其中一项。")}
  };
  if(!pin)listen("boxMode",()=>{
    boxesMode=!boxesMode;
    hide("hits");
    draw(page);
  });
  if(!pin){
    listen("nextPart",()=>{
      if(head||!proposed||$("usePick").disabled||proposed.page+1>=book.count)return;
      head=proposed;
      $("needle").value="";
      $("needle").placeholder="在本页搜后半段";
      hide("hits");
      draw(head.page+1);
    });
    listen("backPart",()=>{
      if(!head)return;
      const restore=head;
      head=null;
      $("needle").value="";
      $("needle").placeholder="搜几个未改动的字";
      hide("hits");
      draw(restore.page,restore);
    });
  }
  listen("runSearch",search);
  $("needle").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)search()};
  listen("manualL",()=>draw(page-1));listen("manualR",()=>draw(page+1));
  $("manualP").onchange=e=>draw(Math.trunc(Number(e.target.value)||1)-1);
  await draw(page,pin?chosen(row):null);
}
