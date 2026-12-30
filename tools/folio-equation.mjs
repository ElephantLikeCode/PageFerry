// A short equation with a raised digit. No paper, font or image is fetched.
import {PDFDocument, PDFName, PDFHexString, StandardFonts} from "pdf-lib";

export async function equation(version="source"){
  const source=version==="source";
  const doc=await PDFDocument.create({updateMetadata:false});
  const page=doc.addPage([480,590]),font=await doc.embedFont(StandardFonts.TimesRoman);
  const draw=(s,x,y,size=12)=>page.drawText(s,{x,y,size,font});
  const start=161,stop=195;
  draw("Harbour field notes",44,535,18);
  draw(source?"03    /    Derivation":"04    /    Appendix",340,536,12);
  page.drawLine({start:{x:44,y:520},end:{x:436,y:520},thickness:0.7});
  draw(source?"3.1   Eastern pier":"A.2   Western pier",44,465,16);
  draw(source?"This relation uses the coastal gauge at dawn.":
    "The same formula now refers to the offshore gauge.",44,432,13);
  draw("Q  =",122,315,14);
  draw("N",start,315,14);
  draw(version==="digit"?"3":"2",start+10.5,322,9);
  draw(version==="sign"?"-":"+",start+17,315,14);
  draw("t",start+29+(version==="moved"?1:0),315,14);
  draw("(1)",384,315);
  if(version==="pixels")page.drawRectangle({x:175,y:334,width:3,height:2});
  draw(source?"Note 1. Use the local time of sunrise.":"Note 1. Times are given in UTC.",44,195);
  draw("Printed sample     /     PageFerry",44,42,11);
  if(source||version==="existing"){
    const marker=doc.context.obj({Type:PDFName.of("Annot"),Subtype:PDFName.of("Highlight"),F:4,
      Contents:PDFHexString.fromText(source?"检查 N 的平方，旧版使用东栈桥的读数。":"已有批注"),
      QuadPoints:[start,330,stop,330,start,311,stop,311],
      Rect:[start-1,310,stop+1,331],C:[1,0.9,0]});
    page.node.addAnnot(doc.context.register(marker));
  }
  return Buffer.from(await doc.save({useObjectStreams:false}));
}
