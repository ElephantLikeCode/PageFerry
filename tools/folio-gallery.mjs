// A small fictional museum catalogue. The three notes are intentionally
// different. The user always sees the complete source and revision.
import {PDFDocument, PDFName, PDFHexString, StandardFonts, rgb} from "pdf-lib";
import assert from "node:assert/strict";
export const notes=["把这批地图送到展厅。","补充索引中的馆藏编号。","按每张地图一支纸筒准备。"];
export async function gallery(later,variant="number"){
  const doc=await PDFDocument.create({updateMetadata:false});
  const fixed=new Date("2026-10-04T12:00:00Z");
  doc.setTitle("A drawer of maps / "+(later?"revised":"first")+" proof");
  doc.setAuthor("PageFerry samples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  doc.setCreationDate(fixed);doc.setModificationDate(fixed);
  const page=doc.addPage([612,792]);
  const [roman,bold,label,italic]=await Promise.all([
    StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.Helvetica,StandardFonts.TimesRomanItalic
  ].map(f=>doc.embedFont(f)));
  const ink=rgb(.095,.175,.215),blue=rgb(.029,.34,.38),muted=rgb(.34,.38,.41),brown=rgb(.64,.24,.13);
  function line(text,y,font=roman,size=12.5,color=ink,x=58){
    const width=font.widthOfTextAtSize(text,size);
    assert(x+width<558,text);
    page.drawText(text,{x,y,font,size,color});return x+width;
  }
  function rule(y,t=.45){
    page.drawLine({start:{x:58,y},end:{x:554,y},thickness:t,color:blue});
  }
  line("NORTH PIER     /     CARTOGRAPHY",746,label,10,blue);
  line("DRAWER   04",746,label,10,brown,462);rule(730,1.1);
  line("A drawer of maps",682,bold,30);
  line("Notes from the winter catalogue",655,italic,15,muted);
  const replace={number:"81 paper maps",denial:"no paper maps",noun:"18 paper charts",zero:"1.8 paper maps",
    unit:"18 rolled maps",reverse:"−18 paper maps",case:"18 Paper Maps",word:"18 papermaps",
    absent:"18 maps",extra:"18 more paper maps",literal:"18 <b> maps",zeroes:"018 paper maps"};
  assert(Object.hasOwn(replace,variant));
  const panels=[
    ["The loan",
     "As the last ship left the harbour, two porters arrived to collect the old maps.",
     "The library "+(later?"did not approve":"approved")+" the loan for the winter exhibition.",
     ["We packed the field-","survey maps in a crate for the main gallery."],
     ["We packed the field-survey maps in a crate for the main gallery."],
     "A red cloth on the lid helped the porters recognise it among the boxes of letters.",
     "The staff made a copy of the receipt and locked the original inside a narrow cabinet."],
    ["The catalogue",
     "The oldest chart showed a row of trees where a village now stands beside the lake.",
     "A pencilled date on its reverse was missing from the catalogue record.",
     ["We checked the inven-","tory against the labels on the back."],
     ["We checked the inventory against the labels on the back."],
     "Each record is kept with a photograph of the seal and a brief history of the site.",
     "The mapmaker used the same small copper plate for each version of the view."],
    ["The survey",
     "A separate drawer held the plans that were going to stay in the reading room.",
     "The collection was last counted after the first week of the summer.",
     ["We found 18 paper maps in the third drawer of the oak cabinet."],
     ["We found "+replace[variant].replace("−","-")+" in the third drawer of the oak cabinet."],
     "Each one carried the blue stamp of the harbour office in the lower right corner.",
     "The remaining plans will be catalogued when work resumes in the spring."]
  ];
  const refs=[];
  for(let j=0;j<panels.length;j++){
    const [title,a,b,x,y,c,d]=panels[j],top=605-j*183;
    rule(top+24);line("0"+(j+1),top,label,10,brown);line(title,top,bold,16,blue,89);
    const lines=[a,b,...(later?y:x),c,d],quads=[];
    for(let i=0;i<lines.length;i++){
      const baseline=top-25-18*i;
      const end=line(lines[i],baseline);
      if(!later&&i>=2&&i<2+x.length)quads.push(58,baseline+10,end,baseline+10,58,baseline-2.5,end,baseline-2.5);
    }
    if(!later)refs.push(doc.context.register(doc.context.obj({Type:"Annot",Subtype:"Highlight",P:page.ref,F:4,
      NM:PDFHexString.fromText("map-"+(j+1)),Contents:PDFHexString.fromText(notes[j]),
      QuadPoints:quads,Rect:[58,quads.at(-1),Math.max(quads[2],quads[10]||0),quads[1]],C:[1,.82,.19]})));
  }
  if(!later)page.node.set(PDFName.of("Annots"),doc.context.obj(refs));
  rule(79);line("An imaginary catalogue for testing annotation review.",55,italic,11,muted);line("1   /   1",55,label,10,muted,525);
  return Buffer.from(await doc.save({useObjectStreams:false}));
}
