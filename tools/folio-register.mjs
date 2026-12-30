// A fictional log. The same procedures apply to the new station,
// but the historical question about North Pier and a changed interval
// require separate judgement. No downloaded paper or third-party note.
import assert from "node:assert/strict";
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";

export async function registerExample(revised){
  const pdf=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  pdf.setCreationDate(date);pdf.setModificationDate(date);
  pdf.setAuthor("PageFerry examples");pdf.setCreator("PageFerry");pdf.setProducer("PageFerry");
  pdf.setTitle("Survey log - two field stations");
  const [text,title,label]=await Promise.all([StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(n=>pdf.embedFont(n)));
  const paper=pdf.addPage([612,792]),ink=rgb(.12,.18,.2),green=rgb(0,.35,.31);
  const write=(s,y,size=13,font=text,color=ink)=>{
    assert(font.widthOfTextAtSize(s,size)<498,s);
    paper.drawText(s,{x:58,y,size,font,color});
  };
  const rule=y=>paper.drawLine({start:{x:58,y},end:{x:554,y},color:green,thickness:.7});
  write(revised?"SOUTH PIER   /   WINTER 2024":"NORTH PIER   /   WINTER 2023",738,11,label,green);
  rule(722);write("Daily station register",670,28,title);
  const paragraphs=[
    [
      "Each morning the observer collected the paper log from the survey room. The first",
      "entry was made at the water line, where the survey crew had fixed a second scale.",
      "Each reading was checked by a second observer.",
      "Both observers initialled the original entry before putting the log back in its case."
    ],[
      "The instrument attendant recorded the colour of the water and the direction of the",
      "wind. A separate camera recorded how the shoreline moved during the high tide.",
      "The tide gauge was installed on the seaward wall.",
      "An observer drew a plan of the mounting bracket in the back of the station register."
    ],[
      "Before leaving the platform the crew copied the notebook onto two separate cards.",
      "One card went to the harbour office and the second travelled with the instrument.",
      "Every correction was entered on a separate line.",
      "These entries carried the date and the initials of the observer who made the change."
    ],[
      "The final entry concerned the interval between successive readings on the chart.",
      "The observer checked the clock against the radio signal before starting each run.",
      revised?"Readings were taken every fifteen minutes.":"Readings were taken every thirty minutes.",
      "The local archive kept the original charts with the notebook and the survey cards."
    ]
  ];
  const comments=["方法栏补上双人复核。","确认北码头 2023 年的安装位置。","方法栏注明保留原记录。","图一按半小时间隔绘制。"];
  const notes=[];
  for(const [j,lines]of paragraphs.entries()){
    for(const [i,line]of lines.entries()){
      const y=625-j*129-i*21;
      write(line,y);
      if(!revised&&i===2){
        const l=58,r=l+text.widthOfTextAtSize(line,13),t=y+11,b=y-2;
        notes.push(pdf.context.register(pdf.context.obj({Type:"Annot",Subtype:"Highlight",P:paper.ref,
          Rect:[l,b,r,t],QuadPoints:[l,t,r,t,l,b,r,b],C:[1,.83,.32],F:4,
          Contents:PDFHexString.fromText(comments[j])})));
      }
    }
  }
  if(notes.length)paper.node.set(PDFName.of("Annots"),pdf.context.obj(notes));
  rule(103);write("PAGEFERRY     /     FICTIONAL SURVEY LOG",78,9,label,green);
  return Buffer.from(await pdf.save());
}
