// Entirely fictional paper proofs, drawn locally with the PDF's standard fonts.
// No external fonts, authors, papers, research data or templates.
import {createRequire}from"node:module";import{resolve}from"node:path"; const {PDFDocument,PDFHexString,PDFName,StandardFonts,rgb}=createRequire(resolve("package.json"))("pdf-lib");
import assert from "node:assert/strict";

export async function tidePaper(revised,kind){
  const pdf=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  pdf.setCreationDate(date);pdf.setModificationDate(date);
  pdf.setTitle("Three tide gauges after a storm - synthetic proof");
  pdf.setAuthor("PageFerry examples");
  pdf.setCreator("PageFerry");pdf.setProducer("PageFerry");
  const [roman,bold,italic,sans]=await Promise.all([
    StandardFonts.TimesRoman, StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic, StandardFonts.Helvetica
  ].map(name=>pdf.embedFont(name)));
  const ink=rgb(.10,.17,.20),teal=rgb(.00,.36,.33),soft=rgb(.31,.38,.39),rule=rgb(.67,.74,.72);
  let page,markCount=0;
  const put=(text,x,y,size=12.5,font=roman,color=ink)=>{
    assert(x+font.widthOfTextAtSize(text,size)<578,text);
    page.drawText(text,{x,y,size,font,color});
  };
  const stroke=(x,y,x1,y1,color=rule,thickness=.7)=>page.drawLine({start:{x,y},end:{x:x1,y:y1},color,thickness});
  function leaf(number){
    page=pdf.addPage([612,792]);
    put("FIELD NOTES    /    COASTAL MEASUREMENT",66,738,9,sans,teal);
    put("SIMULATED DATA",455,738,9,sans,soft);
    stroke(66,725,546,725,ink);
    stroke(66,64,546,64);
    put("PageFerry    /    Fictional paper for annotation practice",66,46,9,italic,soft);
    put(String(number),523,46,10,roman,ink);
  }
  function passage(y,text,selected,note){
    const size=12.5,x=66;
    put(text,x,y,size);
    if(!note||revised)return;
    const at=text.indexOf(selected);
    assert(at>=0&&at===text.lastIndexOf(selected));
    const start=x+roman.widthOfTextAtSize(text.slice(0,at),size);
    const end=start+roman.widthOfTextAtSize(selected,size);
    const high=y+size*.82,low=y-size*.2;
    const a=pdf.context.obj({
      Type:"Annot",Subtype:"Highlight",P:page.ref,Rect:[start,low,end,high],
      QuadPoints:[start,high,end,high,start,low,end,low],C:[1,.83,.24],F:4,
      T:PDFHexString.fromText("校对组 <H>"),Contents:PDFHexString.fromText(note),
      NM:PDFHexString.fromText("tide-"+(++markCount))
    });
    if(!page.node.Annots())page.node.set(PDFName.of("Annots"),pdf.context.obj([]));
    page.node.Annots().push(pdf.context.register(a));
  }
  leaf(1);
  put("Three tide gauges after a storm",66,666,30,bold);
  put("A field comparison in a fictional harbour",66,637,16,italic,teal);
  put("Abstract",66,577,16,bold);
  passage(547,"We compare three instruments using observations from the same twelve mornings.");
  passage(525,"The reference gauge stood at the end of the eastern pier.","reference gauge","方法部分也要交代基准仪的位置。");
  passage(503,"We checked the calibration of each gauge against the same reference level.");
  passage(481,"The observations span two weeks, including a period of unusually high tides.");
  put("1    Site and method",66,425,16,bold);
  passage(394,"The pier, marsh and inlet gauges shared a clock and a common vertical datum.");
  // One unchanged phrase now crosses a physical line. It remains a
  // single PDF highlight. Other nearby words and punctuation are identical.
  passage(372,"For each morning observation, a second observer checked the instrument"+
    (revised?" calibra-":""));
  passage(352,(revised?"tion":"calibration")+" record against the clock printout kept with the monthly logbook.",
    "calibration record against the clock printout","核对校准记录和时钟读数。");
  passage(331,"Each value is the median of six readings collected over the same interval.");
  passage(310,"We use absolute error throughout, with smaller values indicating closer agreement.");
  stroke(66,273,546,273);
  put("Field notebook",66,241,13,italic,teal);
  put("All sites, observations and numbers in this example were invented.",66,218,12,roman,soft);
  put("The second proof corrects a result and revises the interpretation of a test.",66,198,12,roman,soft);
  if(revised){
    leaf(2);
    put("Instrument log",66,670,26,bold);
    put("Supplement to the revised proof",66,638,15,italic,teal);
    passage(566,"The team changed the battery of the middle instrument on the fifth morning.");
    passage(542,"A calibration check later revealed an offset in the inlet reference record.");
    passage(518,"This leaf was inserted between the method and the corrected results.");
  }
  leaf(revised?3:2);
  put("2    Results",66,669,18,bold);
  passage(628,"We calculated the absolute error at each site after synchronising the instruments.");
  const [startValue,lastValue,place]=kind; const amount=revised?lastValue:startValue;
  const sentence="The survey continued along the coast for "+amount+" before noon.";
  const marked=place==="all"?amount:place==="value"?amount.split(" ")[0]:"the coast";
  passage(605,sentence,marked,"数字要抄到附表里。");
  passage(582,"The pier had the smallest error in both calm and rough conditions.");
  stroke(66,546,546,546);
  put("Figure 1",66,519,12,bold,teal);
  put("Median absolute error by site (mm)",126,519,12,italic);
  for(const [j,[label,value]] of [["Pier",1.7],["Marsh",4.1],["Inlet",revised?5.2:3.2]].entries()){
    const y=467-40*j;
    put(label,72,y,11,sans,ink);
    page.drawRectangle({x:149,y:y-2,width:value*60,height:12,color:j===2?teal:rule});
    put(value.toFixed(1),158+value*60,y,11,sans,ink);
  }
  stroke(66,354,546,354);
  put("3    Discussion",66,302,16,bold);
  passage(266,"Comparisons between the marsh and the inlet depend on the calibration record.");
  const spec=kind==="removed"?(!revised?"not ":""):kind==="neutral"?(revised?"also ":""):kind==="never"?(revised?"never ":""):(revised?"not ":"");
  const words="available before noon";
  passage(243,"The second record was "+spec+words+".",words,"到场前再确认。");
  passage(220,"The largest departures occurred during the morning high tide.");
  passage(197,"Further testing should include sheltered locations.","sheltered locations","列入下一轮观测计划。");
  passage(174,"These observations cannot establish a general trend across other harbours.");
  assert.equal(markCount,revised?0:5);
  return Buffer.from(await pdf.save({useObjectStreams:false,updateFieldAppearances:false}));
}
