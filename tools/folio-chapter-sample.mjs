// Entirely fictional material. The same sentence appears in the two
// published columns. Annotations belong to different copies of it.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {PDFDocument,PDFHexString,PDFName,rgb,StandardFonts} from "pdf-lib";

export const reviewMemo="请作者在图注里补上两次拍摄的具体时间。";
export const answerMemo="回信说已补时间，校样里还要再核一次。";
export const cautionMemo="这条意见问的是维修日期，别贴到作者的答复上。";
export const phrase="the shadow of the old lighthouse";
export async function replyFootnotes(revised,variant="standard"){
  const pdf=await PDFDocument.create({updateMetadata:false});
  const stamp=new Date("2026-01-01T00:00:00Z");
  pdf.setTitle("Letters on the harbour clock");pdf.setAuthor("PageFerry examples");
  pdf.setCreator("PageFerry");pdf.setProducer("PageFerry");
  pdf.setCreationDate(stamp);pdf.setModificationDate(stamp);
  const [text,title,ital,ui]=await Promise.all([StandardFonts.TimesRoman, StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,StandardFonts.Helvetica].map(font=>pdf.embedFont(font)));
  const ink=rgb(.1,.17,.2),green=rgb(.015,.35,.31),brown=rgb(.51,.21,.06);
  function sheet(n,chapter,color=green){
    const page=pdf.addPage([510,577]);
    const line=(y,s,size=14,font=text,fill=ink,x=42)=>{
      assert(x+font.widthOfTextAtSize(s,size)<473,s);
      page.drawText(s,{x,y,size,font,color:fill});
    };
    line(536,"THE HARBOUR CLOCK      /      CORRESPONDENCE",10,ui,color);
    line(536,"0"+n,10,ui,color,454);
    page.drawLine({start:{x:42,y:522},end:{x:466,y:522},color,thickness:.7});
    line(482,chapter,22,title,color);
    line(48,"Fictional field report      /      PageFerry",10,ui,color);
    const marks=[];
    function mark(y,lead,part,note){
      if(revised)return;
      const x=42+text.widthOfTextAtSize(lead,14),z=x+text.widthOfTextAtSize(part,14);
      const top=y+12,bottom=y-2;
      const ann=pdf.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
        C:[1,.82,.29],F:4,Rect:[x,bottom,z,top],QuadPoints:[x,top,z,top,x,bottom,z,bottom],
        Contents:PDFHexString.fromText(note)});
      marks.push(pdf.context.register(ann));
      page.node.set(PDFName.of("Annots"),pdf.context.obj(marks));
    }
    return {line,mark};
  }
  function first(n,reply){
    const {line,mark}=sheet(n,reply?"Author response:":"Public reviews:",reply?brown:green);
    const id=variant==="number"&&revised&&reply?"2":"1";
    line(443,"Reviewer #"+id+" (Public review):",17,title);
    line(414,reply?"We reproduce the original question here.":"The morning photographs",14,ital);
    line(368,"The harbour clock is visible from the path above the landing stage.");
    line(346,"In each picture the first ferry has just left the eastern pier.");
    line(324,"When comparing the photographs of the two winter mornings,");
    const lead=variant==="changed"&&reply&&revised?"the team noted ":"the team followed ";
    line(302,lead+phrase);
    line(280,"as it moved across the painted marks on the wall of the station.");
    line(258,"Please add the time of each observation to the caption of the plate.");
    line(236,"This would help a reader follow the two crossings in order.");
    line(164,reply?"Reply. We added the local time to both photographs.":"End of the first report.",14,ital);
    if(variant!=="onlyReply"||reply)mark(302,lead,phrase,reply?answerMemo:reviewMemo);
    if(!reply&&variant==="duplicate")mark(302,lead,phrase,"第二条笔记，也在这句话上。");
  }
  function last(n){
    const {line,mark}=sheet(n,revised?"References":"Additional comments");
    if(revised)line(445,"Port Survey. The quay at dawn. Field booklet, 1976.");
    line(394,"Reviewer #3 (Public review):",17,title);
    line(356,"The eastern breakwater was under repair for part of the winter.");
    line(334,"A narrow channel remained open to the south of the landing stage.");
    line(312,"For the second chart it would help to include the actual dates of");
    line(290,"the repairs to the outer harbour wall in a note below the figure.");
    line(268,"The tide was unusually low on the last of those mornings.");
    line(246,"The observations should be easy to check against the harbour log.");
    mark(290,"the ","repairs to the outer harbour wall",cautionMemo);
    if(revised)line(166,"Reply. We will give those dates in the next edition.",14,ital);
  }
  first(1,false);
  if(revised){first(2,true);last(3)}
  else{last(2);first(3,true)}
  return Buffer.from(await pdf.save({useObjectStreams:false,updateFieldAppearances:false}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const samples=await Promise.all([false,true].map(v=>replyFootnotes(v)));
  process.stdout.write(JSON.stringify(samples.map(buf=>buf.toString("base64"))));
}
