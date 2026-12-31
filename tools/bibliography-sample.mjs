// Fictional review, with a bibliography that can occur inside an author reply.
import assert from "node:assert/strict";
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";
export const selected=["the enamel gauge below the steps","Tide Tables for the Lower Reach"];
export const comments=["检查这张照片里能不能读到水位。","请审稿人核对这本潮汐表的年份。"];
export async function citedMaterial({source,reply,list="References:",number=2}){
  const f=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-03-12T10:00:00Z");
  f.setTitle("A small tide table");f.setAuthor("Fictional Estuary Society");
  f.setProducer("PageFerry");f.setCreator("PageFerry");
  f.setCreationDate(date);f.setModificationDate(date);
  const [roman,bold,small]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,
    StandardFonts.Helvetica].map(name=>f.embedFont(name)));
  const ink=rgb(.10,.16,.22),sea=rgb(.02,.32,.32),rust=rgb(.58,.235,.03);
  function sheet(i,heading,color){
    const p=f.addPage([494,576]);
    const add=(y,s,font=roman,size=13,c=ink,x=42)=>{
      assert(x+font.widthOfTextAtSize(s,size)<458,s);
      p.drawText(s,{x,y,font,size,color:c});
    };
    const rule=(y,thickness)=>p.drawLine({start:{x:42,y},end:{x:452,y},color,thickness});
    add(537,"ESTUARY SOCIETY     /     FIELD NOTES",small,9,color);
    add(537,"0"+i,small,9,color,440);rule(524,.8);
    add(476,heading,bold,23,color);
    rule(58,.55);add(36,"PageFerry    /    Fictional exercise",small,9,color);
    const entry=(y,label,prefix,index,end)=>{
      const words=selected[index];
      add(y,prefix+words+end);
      if(!source)return;
      const left=42+roman.widthOfTextAtSize(prefix,13);
      const right=left+roman.widthOfTextAtSize(words,13);
      const high=y+11,low=y-2;
      const ann=f.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,
        C:[1,.79,.25],F:4,Rect:[left,low,right,high],QuadPoints:[left,high,right,high,left,low,right,low],
        NM:PDFHexString.fromText(label),Contents:PDFHexString.fromText(comments[index])});
      p.node.set(PDFName.of("Annots"),f.context.obj([f.context.register(ann)]));
    };
    return {add,entry};
  }
  {
    const {add,entry}=sheet(1,"A small tide table",sea);
    add(444,"THE LOWER REACH     /     14 MARCH",small,10,sea);
    add(392,"The first ferry called at the timber steps on the northern bank.");
    add(372,"Passengers disembarked before the keeper opened the lower gate.");
    add(352,"An observer stood on the old jetty with the tide record in hand.");
    add(332,"Before unfastening the skiff she photographed the paint marks on");
    entry(312,"gauge","the wall and ",0," at the end of the quay.");
    add(292,"The photograph shows the water level in relation to the landing.");
    add(272,"A second photograph was taken when the smaller boat returned.");
    add(212,"The two readings were copied into the register at the harbour office.");
    add(192,"Times refer to the clock outside the ticket room on the northern side.");
  }
  {
    const color=reply?rust:sea;
    const {add,entry}=sheet(2,reply?"Author response:":"Public Reviews:",color);
    add(439,reply?"We quote the following passage from the original report.":"The following passage is part of the original report.");
    add(397,"Reviewer #"+number+" (Public Review):",bold,16);
    add(359,"The two readings describe the same channel at different times.");
    add(339,"A reference to the table kept at the landing would be helpful.");
    add(297,list,bold,15);
    add(263,"Archer, R. The Long Pier and Its Tide Marks. Quay Press, 1912.");
    add(243,"Cabin, R. Survey of the Lower Channel. Office of the Pilot, 1919.");
    entry(223,"tide","Green, Ada. ",1,". Quay Press, 1924.");
    add(203,"Sands, M. A Sounding at Low Water. Register Office, 1926.");
    add(183,"Turner, B. Winter Journeys from the Upper Basin. Pier Press, 1931.");
    add(116,reply?"End of the quoted passage.":"End of the report.",small,10,color);
  }
  return f.save({useObjectStreams:false});
}
