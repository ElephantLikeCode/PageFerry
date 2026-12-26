async function findTarget(){
  const row=rowAt(),book=project.b;
  const pin=row.type==="Text";
  let page=chosen(row)?.page??Math.min(book.count-1,row.page), proposed=null,first=null,serial=0;
  const prompt='<div class="findTools"><div class="findBar"><label for="needle">搜索新版</label><input type="search" autocomplete="off" maxlength="250" id="needle" placeholder="搜几个未改动的字"><button id="runSearch" class="soft">查找</button></div>'+
    '<div id="hits" hidden></div><div class="manualTools"><label>第 <input type="number" id="manualP" min="1" max="'+book.count+'" value="'+(page+1)+'"> / '+book.count+' 页</label><button class="mini" id="manualL" aria-label="前一页">'+icon("prev")+'</button><button class="mini" id="manualR" aria-label="后一页">'+icon("next")+'</button><span id="manualHint">依次点选起点和终点，或直接搜词定位。</span></div>'+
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
    proposed=s;
    $("usePick").disabled=!s;
    if(pin){
      setText("positionText",s?"便签放在第 "+(s.page+1)+" 页的蓝色方框处。可再次点选。":short(row.body||"独立便签",85));
      return;
    }
    setText("positionText",s?"第 "+(s.page+1)+" 页 · "+short(clipText(book,s),135):"选择新版中要标记的文字。");
  };
  async function draw(index,s=null){
    const seq=++serial;
    page=Math.min(book.count-1,Math.max(0,index));
    first=null;
    setProposed(null);
    $("manualP").value=page+1;
    $("manualL").disabled=!page;$("manualR").disabled=page===book.count-1;
    put("targetCanvas",'<canvas id="manualCanvas" role="img" aria-label="点击新版起点和终点"></canvas>');
    const canvas=$("manualCanvas");
    const valid=()=>seq===serial&&token===modalToken&&canvas.isConnected;
    setText("manualHint",pin?"点选页边空白处，为便签留出空间。":"依次点选起点和终点，或直接搜词定位。");
    try{
      const [view,grid]=await Promise.all([renderPage(book,page,[],canvas,true),pin?null:book.grid(page)]);
      if(!valid()||!view)return;
      if(!pin&&!grid.length){setText("positionText","这页没有可定位的文字，请换页。");return}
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
      canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect();
        const [x,y]=view.convertToPdfPoint((e.clientX-rect.left)*view.width/rect.width,(e.clientY-rect.top)*view.height/rect.height);
        if(pin){
          const point={page,pin:true,x,y};
          if(validTarget(book,row,point))show(point);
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
          $("usePick").disabled=true;setText("manualHint","再点选末字。只标一个字时，请再点它一次。");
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
  listen("runSearch",search);
  $("needle").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)search()};
  listen("manualL",()=>draw(page-1));listen("manualR",()=>draw(page+1));
  $("manualP").onchange=e=>draw(Math.trunc(Number(e.target.value)||1)-1);
  await draw(page,pin?chosen(row):null);
}

