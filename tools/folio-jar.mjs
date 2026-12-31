// Three labelled occurrences on three sheets. Page 2 is the blue jar.
// The museum changes its instruction on page 3. All characters, drawings
// and notes are synthetic. Use the installed pdf-lib from the project.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const {PDFDocument,PDFName,PDFHexString,StandardFonts,rgb}=createRequire(resolve("package.json"))("pdf-lib");
export const blueNote="这是九月借来的蓝罐。请查入藏卡，别抄前一页的展签。";
export const bottleNote="展出前先在展签上写好借展日期。";
export async function register(revised,mode="normal"){
  const doc=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  doc.setCreationDate(date);doc.setModificationDate(date);
  doc.setTitle("Harbour Museum   /   The blue jar");
  doc.setAuthor("PageFerry examples");doc.setCreator("PageFerry");doc.setProducer("PageFerry");
  const [face,title,small]=await Promise.all(
    [StandardFonts.TimesRoman,StandardFonts.TimesRomanBold,StandardFonts.Helvetica].map(f=>doc.embedFont(f)));
  const ink=rgb(.12,.16,.21),teal=rgb(.01,.31,.34),quiet=rgb(.30,.36,.42);
  const sz=revised?14:12,margin=55,right=539;
  const word="Bristol-glazed",cap="September accessions";
  const second="A cobalt blue jar arrived with their letter on the last ferry of the day.";
  const prefix="The archivist agreed to keep the ";
  const north="north cabinet until a conservator could inspect the handle for damage.";
  const negative="The museum must not display the ";
  for(let i=1;i<=3;i++){
    const p=doc.addPage([594,780]);
    const mark=[];
    function print(s,y,size=sz,font=face,color=ink,x=margin){
      assert(x+font.widthOfTextAtSize(s,size)<=right+.1,s);
      p.drawText(s,{x,y,size,font,color});
    }
    function rule(y){p.drawLine({start:{x:margin,y},end:{x:right,y},thickness:.55,color:quiet})}
    print("HARBOUR  MUSEUM     /     THE POTTERY CABINET",728,10,small,teal);
    rule(715);
    if(i===1){
      print("A note for the exhibition",667,23,title,teal);
      print("The museum keeps part of the collection on view by the river.",594);
      const form=mode==="solid"?"Bristolglazed":word;
      print("A pale "+form+" jar stands on the first shelf near the door.",573);
      print("Labels in this room all refer to gifts made before the flood.",552);
      if(mode==="left"){
        print(second,510);
        print(prefix+"wooden spoon on the desk.",489);
      }
      if(mode==="right"){
        print("They found the vessel in the",510);
        print(north,489);
      }
    }else{
      const jar=i===2;
      const heading=jar&&revised&&mode==="section"?"Letters from the lender":cap;
      print(heading,667,23,title,teal);
      print("Keep a separate record for every loan to the museum this autumn.",626);
      if(jar){
        print(revised?"A ledger kept in September mentions a family from the west bank.":
          "The September register mentions a fishing family from the west bank.",594);
        print(second,573);
      }else{
        print("A cream bottle from the same family remains in the packing room.",594);
        print("A fine crack in the neck was noticed when staff removed the wrapping.",573);
      }
      const pre=jar?prefix:revised?negative:"The museum must display the ";
      const mid=jar?" vessel in the":" bottle in the";
      const last=jar?(mode==="direction"&&revised?north.replace("north","south"):north):
        "main gallery until an inspector has signed the condition report.";
      const text=jar?"The note inside the envelope lists two more items lent by the same family.":
        "Please contact the lender before returning the object to the boatyard.";
      const receipt=jar?(revised?"A paper sleeve now protects the parcel. The receipt stays in the box.":
        "The clerk packed the handle in paper and attached the original receipt."):
        "Carefully pack the damaged bottle in a fresh box for the return voyage.";
      const split=mode==="reverse"?revised:!revised;
      function piece(left,token,trailing,y){
        print(left+token+trailing,y);
        const x1=margin+face.widthOfTextAtSize(left,sz);
        const x2=x1+face.widthOfTextAtSize(token,sz);
        mark.push([x1,y+.87*sz,x2,y+.87*sz,x1,y-.16*sz,x2,y-.16*sz]);
      }
      if(split){
        piece(pre,"Bristol-","",552);piece("","glazed",mid,531);
        print(last,510);print(text,489);print(receipt,468);
      }else{
        const token=jar&&mode==="joined"?"Bristolglazed":jar&&mode==="spaced"?"Bristol glazed":word;
        piece(pre,token,mid,552);
        print(last,531);print(text,510);print(receipt,489);
      }
      if(!revised||jar&&mode==="occupied"){
        const rect=[Math.min(...mark.map(v=>v[0])),mark.at(-1)[5],Math.max(...mark.map(v=>v[2])),mark[0][1]];
        const items=[];
        function add(body){
          const data=doc.context.obj({Type:"Annot",Subtype:"Highlight",P:p.ref,C:[1,.82,.12],F:4,
            Rect:rect,QuadPoints:mark.flat(),Contents:PDFHexString.fromText(body)});
          items.push(doc.context.register(data));
        }
        add(revised?"An existing note":jar?blueNote:bottleNote);
        if(mode==="overlap"&&jar&&!revised)add("另一个人也标记了该位置。");
        p.node.set(PDFName.of("Annots"),doc.context.obj(items));
      }
    }
    rule(84);
    print("The blue jar    /    Working catalogue",61,10,small,quiet);
    print(String(i).padStart(2,"0"),61,10,small,quiet,515);
  }
  return Buffer.from(await doc.save({useObjectStreams:false,updateFieldAppearances:false}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const files=await Promise.all([register(false),register(true)]);
  process.stdout.write(JSON.stringify(files.map(b=>b.toString("base64"))));
}
