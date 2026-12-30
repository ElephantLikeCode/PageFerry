// An entirely fictional field record. Three notes and a change
// to the setting of the last sentence. No research PDF is bundled.
import {PDFDocument, PDFHexString, PDFName, StandardFonts, rgb} from "pdf-lib";
import assert from "node:assert/strict";

export async function fieldNotes(revised){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);doc.setModificationDate(date);
  doc.setTitle("Sorting the harbour papers - exercise");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const page=doc.addPage([612,792]);
  const [type,bold,sans]=await Promise.all([StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(name=>doc.embedFont(name)));
  const ink=rgb(.10,.15,.19),blue=rgb(.00,.35,.32),grey=rgb(.35,.39,.4);
  const notes=[];
  function line(s,y,font=type,size=12.5,color=ink,x=61){
    assert(x+font.widthOfTextAtSize(s,size)<554,s);
    page.drawText(s,{x,y,size,font,color});
  }
  const bar=y=>page.drawLine({start:{x:61,y},end:{x:551,y},color:grey,thickness:.55});
  line("THE HARBOUR COLLECTION      /      RESEARCH NOTE",742,sans,10,blue);
  line("PLATE 01",742,sans,10,grey,491);
  bar(724);
  line("Sorting the harbour papers",681,bold,24);
  const samples=[
    [626,"The logbook",[
      "The western station sent six cartons to the county library at the end of the summer.",
      "A strip of green linen secured the oldest volume and covered most of its faded title.",
      "We identified the manu-", "script by its watermark in the top corner of the first leaf.",
      "The curator found the same crest in a list of paper makers from the neighbouring town.",
      "She described its two leaves and the small anchor between them in her inventory."
    ],"manu-\nscript by its watermark","把水印和馆藏目录里的图样对照。"],
    [435,"The contact prints",[
      "A visiting archivist offered to help us date the prints kept inside the back cover.",
      "No dates appeared on the envelopes. A discarded timetable provided the deciding clue.",
      "We arranged the photo-","graphs in date order and assigned each one a shelf number.",
      "The sequence begins with the first mail train and ends just before the ferry departed.",
      "The final print shows a tug turning at the edge of the breakwater in the evening mist."
    ],"photo-\ngraphs in date order","核对照片顺序，保留封套上的编号。"],
    [244,"The soundings",[
      "A separate bundle contains the rough notes from the first voyage across the inlet.",
      (revised?"The":"For example, the")+" notes record individual afternoon",
      "measure-","ments taken from the south wall over three days in April.",
      "The field team drew the tide line on a plan of the harbour and signed below the map.",
      "No one recorded the depth of the channel after the late spring repairs to the quay."
    ],"measure-\nments taken from the south wall","这组数据只是举例吗？"]
  ];
  for(const [y,title,raw,focus,body] of samples){
    line(title,y,bold,15,blue);
    const lines=revised?[raw[0],raw[1],raw[2].slice(0,-1)+raw[3],raw[4],raw[5]]:raw;
    const quad=[];
    for(const [i,text]of lines.entries()){
      const row=y-24-i*18;
      line(text,row);
      if(revised||i<2||i>3)continue;
      const value=focus.split("\n")[i-2],at=text.indexOf(value);
      assert(at>=0);
      const x=61+type.widthOfTextAtSize(text.slice(0,at),12.5);
      const r=x+type.widthOfTextAtSize(value,12.5);
      quad.push(x,row+10,r,row+10,x,row-2.5,r,row-2.5);
    }
    if(!revised){
      const mark=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,
        Rect:[Math.min(quad[0],quad[8]),quad[13],Math.max(quad[2],quad[10]),quad[1]],
        QuadPoints:quad,C:[1,.83,.32],F:4,Contents:PDFHexString.fromText(body)});
      notes.push(doc.context.register(mark));
    }
  }
  if(notes.length)page.node.set(PDFName.of("Annots"),doc.context.obj(notes));
  bar(76);line("PageFerry   /   Fictional reading exercise",55,sans,9,grey);
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}
