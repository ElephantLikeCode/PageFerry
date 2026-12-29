import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {run} from "./browser.mjs";
const {PDFDocument,PDFHexString:Hex,PDFName:Name,PDFOperator:Op,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
async function pair(marked,mode){
  const doc=await PDFDocument.create();
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const cases=mode==="twice"&&!marked?2:1;
  for(let i=0;i<cases;i++){
    const page=doc.addPage([605,822]);
    const ctx=doc.context;
    const form={
      Type:"XObject",Subtype:"Form",FormType:1,Resources:{},
      BBox:[0,0,marked?759.868125:mode==="edge"?759.8683:759.8681,454.78425]
    };
    if(mode==="matrix")form.Matrix=[1,0,0,1,0,0];
    if(mode==="origin"&&!marked)form.BBox[0]=.000002;
    if(mode==="optional")form.Group={S:"Transparency",CS:"DeviceRGB"};
    let ops="q 0.2 0.4 0.9 rg 113 265 82 21 re f Q";
    if(mode==="operators"&&!marked)ops+=" ";
    if(mode==="picture"&&!marked)ops=ops.replace("82 21","81 21");
    const obj=ctx.register(ctx.flateStream(ops,form));
    page.node.setXObject(Name.of("Figure"),obj);
    page.pushOperators(Op.of("Do",[Name.of("Figure")]));
    const lines=["North Channel field experiment", "The original drawing is printed next to the supporting notes.",
      "These markers represent the eastern end of the coastline and the tower by the old bridge.",
      "The photograph was taken beyond the observation post at high tide.",
      "Further notes on the river system are in the appendix."];
    if(mode==="label"&&!marked)lines[0]="South Channel field experiment";
    for(const [k,t]of lines.entries())page.drawText(t,{x:61,y:725-k*15,font,size:10});
    if(marked){
      page.node.addAnnot(ctx.register(ctx.obj({
        Type:"Annot",Subtype:"Ink",Rect:[105,260,191,295],F:4,BS:{W:1.5,S:"S"},C:[1,.1,0],
        Contents:Hex.fromText("Keep this point"),T:Hex.fromText("Reader"),P:page.ref,
        InkList:[[111,280,148,292,177,266]]
      })));
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
 const invalid=[];
 for(const mode of ["real","round","origin","edge","matrix","operators","picture","optional","twice","label","independent","secondary"]){
   const [a,b]=await Promise.all([pair(true,mode),pair(false,mode)]);
   const {out,pdf,primary,independent}=await page.evaluate(xs=>testing.checkedPrint(...xs),[a,b,mode]);
   console.log(mode,out,!!pdf,primary,independent);
   if(!!pdf!==["real","round"].includes(mode))invalid.push(mode);
   if(["round","independent"].includes(mode))assert(primary>0&&independent===2);
   if(!pdf)continue;
   const fresh=await PDFDocument.load(Buffer.from(pdf,"base64"));
   const marks=fresh.getPage(0).node.Annots();
   assert.equal(marks.size(),1);
   const obj=fresh.context.lookup(marks.get(0));
   assert.equal(obj.lookup(Name.of("Contents")).decodeText(),"Keep this point");
   assert.equal(obj.lookup(Name.of("T")).decodeText(),"Reader");
   assert.deepEqual(obj.lookup(Name.of("InkList")).lookup(0).asArray().map(v=>v.asNumber()),[111,280,148,292,177,266]);
 }
 assert.deepEqual(invalid,[]);
});
