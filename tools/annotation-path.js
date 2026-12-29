// Inserted inside inkReader. It closes over the validated PDF reader and stream types.
function annotationPath(){
  if(highlights==="printMark")return async(r,q,alpha)=>{
    const match=/^(\d+)R(\d*)$/.exec(r.id);
    if(!match)return;
    const d=ctx.lookup(lib.PDFRef.of(+match[1],+match[2]));
    if(!(d instanceof Dict)||name(get(d,"Subtype"))!==r.type||
       ["OC","A","AA","IRT","ExData","Measure","IT","Rotate","BS","BE","RC"].some(k=>get(d,k))||
       ![0,4].includes(number(get(d,"F"),0))||number(get(d,"CA"),1)!==alpha)return;
    const ap=get(d,"AP"),form=ap instanceof Dict&&get(ap,"N");
    if(!(form instanceof Stream)||ap.keys().length!==1||form.getContents().length>30000)return;
    if(!form.dict.keys().every(k=>["Type","Subtype","FormType","BBox","Resources","Length","Filter"].includes(k.decodeText())))return;
    const rs=get(form.dict,"Resources");
    if(rs&&(!(rs instanceof Dict)||!rs.keys().every(k=>k.decodeText()==="ExtGState")))return;
    const gs=get(rs,"ExtGState");
    if(gs&&(!(gs instanceof Dict)||gs.keys().length>2))return;
    const rgb=list(get(d,"C"),3),rect=list(get(d,"Rect"),4);
    if(rect.length!==4||rgb.length!==3||rgb.some((v,i)=>v<0||v>1||Math.abs(v-r.color[i])>.005))return;
    const [l,b,h,t]=rect;
    if(h<=l||t<=b)return;
    const v=await passiveForm(form,0);
    if(!v?.bytes?.length||v.bytes.length>32000||v.matrix||v.raster)return;
    if(r.type==="Text"){
      if(!r.onPaper||!zArray(rect,r.paper?.rect)||!zArray(v.bbox,[0,0,h-l,t-b])||
         Math.max(h-l,t-b)>60||gs)return;
    }else{
      if(!r.anchored||!q?.length||q.length>640||!zArray(rect,v.bbox))return;
      const original=list(get(d,"QuadPoints"),640);
      if(!closeShape(original,q)||!closeShape(viewportBounds(q),rect))return;
    }
    return {ap:v,rgb,rect};
  };

}
