// Fictional field note and author reply for the source comparison.
// All page content, including the numbers and the comment, is invented.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";

export const tideNote="这里的水位差是 12 厘米。修订后正文用了哪个数？";
export async function tideLog(revised){
  const pdf=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  pdf.setTitle("The eastern gauge");pdf.setAuthor("PageFerry examples");
  pdf.setCreator("PageFerry");pdf.setProducer("PageFerry");
  pdf.setCreationDate(date);pdf.setModificationDate(date);
  const [text,italic,display,ui]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(face=>pdf.embedFont(face)));
  const ink=rgb(.12,.18,.17),sea=rgb(.01,.35,.33),umber=rgb(.52,.23,.09);
  function page(i){
    const s=pdf.addPage([504,588]);
    const line=(y,body,size=14,font=text,color=ink,x=43)=>{
      assert(x+font.widthOfTextAtSize(body,size)<467,body);
      s.drawText(body,{x,y,size,font,color});
    };
    const hair=y=>s.drawLine({start:{x:43,y},end:{x:461,y},thickness:.6,color:sea});
    line(542,"HARBOUR NOTES     /     TIDAL RANGE",10,ui,sea);
    line(542,"0"+i,10,ui,sea,448);hair(528);hair(79);
    line(55,"Fictional field survey    /    PageFerry",10,ui,sea);
    return {s,line};
  }
  const {s,line}=page(1);
  line(472,"The eastern gauge",24,display);
  line(440,"A field note on the calibration of the new scale",16,italic,sea);
  line(385,"On the morning tide our team read both scales from the walkway.");
  line(364,"Both clocks were set to the same time. We repeated the survey");
  line(343,"after the flood and checked the reference point on each post.");
  line(307,"The last observation is reported here in centimetres.");
  const a="At dawn we recorded the water level at the ",word="north-facing";
  const b=" wall. The difference was ";
  line(286,a+"north-");
  line(265,"facing"+b+(revised?"18":"12")+" cm between the two gauges.");
  line(244,"No correction was applied for the height of the walkway.");
  line(193,"See the field register for the original readings.",14,italic,umber);
  if(!revised){
    const x1=43+text.widthOfTextAtSize(a,14),x2=x1+text.widthOfTextAtSize("north-",14);
    const x3=43+text.widthOfTextAtSize("facing",14);
    const note=pdf.context.obj({Type:"Annot",Subtype:"Highlight",P:s.ref,
      C:[1,.84,.31],F:4,Rect:[43,263,x2,298],QuadPoints:[
        x1,298,x2,298,x1,284,x2,284,43,277,x3,277,43,263,x3,263],
      Contents:PDFHexString.fromText(tideNote)});
    s.node.set(PDFName.of("Annots"),pdf.context.obj([pdf.context.register(note)]));
  }else{
    const {line:add}=page(2);
    add(472,"Author response:",23,display,umber);
    add(426,"Reviewer #1 (Public review):",16,display);
    add(395,"Please check the difference between the two readings.");
    add(343,"The sentence in the earlier edition read as follows:",14,italic,sea);
    add(307,'"'+a+word+" wall. The");
    add(286,"difference was 12 cm between the two gauges.");
    add(265,'No correction was applied for the height of the walkway."');
    add(205,"We checked the log and revised the figure in the report.");
    add(184,"The earlier reading is quoted here for reference only.");
  }
  return Buffer.from(await pdf.save({useObjectStreams:false,updateFieldAppearances:false}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const samples=await Promise.all([false,true].map(v=>tideLog(v)));
  process.stdout.write(JSON.stringify(samples.map(buf=>buf.toString("base64"))));
}
