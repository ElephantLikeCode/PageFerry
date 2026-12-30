// A short fictional note with one real compound and one line-wrap.
// The continuous occurrence in the other section is a deliberate decoy.
import assert from "node:assert/strict";
import {PDFDocument,PDFHexString,PDFName,StandardFonts,rgb} from "pdf-lib";
import {pathToFileURL} from "node:url";

export const pierNote="只核对东栈桥（East Pier）的水位计。";
export const wording="long-term drift in the tide gauge after recalibration";
export async function piers(revised){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);doc.setModificationDate(date);
  doc.setTitle("Station notes / A fictional field exercise");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [type,bold,sans]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,
    StandardFonts.Helvetica].map(n=>doc.embedFont(n)));
  const page=doc.addPage([452,508]),left=38;
  const ink=rgb(.1,.15,.18),sea=rgb(.02,.33,.31),ash=rgb(.34,.37,.39);
  function line(text,y,size=14,font=type,colour=ink,x=left){
    assert(x+font.widthOfTextAtSize(text,size)<=416,text);
    page.drawText(text,{x,y,size,font,color:colour});
  }
  const rule=(y,c=ash)=>page.drawLine({start:{x:left,y},end:{x:414,y},color:c,thickness:.6});
  line("TIDE RECORDS     /     FIELD NOTES",466,9,sans,sea);
  line(revised?"ISSUE 02":"ISSUE 01",466,9,sans,ash,374);
  rule(451,sea);
  line("Drift at two stations",411,25,bold);
  line("Staff readings taken at noon, 12 to 19 April",386,13,type,ash);
  line("01    West Pier",337,16,bold,sea);
  if(revised){
    line("The West Pier log shows no evidence of",310);
    line(wording+".",290);
  }else{
    line("The West Pier log was still at the harbour office.",310);
    line("We requested a copy for comparison.",290);
  }
  line("02    East Pier",230,16,bold,sea);
  if(revised){
    line("A second visit to the East Pier confirmed the long-",203);
    line("term drift in the tide gauge after recalibra-",183);
    line("tion. A new set of readings is due in June.",163);
  }else{
    line("A second visit to the East Pier confirmed the",203);
    line(wording+".",183);
    line("A new set of readings is due in June.",163);
    const end=left+type.widthOfTextAtSize(wording,14);
    const mark=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
      Rect:[left,180,end,194],QuadPoints:[left,194,end,194,left,180,end,180],
      C:[1,.8,.2],F:4,Contents:PDFHexString.fromText(pierNote)});
    page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(mark)]));
  }
  rule(75);
  line("PageFerry    /    Fictional field exercise",54,9,sans,ash);
  line("1",54,10,sans,ash,408);
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const files=await Promise.all([false,true].map(piers));
  process.stdout.write(JSON.stringify(files.map(b=>b.toString("base64"))));
}
