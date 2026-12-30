// A page number written before a sentence in the text stream is not
// part of that sentence. Generate both positive and negative controls.
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

export const fieldNote="复印日志时，请给东岸站单留一份表格。";
export const dateNote="只核对日期，不要改动原始读数。";
export async function sheets(revised,mode="foot"){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);doc.setModificationDate(date);
  doc.setTitle("Keeper's guide to the shore log");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [face,title,small]=await Promise.all(
    [StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(f=>doc.embedFont(f)));
  const ink=rgb(.1,.16,.22),teal=rgb(.01,.32,.34),quiet=rgb(.32,.38,.41);
  const literal=mode.startsWith("literal"),total=revised&&!literal?5:4,sz=14,margin=57,right=537;
  for(let number=1;number<=total;number++){
    const p=doc.addPage([594,780]);
    function print(text,y,size=sz,font=face,color=ink,x=margin){
      assert(x+font.widthOfTextAtSize(text,size)<=right+0.02,text);
      p.drawText(text,{x,y,size,font,color});
    }
    function rule(y){p.drawLine({start:{x:margin,y},end:{x:right,y},thickness:0.5,color:quiet})}
    const count=n=>n+" of "+total;
    const footer=(s,x=right,y=20)=>print(s,y,10,small,quiet,x-small.widthOfTextAtSize(s,10));
    const body=mode==="body"&&number===2,wrong=mode==="missing"&&number===3;
    if(!wrong)footer(count(number),right,body?635:revised&&number===3&&mode==="slide"?32:20);
    if(number===2&&mode==="echo")footer(count(number),right,635);
    if(number===2&&mode==="double")footer(count(number));
    if(number===2&&mode==="triple"){footer(count(number));footer(count(number))}
    if(number===2&&mode==="offset")footer(count(number),right-15);
    print("COASTAL LOG     /     STATIONERY",728,10,small,teal);
    if(mode==="subheading"){
      print(revised&&number===2?"Appendix":"Instructions",631,15.5,title,teal);
    }
    rule(715);
    const sections=["Forms and supplies","Copying the log","Checking the dates","Returning the register","Cover sheet"];
    const dates=mode==="logbook"&&number===3;
    const changedTitle=mode==="title"||mode==="samefont"||mode==="literal-title";
    const heading=revised&&dates?"Checking the readings":
      revised&&number===2&&changedTitle?"Returning the log":sections[number-1];
    print(heading,665,mode==="samefont"?14:23,title,teal);
    if(number===2||dates){
      const first=dates?"The archive receives a new set of tidal observations every Monday.":"The survey office by the inlet keeps the original notebooks from every station.";
      const second=dates?"Use the station register to identify the observer responsible for each entry.":
        "Before the tide turns, the person on duty must check the previous entries.";
      const prefix=dates?"The station log must agree with the original ":
        revised&&mode==="literal-negation"?"Each copy should not include a signed ":
        "Each copy should include a signed ";
      const near=dates?" sheet for every":" form for every";
      const far=dates?"visit to the gauge.":mode==="literal-quantity"?
        "station listed in the "+(revised?"2026":"2025")+" log.":"station listed in the log.";
      const after=near+" "+far;
      const end=dates?"If the original sheet is missing, contact the observer before filing the report.":"The keeper should compare the dates with the time shown on the harbour clock.";
      const tail=dates?"Do not change anything in the register until you have written permission.":
        "Keep the original letter with the other documents for a further year.";
      print(first,586);print(second,565);
      const split=revised===["reverse","literal-back"].includes(mode);
      const ranges=[];
      function piece(pre,word,suffix,y){
        print(pre+word+suffix,y);
        const l=margin+face.widthOfTextAtSize(pre,sz),r=l+face.widthOfTextAtSize(word,sz);
        ranges.push([l,y+12,r,y+12,l,y-2,r,y-2]);
      }
      if(split){
        piece(prefix,"field-","",544);
        piece("","survey",after,523);
      }else{
        const spelling=revised&&mode==="renamed"?"field-record":revised&&mode==="joined"?"fieldsurvey":
          revised&&mode==="spaced"?"field survey":"field-survey";
        piece(prefix,spelling,near,544);
        print(revised&&mode==="number"?"station listed in the 2025 log.":far,523);
      }
      print(revised&&mode==="edit"?end.replace("should","should not"):end,502);
      print(tail,481);
      if(!revised){
        const rect=[Math.min(...ranges.map(v=>v[0])),ranges.at(-1)[5],Math.max(...ranges.map(v=>v[2])),ranges[0][1]];
        const a=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,C:[1,.81,.14],F:4,
          Rect:rect,QuadPoints:ranges.flat(),Contents:PDFHexString.fromText(dates?dateNote:fieldNote)});
        p.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(a)]));
      }
    }else{
      print("Use one sheet for each station and record the time of the observation.",598);
      const form=literal?mode==="literal-space"?"field survey":mode==="literal-solid"?"fieldsurvey":"weather":"field-survey";
      print(number===1?"Request a new "+form+" register from the office at the start of winter.":
        "Two people should initial every correction and leave the first entry visible.",577);
      print("The office will ask for a signed copy when the winter survey closes.",556);
      if(number===3&&revised&&mode==="repeated"){
        print("Before the tide turns, the person on duty must check the previous entries.",502);
        print("Each copy should include a signed field-survey form for every",481);
        print("station listed in the log.",460);
        print("The keeper should compare the dates with the time shown on the harbour clock.",439);
      }
    }
    rule(86);
    print("Imaginary field manual     /     PageFerry",63,10,small,quiet);
  }
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const pair=await Promise.all([false,true].map(revised=>sheets(revised,"logbook")));
  process.stdout.write(JSON.stringify(pair.map(v=>v.toString("base64"))));
}
