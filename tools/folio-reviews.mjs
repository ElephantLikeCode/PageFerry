// Two passages share the entire comment and the nearest heading.
// Only the *earlier* lines explain that one is quoted in a reply.
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

export const reviewNote="这是给审稿人原文的笔记。不要移到作者答复中引用的那一段。";
export async function reviews(revised){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);
  doc.setModificationDate(date);
  doc.setTitle("A note on the tide records");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [text,head,small]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,
    StandardFonts.Helvetica].map(f=>doc.embedFont(f)));
  const sea=rgb(.02,.33,.32),ink=rgb(.11,.17,.21),pale=rgb(.39,.45,.46);
  const section=(quoted,number)=>{
    const p=doc.addPage([474,558]);
    function line(content,y,size=14,font=text,color=ink,x=40){
      assert(x+font.widthOfTextAtSize(content,size)<446,content);
      p.drawText(content,{x,y,size,font,color});
    }
    function rule(y){
      p.drawLine({start:{x:40,y},end:{x:434,y},color:pale,thickness:.6});
    }
    line("LETTERS    /    COASTAL OBSERVATORY",514,10,small,sea);
    line(revised?"02":"01",514,10,small,sea,418);
    rule(502);
    if(quoted){
      line("Author response:",450,24,head,sea);
      line("We reproduce the comment before giving our reply.",418);
    }else{
      line("Review of the winter tide records",450,24,head,sea);
      line("The following report is printed with the reviewer's permission.",418);
    }
    line("Reviewer #1 (Public review):",367,17,head,sea);
    line("Summary:",332,14,head);
    line("The tide gauge was moved to the east wall during the survey.",305);
    line("Before publication, please check the calibration log and report",284);
    const intro="the date of the ",quote="first reading after the move";
    const y=263;
    line(intro+quote+" at the new site.",y);
    line("The table currently gives only the month and the station name.",242);
    line("Without the date, the photographs cannot be put in order.",221);
    if(quoted){
      rule(182);
      line("Reply",145,16,head,sea);
      line("We added the date to Table 3 and corrected the legend.",118);
    }
    if(!revised){
      const x=40+text.widthOfTextAtSize(intro,14),r=x+text.widthOfTextAtSize(quote,14);
      const b=y-2,t=y+12;
      const note=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,
        C:[1,.81,.14],F:4,Rect:[x,b,r,t],QuadPoints:[x,t,r,t,x,b,r,b],
        Contents:PDFHexString.fromText(reviewNote)});
      p.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(note)]));
    }
    rule(78);
    line("Fictional review     /     PageFerry",55,10,small,pale);
    line(String(number),55,10,small,pale,422);
  };
  if(revised)section(true,1);
  section(false,revised?2:1);
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const files=await Promise.all([false,true].map(reviews));
  process.stdout.write(JSON.stringify(files.map(v=>v.toString("base64"))));
}
