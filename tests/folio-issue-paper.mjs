import assert from 'node:assert/strict';
// Synthetic proof. All names and DOI-shaped labels are fictional.
import {createRequire}from "node:module";
import {resolve}from "node:path";
const {PDFDocument,StandardFonts,PDFHexString,PDFName,rgb}=createRequire(resolve("package.json"))("pdf-lib");
export const memo="野外记录用了两种纸，雨天采用哪一种？";
export const A="A second copy of the map was kept in the weatherproof field-";
export const B="survey kit by the west door of the coast station.";
export const joined=A+B;
export async function chart(revised,change="same",target="map"){
 const book=await PDFDocument.create({updateMetadata:false});
 const t=new Date("2025-11-15T00:00:00Z");book.setCreationDate(t);book.setModificationDate(t);
 book.setTitle("Paper on the shore / "+(revised?"second":"first")+" proofs");book.setProducer("PageFerry");
 book.setAuthor("An imaginary journal for PDF testing");
 const f=await book.embedFont(StandardFonts.TimesRoman);
 const b=await book.embedFont(StandardFonts.TimesRomanBold);
 const sans=await book.embedFont(StandardFonts.HelveticaBold);
 const italic=await book.embedFont(StandardFonts.TimesRomanItalic);
 const ink=rgb(.08,.17,.20),sea=rgb(.03,.37,.35),dim=rgb(.25,.34,.37),clay=rgb(.67,.24,.13);
 const subjects=["A walk along the foreshore","A chart for each watch","Folding the map","A second record","What the rain left behind"];
 const chapters=[
 ["At the mouth of the estuary, the harbour joins two long strands of gravel.",
  "The chart was drawn on a winter walk between the west gate and the iron pier.",
  "Each morning a different team walked the line left by the last high tide.",
  "The eastern end of the quay served as the common point for every sketch."],
 ["There are three clocks in the wheelhouse, and only one can be seen from the quay.",
  "At the start of a watch the keeper opened the ledger and entered the date by hand.",
  "Each visiting boat was marked on a separate sheet with a fine black point.",
  "A blue pencil traced the rain. The width of the stroke shows the length of the shower."],
 ["The pilots made one vertical fold along the outer edge of the quay.",
  "All labels remained visible while the chart was pinned under a brass ruler.",
  "In heavy rain a narrow sleeve protected the visible part of the paper.",
  "Each sheet could then be opened again without lifting the rest of the stack."],
 ["The station log had a box for each tide. Every watch kept a small drawing to show the route.",
  "A separate envelope held the slips returned by the pilots at the end of each journey.",
  "The recorder checked the western bank at 7 am and filed the signed return before noon."],
 ["The grain of the paper is visible in the margin beside the north arrow.",
  "After two days of rain the ink was still dark enough to read without a magnifier.",
  "The oldest samples had softened at the creases where salt water entered.",
  "In the afternoon sunlight, the pencil marks could be read from either side."]];
 for(let i=1;i<=5;i++){
  const p=book.addPage([612,792]);
  const label=(text,y,size=11,font=f,x=70,color=ink)=>{
   const end=x+font.widthOfTextAtSize(text,size);
   if(end>556)throw Error("wide "+end+" "+text);
   p.drawText(text,{x,y,size,font,color});return end;
  };
  const rule=(x,y,v,w,c=sea,t=.65)=>p.drawLine({start:{x,y},end:{x:v,y:w},color:c,thickness:t});
  const other=revised&&(i===4&&change==="doi-conflict")||revised&&(change==="identity"||change==="third"&&i===3||change==="footer"&&i===4);
  const version=revised?(change==="order"?1:3):2;
  const address="https://doi.org/10.00000/shore."+(other?"70123":"70124")+"."+version;
  if(!revised||i!==4||change!=="doi-missing")label("Fictional Shore Review  /  Proof "+version+"     "+address,20,9,f,67,dim);
  label((revised&&change==="folio"&&i===4?1:i)+" of 5",20,9,f,517,dim);
  // An unrelated article number may be the first line of a bibliography.
  // Never accept a second footer, an unverified first imprint or a competing folio.
  if(revised&&((i===4&&change.startsWith("doi-"))||(i===2&&change==="front-doi"))){
    const t="See also https://doi.org/10.00000/shore.70001.1";
    const baseline=change==="doi-next"?38:change==="doi-middle"?385:765;
    label(t,baseline,9,f,67,dim);
    if(change==="doi-page")label(i+" of 5",baseline,9,f,517,dim);
  }
  rule(68,44,544,44,dim,.4);
  label("SHORE  /  FIELD NOTES",730,10,sans,70,sea);
  label("Fictional journal   .   Proof "+version,730,11,italic,425,dim);
  rule(70,715,543,715);
  label("0"+i,658,22,italic,70,clay);label(subjects[i-1],658,27,b,119);
  const lines=chapters[i-1].slice();
  const positive=i===4;
  if(positive){
   if(revised&&change==="literal-tag")lines[2]="The recorder checked <b data-test> the western bank at 7 am before noon.";
   if(revised&&(change==="number"||change==="two-edits"))lines[2]=lines[2].replace("7 am","8 am");
   if(revised&&change==="negation")lines[2]=lines[2].replace("checked","did not check");
  }
  const copies=positive||revised&&change==="echo"&&i===5;
  const qs=[];
  if(copies)lines.push(
   "The observer carried the old map from the outer gate to the inner pier.",
   "A hand-drawn chart was sufficient to follow the outermost path even at dusk.",
   "The assistant returned the envelope to the desk before handing over to the next watch.",
   "All the sheets were dry when the last visitor arrived on Sunday evening.");
  if(revised&&positive){
    if(change==="not-after")lines[3]=lines[3].replace("map from","map not from");
    if(change==="not")lines[3]=lines[3].replace("carried","did not carry");
    if(change==="direction")lines[3]=lines[3].replace("inner","outer");
    if(change==="swap")lines[3]=lines[3].replace("map","log");
    if(change==="neg-later")lines[4]=lines[4].replace("was sufficient","was not sufficient");
    if(change==="date")lines[3]=lines[3].replace("outer gate","gate 8");
    if(change==="erase")lines[3]="Nobody returned to the station.";
    if(change==="outer")lines[3]=lines[3].replace("map","mapping");
    if(change==="line")lines[3]=lines[3].replace("map from","map   from");
    if(change==="role")lines.splice(1,0,"Author response");
    if(change==="repeat")lines.push(...lines);
  }
  if(!revised&&positive&&change==="role")lines.splice(1,0,"Reviewer #1 (Public Review)");
  lines.forEach((text,n)=>{
    const y=597-17*n,end=label(text,y,11);
    if(positive&&text.includes("The observer carried")&&text.includes(target)){
      const lo=70+f.widthOfTextAtSize(text.slice(0,text.indexOf(target)),11);
      const hi=lo+f.widthOfTextAtSize(target,11);
      qs.push(lo,y+9.2,hi,y+9.2,lo,y-2,hi,y-2);
    }
  });
  if(positive&&(!revised||change==="existing")){
    assert.equal(qs.length,8);
    const note=book.context.register(book.context.obj({Type:"Annot",Subtype:"Highlight",F:4,
    Rect:[qs[0],qs[5],qs[2],qs[1]],QuadPoints:qs,C:[1,.85,.33],
    NM:PDFHexString.fromText("paper-shore"),Contents:PDFHexString.fromText(revised?"A competing note":memo)}));
   p.node.set(PDFName.of("Annots"),book.context.obj([note]));
  }
  const up=n=>268+Math.sin((n+5*i)/10)*30+Math.cos(n/20)*42;
  for(let m=0;m<5;m++)rule(72,190+m*45,542,190+m*45,rgb(.83,.86,.83),.4);
  for(let n=0;n<98;n++)rule(76+n*4.68,up(n),76+(n+1)*4.68,up(n+1),sea,1.45);
  const z=13*i;rule(76+z*4.68,190,76+z*4.68,up(z),clay,.9);p.drawCircle({x:76+z*4.68,y:up(z),size:4,color:clay});
  label("06:00",169,9,sans,72,dim);label("12:00",169,9,sans,298,dim);label("18:00",169,9,sans,514,dim);
  label("Tide log "+i+"     /     Sketch of the water line at the west gate.",117,13,italic,70,sea);
  label("All records, figures and journal identifiers on this sheet are fictional.",76,10,f,70,dim);
 }
 return Buffer.from(await book.save({useObjectStreams:false,updateFieldAppearances:false}));
}
