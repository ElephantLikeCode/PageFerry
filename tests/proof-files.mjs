// Synthetic, deterministic local test files. No web resources or local papers.
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {tidePaper} from "./folio-quantity-paper.mjs";
import {chart} from "./folio-issue-paper.mjs";
const {PDFDocument,PDFHexString,StandardFonts,PDFName,degrees}=createRequire(resolve("package.json"))("pdf-lib");

export const oldMemo="请核对这个观测值。";
export async function proofPaper(revised,kind="volume",n=1){
  if(kind==="user")return tidePaper(revised,["12.6 km","14.8 km","outside"]);
  if(kind.startsWith("issue-"))return chart(revised,kind.slice(6),"old map");
  const pdf=await PDFDocument.create({updateMetadata:false});
  const date=new Date("2026-01-01T00:00:00Z");
  pdf.setCreationDate(date);pdf.setModificationDate(date);
  const font=await pdf.embedFont(StandardFonts.TimesRoman);
  const pageCount=Math.ceil(n/12);
  const mark=(page,x,y,target,idx,type,body,who="研究员 <J>")=>{
    const x2=x+font.widthOfTextAtSize(target,12),t=y+9.8,b=y-2.4;
    const obj=pdf.context.obj({
      Type:"Annot",Subtype:type,P:page.ref,F:4,QuadPoints:[x,t,x2,t,x,b,x2,b],
      Rect:[x,b,x2,t],C:[1,.83,.26],CA:.88,T:PDFHexString.fromText(who),
      NM:PDFHexString.fromText("desk-"+idx),Contents:PDFHexString.fromText(body)
    });
    if(type==="Text"){obj.delete(PDFName.of("QuadPoints"));obj.set(PDFName.of("Rect"),pdf.context.obj([x,y-2,x+21,y+19]))}
    if(!page.node.Annots())page.node.set(PDFName.of("Annots"),pdf.context.obj([]));
    page.node.Annots().push(pdf.context.register(obj));
  };
  if(revised&&kind!=="duplicate"&&kind!=="mixed"){
    const title=pdf.addPage([540,780]);
    title.drawText("Revised log   /   appendix",{x:63,y:553,size:22,font});
    title.drawText("Independent proof, new cover letter.",{x:63,y:524,size:14,font});
  }
  for(let i=0;i<pageCount;i++){
    const page=pdf.addPage([595,842]);
    if(kind==="turn"){page.setRotation(degrees(90));page.setCropBox(21,23,548,791)}
    const put=(s,x,y,size=12)=>page.drawText(s,{font,size,x,y});
    put("FIELD BOOK     /    Measurement series "+(i+1),60,763,16);
    put("An independent log of rainfall and temperature for the monthly survey.",60,732);
    for(let k=0;k<12;k++){
      const idx=i*12+k;if(idx>=n)break;
      const code=(1000+idx).toString();
      const left="At site "+code+" the instrument measured ";
      const value="level "+code+" in basin "+String.fromCharCode(65+idx%26);
      const line=left+value+" on "+(idx%27+1)+" May.";
      const y=687-49*k;put(line,60,y);
      const x=60+font.widthOfTextAtSize(left,12);
      const type=kind==="mixed"?["Highlight","Underline","StrikeOut","Squiggly","Text"][k]:"Highlight";
      const body=kind==="wide"?"很长的笔记，保留空行。\n\n"+"检查这个实际问题。😅 English. ".repeat(38)+"\nEnd":kind==="empty"?"":n>1?"Log "+code:oldMemo;
      if(!revised||kind==="duplicate")mark(page,x,y,value,idx,type,body,kind==="wide"?"甲 & <批注人> ".repeat(20):undefined);
      if(revised&&kind==="retained")mark(page,x-89,y,"instrument",idx+77,"Highlight","保留新稿已有批注","New");
    }
    put("End of section "+(i+1)+".  The test log is fictional and contains no field data.",60,74);
  }
  pdf.setTitle("Field book "+kind+(revised?" after":" before"));
  return Buffer.from(await pdf.save({useObjectStreams:false,updateFieldAppearances:false}));
}
