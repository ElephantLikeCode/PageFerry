// Reading a whole sheet on a short display can make a single word too small.
// The enlarged lines are taken from the very same rendered PDF, with no
// virtual marker or separately generated image layered on top of them.
function prepareDetail(root,q){
  let enlarged=false;
  const frame=root.querySelector(".leafFrame");
  const link=editionText("button","","放大两处");link.id="leafZoom";link.type="button";
  const mount=editionText("section","leafDetail","");mount.id="leafDetails";mount.hidden=true;
  link.setAttribute("aria-controls",mount.id);link.setAttribute("aria-pressed","false");
  const canvases=[];
  for(const [index,title] of ["2　Results","3　Discussion"].entries()){
    const area=document.createElement("figure"),canvas=document.createElement("canvas");
    area.append(editionText("figcaption","",title),canvas);
    canvas.setAttribute("role","img");canvases.push(canvas);mount.append(area);
  }
  q("Caption").before(link);
  frame.after(mount);
  link.onclick=()=>{
    enlarged=!enlarged;
    frame.hidden=enlarged;mount.hidden=!enlarged;
    link.setAttribute("aria-pressed",String(enlarged));
    link.textContent=enlarged?"整页":"放大两处";
  };
  return (source,book,old)=>{
    const ranges=[];
    for(const [i,canvas]of canvases.entries()){
      const r=book.rows[i],marked=old||r.action==="keep";
      const quote=clipText(old?book.a:book.b,old?r.from:chosen(r)).trim();
      const label=i===0?(old?"测量值 3.2 mm":"测量值 5.2 mm"):(old?"调整后差异显著":"调整后差异不显著");
      const text=label+"，"+(marked?"标黄 "+quote:"没有高亮");
      ranges.push(text);
      canvas.setAttribute("aria-label",text);
      canvas.width=270*3;canvas.height=21*3;
      canvas.getContext("2d").drawImage(source,62*3,(i===0?172:534)*3,270*3,21*3,0,0,270*3,21*3);
    }
    q("Page").setAttribute("aria-label",q("Caption").textContent+"。"+ranges.join("。"));
  };
}
