// Original, deterministic synthetic journal. The DOI-shaped label is a fictional
// test string, not a link, citation or request for an external service.
import {createRequire}from "node:module";
import {resolve}from "node:path";
import {pathToFileURL}from "node:url";
const {PDFDocument,StandardFonts,PDFHexString,PDFName,rgb}=createRequire(resolve("package.json"))("pdf-lib");
export const note="保留这句原始记录。编辑短评里谈的是另一艘船。";
export const quote="the eastern lock was closed during the survey";
export async function front(revised,variant="normal",exhibit=null){
  const group=variant.startsWith("ed-"),reason=group?variant.slice(3):variant;
  const altered=revised&&(reason==="title"||group);
  const book=await PDFDocument.create({updateMetadata:false});
  const fixed=new Date("2025-12-31T00:00:00Z");
  book.setCreationDate(fixed);book.setModificationDate(fixed);book.setProducer("PageFerry");
  book.setTitle("Harbour notes / proof sheets");book.setAuthor("PageFerry fictional journal");
  const face=await book.embedFont(StandardFonts.TimesRoman),title=await book.embedFont(StandardFonts.TimesRomanBold);
  const ink=rgb(.08,.16,.21),green=rgb(.01,.34,.31),gray=rgb(.29,.36,.43);
  const sample="10.99001/example.lock-survey",total=revised?6:5;
  for(let i=1;i<=total;i++){
    const p=book.addPage([612,792]);
    function line(t,y,size=10,font=face,x=112,color=ink){
      if(x+font.widthOfTextAtSize(t,size)>560)throw Error("Line too long: "+t);
      p.drawText(t,{x,y,size,font,color});
    }
    const different=revised&&(reason==="foot"||reason==="third"&&i===3);
    const id=sample+(different?"-other":"");
    const home="Fictional Harbour Journal  /  "+(revised?"Second issue":"First issue")+"   https://doi.org/"+id;
    line(home,16,9,face,42,gray);
    line(i+" of "+total,16,9,face,513,gray);
    if(i>1&&exhibit){exhibit({book,p,i,face,title,revised});continue}
    if(i===1){
      line("Field studies",730,10,face,112,green);
      line(altered&&reason==="title"?"Winter navigation at the Western Lock":"Winter navigation at the Eastern Lock",686,23,title);
      line(altered&&group?"A report from the winter survey vessel":"A report from the survey vessel",658,23,title);
      line("Tide Gauge Working Group",621,10,title);
      line("Records Office, Harbour Museum",606);
      if(revised){
        p.drawRectangle({x:103,y:497,width:414,height:74,color:rgb(.94,.96,.94)});
        line("Editorial assessment",551,11,title,126,green);
        line(reason==="echo"?"The inspector wrote that "+quote+".":"Another boat took the long route past the lighthouse in late October.",533,9,face,126);
        line("The observation is valuable, but covers only part of the strait.",519,9,face,126);
      }
      if(revised&&variant==="below")
        line("The editors reproduce the author's abstract below:",480,10,face,112,gray);
      const yy=revised?456:558;
      line(revised&&reason==="heading"?"Response to reviewers":"Abstract",yy,16,title,112,green);
      const body=[
       "The museum compared a year of handwritten logs with radio records saved by the river pilots.",
       "Before sunrise the last survey vessel left the western harbour with two observers on board.",
       "They kept a separate log of every radio call and consulted the harbour master on each visit.",
       "Light rain continued through the early morning. Both watches recorded the height of the tide.",
       "The original logbook makes it clear that "+quote+".",
       "At noon both observers walked along the northern bank and repeated the measurement by hand.",
       "Three clerks checked the figures against the second log before returning it to the archive.",
       "The afternoon tide covered most of the beach. No vessels entered the basin after sunset.",
       "These records cover only the winter survey and do not establish the date of the summer trial.",
       "Together the two sources provide a short history of navigation at the mouth of the river."
      ];
      if(revised&&reason==="not")body[4]=body[4].replace("makes it clear","does not establish");
      if(revised&&reason==="number")body[5]=body[5].replace("At noon","At 4 pm");
      if(revised&&variant==="next")body[4]=body[4].replace("survey.","survey, with two exceptions.");
      if(revised&&reason==="space")body[4]=body[4].replace("logbook","log book");
      if(revised&&reason==="duplicate")body[7]=body[4];
      if(revised&&variant==="below"){
        body[0]="The project examined the daily logs and radio records submitted by sixteen harbour pilots.";
        body[9]="Further evidence is available in the new catalogue of navigation at the mouth of the river.";
      }
      if(variant.startsWith("wrap")){
        const line3="Light rain continued through the early morning. Both watches recorded the height";
        const line4="of the tide. The original logbook makes it clear that";
        const line5=quote+".";
        body.splice(3,2,line3,line4,line5);
        if(revised){
          const tail=variant==="wrapH"?"the height":"recorded the height";
          const extra=tail.length;
          body[3]=line3.slice(0,-extra-1);
          body[4]=tail+" "+line4;
          if(variant==="wrapChange")body[4]=body[4].replace("clear","unclear");
          if(variant==="wrapN")body[6]=body[6].replace("At noon","At 4 pm");
          if(variant==="wrapCopy")body[9]=line5;
        }
      }
      for(const [j,t]of body.entries())line(t,yy-26-j*14);
      line("Field procedure",yy-220,13,title,112,green);
      line("For instrument settings and calibration, see the survey log in the appendix.",yy-244);
      if(!revised||reason==="existing"){
        const slot=body.findIndex(v=>v.includes(quote)),suffix=body[slot].indexOf(quote);
        const x1=112+face.widthOfTextAtSize(body[slot].slice(0,suffix),10),x2=x1+face.widthOfTextAtSize(quote,10);
        const base=yy-26-slot*14;
        const mark=(dx,n)=>book.context.register(book.context.obj({
          Type:"Annot",Subtype:"Highlight",F:4,Rect:[x1+dx,base-2,x2,base+9],
          QuadPoints:[x1+dx,base+9,x2,base+9,x1+dx,base-2,x2,base-2],C:[1,.85,.33],
          NM:PDFHexString.fromText("test-"+n),Contents:PDFHexString.fromText(n?note:"A separate reader")
        }));
        const other=(j,words,number,bodyText)=>{
          const offset=body[j].indexOf(words);if(offset<0)throw Error(words);
          const x1=112+face.widthOfTextAtSize(body[j].slice(0,offset),10);
          const x2=x1+face.widthOfTextAtSize(words,10),y=yy-26-j*14;
          return book.context.register(book.context.obj({
            Type:"Annot",Subtype:"Highlight",F:4,Rect:[x1,y-2,x2,y+9],
            QuadPoints:[x1,y+9,x2,y+9,x1,y-2,x2,y-2],C:[1,.85,.33],
            NM:PDFHexString.fromText("extra-"+number),Contents:PDFHexString.fromText(bodyText)
          }));
        };
        const items=[mark(0,1)];
        if(group){
          items.unshift(other(1,"the last survey vessel left the western harbour",2,
            reason==="markup"?"<em>旧稿</em> & '码头'":"一早离港的那艘船，核一下出发地点。"));
          items.push(other(8,"winter survey and do not establish the date",3,"这里只说明冬季，并不能推出夏季的日期。"));
          if(reason==="overlap")items.push(mark(38,0));
        }
        if(variant==="overlap")items.push(mark(38,0));
        p.node.set(PDFName.of("Annots"),book.context.obj(items));
      }
    }else{
      line("Fictional Harbour Journal",684,18,title,112,green);
      line("Survey log  /  "+i,642,13,title);
      line("Details on the hourly inspection and condition of the equipment are recorded on this sheet.",598);
      line("Each harbour pilot made an independent entry in the ledger after returning from the river.",582);
      line("Water depth is measured from the copper plate on the harbour wall at low tide.",566);
      line("The new paper chart and an empty envelope are kept in the wheelhouse.",550);
      line("Log page "+i+" is a demonstration page for testing a revised first sheet.",534);
    }
  }
  return Buffer.from(await book.save({useObjectStreams:false,updateFieldAppearances:false}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const docs=await Promise.all([front(false),front(true)]);
 process.stdout.write(JSON.stringify(docs.map(a=>a.toString("base64"))));
}
