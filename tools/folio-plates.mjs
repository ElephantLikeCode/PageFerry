// A museum manual about photographic plates provides an unambiguous
// anchor. Its heading can reflow or change separately from the paragraph.
import {PDFDocument,PDFHexString,PDFName,StandardFonts,rgb} from "pdf-lib";
import assert from "node:assert/strict";
export const plateNote="只给西库留一张样片，封套保留原编号。";
export async function plates(newer,mode="move"){
  const doc=await PDFDocument.create({updateMetadata:false});
  const d=new Date("2026-01-01T00:00:00Z");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  doc.setCreationDate(d);doc.setModificationDate(d);doc.setTitle("The museum archive");
  const serif=await doc.embedFont(StandardFonts.TimesRoman),heading=await doc.embedFont(StandardFonts.TimesRomanBold);
  const small=await doc.embedFont(StandardFonts.Helvetica);
  const left=52,right=550;
  for(let n=1;n<=4;n++){
    const p=doc.addPage([600,800]);
    const ink=rgb(.1,.15,.23),blue=rgb(.12,.25,.42);
    const print=(t,y,size=14,font=serif,x=left,color=ink)=>{
      const x2=x+font.widthOfTextAtSize(t,size);
      assert(x2<=right+1,t);
      p.drawText(t,{x,y,size,font,color});
    };
    const rule=y=>p.drawLine({start:{x:left,y},end:{x:right,y},thickness:.5,color:blue});
    print(n+" of 4",23,10,small,510,blue);
    print("MUSEUM    /    ARCHIVE NOTES",755,10,small,left,blue);rule(740);
    const across=["prior-sheet","prior-small","two-back","intact-parent","new-parent","dropped"].includes(mode);
    const here=n===(mode==="two-back"?3:2);
    const oldLabel="The West Depot";
    const label=here?(newer&&["parent","parent-small","previous"].includes(mode)?"The East Depot":oldLabel):
      ["Receiving desk",null,"Research library","Reference collection"][n-1];
    print("Handbook for the photographic collection.",701);
    if(!across)print(label,659,mode==="parent-small"?14:22,heading,left,blue);
    else if(n===1&&!(newer&&mode==="dropped"||!newer&&mode==="new-parent")){
      print(newer&&mode!=="intact-parent"?"The East Depot":"The West Depot",653,mode==="prior-small"?14:22,heading,left,blue);
      print("All subsequent instructions in this chapter apply to this building.",623);
      print("The staff at other sites have a separate classification system.",601);
      print("For records made before the refurbishment, follow the notes in the appendix.",579);
    }
    if(here&&mode==="previous")print("This sheet lists material for the current building.",639,14,serif);
    if(here&&mode==="depot")print(newer?"East section":"West section",634,14,serif);
    if(n===4&&mode==="reused")print("PACKING THE PHOTOGRAPHIC PLATES",583,17,heading);
    const title=here||mode==="again"&&n===4;
    if(title){
      const main="Packing the photographic plates";
      if(newer&&mode!=="intact"){
        print("Packing the",616,17,heading);
        print(mode==="reword"?"photographic prints":"photographic plates",593,17,heading);
      }else print(main,616,17,heading);
    }
    if(here){
      const paragraphs=[
        "The records identify each building and show the address of the original owner.",
        "Group the photographs by street, starting from the nearest entrance to the park.",
        "There are three albums of street scenes on the lower shelf near the window.",
        "An envelope at the back of the first album holds two photographs of the lake.",
        "The next album shows how the road changed when the city built the station.",
        "During the summer the railway company put up several sheds along the north wall.",
        "A series of photographs of the old bridge is kept in the last of these albums.",
        "Two views are missing and a third has a crease along the lower right edge.",
        "The archivist recorded the extent of the damage before making a new copy.",
        "Only the replacement may be shown to visitors from the local history society.",
      ];
      for(const [i,t] of paragraphs.entries())print(t,528-21*i);
      const shift=-228;
      if(["lower","subhead"].includes(mode)){
        print(newer?"Return to sender":"Store within the building",565,mode==="subhead"?16:14,heading);
      }
      if(mode==="addition"&&newer)print("Room Four",563,14,heading);
      const before="each box should "+(newer&&mode==="not"?"not ":"")+"include one ";
      const stem=mode==="upper"?"Silver":"silver",end="gelatin";
      const rows=[
        "The card index records the place and date of every photograph in the collection.",
        "The original list signed by the archivist and the museum director specifies that"
      ];
      print(rows[0],528+shift);print(rows[1],507+shift);
      const a=" print for every";
      const b="album in this series.";
      const split=newer===(mode==="back");
      const quads=[];
      function piece(pre,mark,tail,y){
        print(pre+mark+tail,y);
        const x=left+serif.widthOfTextAtSize(pre,14),u=x+serif.widthOfTextAtSize(mark,14);
        quads.push([x,y+12,u,y+12,x,y-2,u,y-2]);
      }
      if(split){
        piece(before,stem+"-","",486+shift);
        piece("",end,a+" "+b,465+shift);
      }else{
        piece(before,stem+"-"+end,a,486+shift);print(b,465+shift);
      }
      print(newer&&mode==="later"?"Do not wrap the loose photographs in the spare paper from the box.":
        "Wrap all the loose photographs in the spare paper from the box.",444+shift);
      print("Use the original number on the envelope to check the label on the parcel.",423+shift);
      if(!newer){
        const r=[Math.min(...quads.map(q=>q[0])),quads.at(-1)[5],Math.max(...quads.map(q=>q[2])),quads[0][1]];
        const a=doc.context.obj({Type:"Annot",Subtype:"Highlight",Contents:PDFHexString.fromText(plateNote),
          P:p.ref,Rect:r,QuadPoints:quads.flat(),F:4,C:[1,.84,.3]});
        p.node.set(PDFName.of("Annots"),doc.context.obj([doc.context.register(a)]));
      }
    }else{
      print("The photographer sends a reference copy to the archives at the end of the year.",482);
      if(mode==="variant"&&n===3)print("Consult the other silvergelatin index.",461);
      if(mode==="spaced"&&n===3)print("Consult the other silver gelatin index.",461);
    }
    rule(72);
    print("Fictional handbook     /     PageFerry",52,10,small,left,blue);
  }
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}
