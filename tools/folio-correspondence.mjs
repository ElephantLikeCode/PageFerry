// A fictional peer review. No text from the studies, dates from the
// workstation or hosted assets. Reproducible on a clean build.
import {PDFDocument, PDFHexString, PDFName, StandardFonts, rgb} from "pdf-lib";
import assert from "node:assert/strict";

export async function correspondence(revised) {
  const pdf=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  pdf.setCreationDate(date);pdf.setModificationDate(date);
  pdf.setAuthor("PageFerry examples");pdf.setCreator("PageFerry");pdf.setProducer("PageFerry");
  pdf.setTitle("Readings at North Pier - editorial correspondence");
  const [roman,bold,italic,sans]=await Promise.all(
    [StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.TimesRomanItalic,StandardFonts.Helvetica]
    .map(name=>pdf.embedFont(name)));
  const ink=rgb(.12,.18,.2),sea=rgb(0,.35,.31),grey=rgb(.32,.38,.39),muted=rgb(.69,.75,.73);
  const letter=(reply)=>{
    const page=pdf.addPage([612,792]);
    const put=(s,y,size=13,f=roman,color=ink,x=62)=>{
      assert(x+f.widthOfTextAtSize(s,size)<562,s);
      page.drawText(s,{x,y,size,font:f,color});
    };
    const rule=y=>page.drawLine({start:{x:62,y},end:{x:550,y},color:muted,thickness:.68});
    put("NORTH PIER    /    FIELD NOTES",737,9,sans,sea);
    put(reply?"REPLY   02":"REPORT   01",737,9,sans,grey,481);
    rule(725);
    put(reply?"Author response":"Reviewer's report",666,28,bold);
    put(reply?"Letter to the editor   /   Record of the original comment":"Review of the calibration study   /   Site B",638,13,italic,grey);
    put(reply?"Original comment:":"Summary:",582,14,bold,sea);
    const quoted=[
      "The new manuscript compares the timing of two mechanical gauges at the pier.",
      "A short note in the station register describes how the clocks were set each morning.",
      "The authors used that information to bring the two records to a common time scale.",
      "The two gauges disagreed by less than one minute.",
      "The revised calibration "+(revised&&!reply?"":"still ")+"needs an independent check against the field log.",
      "One assistant worked at North Pier and another collected readings offshore.",
      "I would ask the authors to describe the procedure they followed when a boat",
      "was unable to reach the outer platform and only one of the gauges was accessible."
    ];
    const notes=[];
    for(const [i,line] of quoted.entries()){
      const y=543-23*i;
      put(line,y,13,roman,ink,reply?76:62);
      if(!revised&&i===3){
        const l=62,r=l+roman.widthOfTextAtSize(line,13),t=y+11,b=y-2;
        const mark=pdf.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
          Rect:[l,b,r,t],QuadPoints:[l,t,r,t,l,b,r,b],C:[1,.83,.32],F:4,
          Contents:PDFHexString.fromText("请引用初稿原话，保留后一句里的 still。")});
        notes.push(pdf.context.register(mark));
      }
    }
    if(notes.length)page.node.set(PDFName.of("Annots"),pdf.context.obj(notes));
    if(reply){
      put("Response:",321,14,bold,sea);
      put("The full register now accompanies the revised paper. The report printed on",286);
      put("the first page was edited for publication. We reproduce its earlier wording",263);
      put("above to preserve the exchange that prompted the additional documentation.",240);
    }else{
      put("Editorial note:",321,14,bold,sea);
      put(revised?"The report was shortened for publication. The author's letter includes":"The editor has requested a response to the comment on the station register.",286);
      put(revised?"the wording of the original report. Both documents are included in this file.":"The documents will be published together after the next revision.",263);
    }
    rule(83);
    put("PageFerry     /     Fictional reading exercise",61,10,italic,grey);
    put(reply?"02":"01",61,10,sans,grey,536);
  };
  letter(false);
  if(revised)letter(true);
  return Buffer.from(await pdf.save());
}
