// A FreeText annotation has both an appearance on the page and a
// default appearance used after editing. The first scales with Rect,
// the second needs its own measured font size. Never transform a callout
// or a dependent annotation as an independent note.
function printSize(da,scale){
  inkRequire(da?.asBytes&&finiteInk(scale)&&scale>0);
  const bytes=noteTextProgram(da.asBytes(),{},true).bytes;
  const a=String.fromCharCode(...bytes).trim().split(/\s+/);
  const at=a.indexOf("Tf");
  inkRequire(at>=2&&at===a.lastIndexOf("Tf")&&a[at-2].startsWith("/"));
  // Leave text positioning, spacing and leading with the original.
  inkRequire(!a.some(k=>["Tc","Tw","Tz","TL","Ts"].includes(k)));
  const old=Number(a[at-1]),now=scale*old;
  inkRequire(finiteInk(old)&&old>=1&&old<=640&&now>=1&&now<=640);
  a[at-1]=num(now);
  const clean=noteTextProgram(new TextEncoder().encode(a.join(" ")),{},true).bytes;
  return {old,now:Number(a[at-1]),data:String.fromCharCode(...clean)};
}
function printBox(lib,core,p,q,pen,placement){
  inkRequire(pen.drawing&&pen.row.type==="FreeText"&&placement.verified&&placement.matrix&&
    !placement.turn&&[0,4].includes(pen.flags)&&!pen.row.readerPolicy?.hold&&
    !pen.row.replyTo&&!pen.row.replies?.length&&pen.ap&&pen.shape?.DA&&
    !pen.shape.CL&&pen.shape.IT!=="FreeTextCallout"&&!pen.shape.LE&&
    placement.matrix[0]>=.5&&placement.matrix[0]<=2);
  const tf=printSize(pen.shape.DA,placement.matrix[0]);
  const copy=carryDrawing(core,p,q,pen,placement,true);
  copy.shape.DA=lib.PDFString.of(tf.data);
  const box=zNativeBox(pen.row,pen);
  if(box){
    inkRequire(Math.abs(box.size-tf.old)<.1);
    copy.zFitted={...box,rect:copy.rect.slice(),size:tf.now};
  }
  return copy;
}
// Limit the additional appearance pass to original, passive marks with
// known identities and geometry. All instructions go through cleanPaths.
// A generic appearance is used when any part of the predicate fails.
function printStyle(a){
  let budget=8*1024*1024,load;
  return async(r,s,q,alpha)=>{
    if(!a||!zNamed(r.persistentName)||r.zSource?.key!==r.persistentName.slice(7)||
        !["Text","Highlight","Underline"].includes(r.type)||r.manual||r.status!=="same"||
        r.replyTo||r.replies?.length||r.readerPolicy?.hold||s.tail||s.parts||
        !a.bytes||a.bytes.length>80*1024*1024||budget<32768)return;
    try{
      const parse=await(load??=inkReader(a,"printMark"));
      const style=await parse(r,q,alpha);
      if(!style)return;
      budget-=1024+style.ap.weight;
      if(budget>=0)return style;
    }catch{}
  };
}
