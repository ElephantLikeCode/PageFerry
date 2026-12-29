// Exercise the exact stored locations of editorial marks when a PDF writer
// has rounded the page boxes. Also check that shared arrays are detached.
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,rgb}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const dir=path.resolve("qa/rounding");
fs.mkdirSync(dir,{recursive:true});
const pathOf=n=>path.join(dir,n+".pdf");
const note=s=>Hex.fromText(s);
async function make(old=false,mode=""){
  const doc=await Doc.create(),ctx=doc.context;
  const common=ctx.obj([]),shared=ctx.register(common);
  // Set an existing (passive) note in the shared array to test the copy.
  if(!old){
    const first=doc.addPage([600,800]);
    first.drawText("Unrelated cover.",{x:50,y:700});
    const pin=ctx.register(ctx.obj({Type:"Annot",Subtype:"Text",Rect:[480,350,502,372],
       T:note("Reader"),Name:"Note",Contents:note("Existing"),F:4}));
    common.push(pin);
    first.node.set(Name.of("Annots"),shared);
  }
  const p=doc.addPage([600,800]);
  const noise=old?0.00002:mode==="move"?0.002:0;
  p.setCropBox(1,1,598+noise,798-noise);
  const dx=mode==="letters"&&!old ? .28 : 0;
  p.drawText("A table summarises the weekly changes in the bay.",{x:45+dx,y:688,size:12});
  p.drawText("Wind speed was averaged across six hours in the evening.",{x:42,y:620,size:12});
  p.drawText("Water levels recorded here are relative to the bridge.",{x:41,y:395,size:12});
  const sticker=["stamp","hidden"].includes(mode);
  if((mode==="plot"||mode==="hidden")&&!old)p.drawRectangle({x:268,y:535,width:6,height:4,color:rgb(.88,.12,.08)});
  const attach=(spec)=>{
    const ref=ctx.register(ctx.obj({Type:"Annot",P:p.ref,F:4,T:note("Reader"),...spec}));
    p.node.addAnnot(ref);
  };
  if(old)attach({Subtype:"Text",Name:"Comment",Rect:[42,510,60,528],Contents:note("Check averages")});
  if(sticker&&(!old||mode==="hidden")){
     const ap=ctx.flateStream("0 0 1 rg 0 0 32 32 re f",{Type:"XObject",Subtype:"Form",FormType:1,BBox:[0,0,32,32],Resources:{}});
     attach({Subtype:"Stamp",Rect:[255,520,287,552],AP:{N:ctx.register(ap)},Contents:note("Review")});
  }
  if(!old&&!sticker)p.node.set(Name.of("Annots"),shared);
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64")
}
await run(async page=>{
  for(const mode of ["ok","letters","move","plot","stamp","hidden"]){
    const a=await make(true,mode),b=await make(false,mode);
    const result=await page.evaluate(input=>testing.align(input),[a,b,true,false]);
    if(mode==="ok"){
      assert.ok(result.pdf,JSON.stringify(result.out).slice(0,160));
      for(const [name,data]of [["old",a],["new",b],["result",result.pdf]])fs.writeFileSync(pathOf(name),Buffer.from(data,"base64"));
      const after=await Doc.load(Buffer.from(result.pdf,"base64"));
      const [first,second]=after.getPages();
      assert.equal(first.node.Annots().size(),1);
      assert.equal(second.node.Annots().size(),2);
      assert.notEqual(first.node.Annots(),second.node.Annots());
    }else{
      assert(!result.pdf&&!result.xfdf,mode);
    }
    console.log("page boxes",mode,!!result.pdf);
  }
});
