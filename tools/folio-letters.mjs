// Fictional correspondence. The last page can be byte-for-byte the same
// even though the parent heading, two sheets earlier, has changed.
import {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb} from "pdf-lib";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";

export const authorNotes=[
  "图上仍用这座灯塔作起点。",
  "请在审稿意见原文中补上日期。作者引用的原话不要动。"
];

function parentTitle(revised,mode){
  const pair={
    into:["Public reviews:","Author response:"],
    back:["Author response:","Public reviews:"],
    stable:["Public reviews:","Public reviews:"],
    letter:["Author response:","Author response:"],
    typography:[" Author response:","AUTHORS' RESPONSE:"],
    reviewer:["Public reviews:","Public reviews:"],
    advice:["Author response:","Author response:"],
    sentence:["We read the first letter.","The author response follows."],
    before:["Public reviews:","Public reviews:"],
    repeat:["Public reviews:","Response to reviewers:"],
    plural:["Public reviews:","Authors' response:"],
    abbreviated:["Public reviews:","Rebuttal:"],
    reset:["Author response:","Public reviews:"]
  }[mode];
  assert(pair);
  return pair[+revised];
}

export async function replies(revised,mode="into"){
  const doc=await PDFDocument.create({updateMetadata:false});
  const time=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(time);doc.setModificationDate(time);
  doc.setTitle("Letters on the lighthouse chart");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [text,head,small]=await Promise.all([StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,
    StandardFonts.Helvetica].map(font=>doc.embedFont(font)));
  const red=rgb(.54,.20,.12),ink=rgb(.11,.17,.21),pale=rgb(.35,.40,.42);
  const sheet=(i,draw)=>{
    const page=doc.addPage([494,580]);
    function line(s,y,size=14,font=text,color=ink,x=40){
      assert(x+font.widthOfTextAtSize(s,size)<462,s);
      page.drawText(s,{x,y,size,font,color});
    }
    const title=(s,y=461)=>line(s,y,22,head,red);
    const rule=y=>page.drawLine({start:{x:40,y},end:{x:454,y},color:pale,thickness:.6});
    function mark(pre,quote,post,y,id){
      line(pre+quote+post,y);
      if(revised)return;
      const x=40+text.widthOfTextAtSize(pre,14),r=x+text.widthOfTextAtSize(quote,14);
      const b=y-2,t=y+12;
      const note=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
        C:[1,.83,.31],F:4,Rect:[x,b,r,t],QuadPoints:[x,t,r,t,x,b,r,b],
        Contents:PDFHexString.fromText(authorNotes[id])});
      page.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(note)]));
    }
    line("LIGHTHOUSE    /    CHART ROOM",539,10,small,red);
    line("04",539,10,small,red,437);rule(524);
    draw(line,title,mark,rule);
    rule(82);
    line("Fictional correspondence     /     PageFerry",56,10,small,pale);
    line(String(i),56,10,small,pale,441);
  };
  sheet(1,(line,title,mark)=>{
    title("The chart of the outer harbour");
    line("A note on the scale of the new map",421,16,head);
    line("Some of the older charts use the central tower as their origin.",371);
    line("The following field notes use the original survey convention.",350);
    mark("Distances are measured from ","the red lighthouse",".",329,0);
    line("This makes it possible to reproduce the route with a compass.",308);
    line("The light is visible throughout the crossing to the outer island.",287);
    line("The comments on this chart have been printed separately.",220);
  });
  sheet(2,(line,title)=>{
    title(parentTitle(revised,mode));
    line("Notes on the survey of the harbour",419,16,head);
    if(revised&&["into","repeat","plural","abbreviated"].includes(mode)){
      line("We quote the reports below before addressing the questions.",374);
    }else{
      line("Two observers have written to the office about the new chart.",374);
    }
    line("The first letter concerns the choice of the scale.",331);
    line("The second concerns the date of the observations.",310);
    line("The two letters are printed on the following pages.",289);
  });
  sheet(3,(line,title)=>{
    if(revised&&mode==="repeat")line("Public Reviews:",495,14,head);
    title("Reviewer #1 (Public review):");
    line("Summary:",409,16,head);
    line("The key to the drawing should make the change of scale clear.",368);
    line("The outer harbour forms only a small part of the second map.",347);
    line("Both maps might therefore include a note on the scale.",326);
    if(mode==="reset")line("Appendix A",204,16,head);
    if(revised&&mode==="advice")line("Recommendations for the authors:",204,16,head);
  });
  sheet(4,(line,title,mark)=>{
    title(revised&&mode==="reviewer"?"Reviewer #3 (Public review):":"Reviewer #2 (Public review):");
    line("Summary:",409,16,head);
    line("The comparison with the original chart is helpful.",368);
    line("One point remains unclear in the passage describing the trip.",347);
    line("The crew made two crossings in the last week of September.",326);
    mark("Please give the date of ","the second crossing"," in the table.",305,1);
    line("The notebook gives an observation at noon but no date.",284);
    line("A date would help the reader check the recorded wind direction.",263);
    line("I have no further comments on the figures.",208);
    if(revised&&mode==="before")line("Author response:",144,16,head);
  });
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const files=await Promise.all([false,true].map(v=>replies(v)));
  process.stdout.write(JSON.stringify(files.map(v=>v.toString("base64"))));
}
