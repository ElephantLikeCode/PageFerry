// One fictional figure note. The repeated caption is generated afresh
// in this repository. Neither input is an extract from a published PDF.
import {PDFDocument, PDFName, PDFHexString, StandardFonts, rgb} from "pdf-lib";
import assert from "node:assert/strict";

export async function panels(revised){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);doc.setModificationDate(date);
  doc.setTitle("Two views of the harbour");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [serif,title,sans]=await Promise.all([StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(k=>doc.embedFont(k)));
  const page=doc.addPage([612,792]);
  const teal=rgb(.05,.37,.33),ink=rgb(.13,.19,.21),rule=rgb(.57,.68,.67);
  const put=(text,y,size=13,font=serif,color=ink,x=62)=>{
    assert(font.widthOfTextAtSize(text,size)+x<553);
    page.drawText(text,{x,y,size,font,color});
  };
  const line=(x,y,w,c=rule)=>page.drawLine({start:{x,y},end:{x:x+w,y},color:c,thickness:.7});
  put("NORTH PIER    /    THE HARBOUR IN WINTER",738,9,sans,teal);
  line(62,725,488);
  put("Measuring a winter tide",667,28,title);
  put("Figure 2. A small dot records the water level at fifteen minute intervals.",630);
  const block=(west,top)=>{
    const x=62;
    put(west?"(B) West pier":"(A) East pier",top,16,title,teal);
    const points=west?[2,1,3,7,8,7,7,4,0,2,4,6,6,4,2]:[5,6,7,4,3,2,1,2,3,6,7,5,4,2,1];
    for(const v of [0,4,8])line(x,top-94+v*7,486);
    for(const [i,v]of points.entries()){
      page.drawCircle({x:x+18+32*i,y:top-94+v*7,size:3.5,color:teal});
    }
    put(west?"The observer recorded the flood tide by the western landing.":
      "The observer recorded the ebb tide below the eastern steps.",top-125);
    const prefix="The painted scale along the wall was used to locate the ";
    const target="tide line";
    const y=top-145;
    put(prefix+target+" on each photograph.",y);
    put("The measurements were taken from the same reference point throughout the survey.",top-165);
    put(west?"A ferry crossed the bay shortly after sunrise.":
      "A small boat remained tied to the rails all morning.",top-185);
    if(!revised){
      const l=x+serif.widthOfTextAtSize(prefix,13),r=x+serif.widthOfTextAtSize(prefix+target,13);
      const t=y+11,b=y-2;
      const mark=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
        Rect:[l,b,r,t],QuadPoints:[l,t,r,t,l,b,r,b],C:[1,.81,.32],F:4,
        Contents:PDFHexString.fromText("这条批注只指东栈桥 (A)，请核对退潮时的水位线。")});
      page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(mark)]));
    }
  };
  block(false,578);
  if(revised)block(true,327);
  line(62,92,488);
  put("PageFerry   /   Fictional observations",71,10,sans,teal);
  return Buffer.from(await doc.save());
}
