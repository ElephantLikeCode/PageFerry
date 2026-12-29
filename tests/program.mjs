import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
import {run} from "./browser.mjs";
const lib=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex}=lib;
const {samePageProgram,inBounds}=new Function(fs.readFileSync("web/program.js","utf8")+
  "\nreturn {samePageProgram,inBounds};")();
const quad=[51,519,438,519,51,490,438,490];
function highlight(doc,p,mark="reader"){
  p.node.addAnnot(doc.context.register(doc.context.obj({Type:"Annot",Subtype:"Highlight",
    P:p.ref,Rect:[50,489,440,520],QuadPoints:quad,C:[1,0.81,0],F:4,
    T:Hex.fromText("River notes"),Contents:Hex.fromText(mark),NM:Hex.fromText(mark)})));
}
const mark=(d,p)=>highlight(d,p);
async function make(image,opt={}){
 const d=await Doc.create();
 if(opt.cover)d.addPage([560,740]).drawText("New cover");
 for(const src of image){
    const p=d.addPage([560,740]);
    if(src){
      const g=await d.embedPng(src);
      p.node.setXObject(Name.of("Scan"),g.ref);
      p.pushOperators(lib.pushGraphicsState(),lib.concatTransformationMatrix(560,0,0,740,0,0),
        lib.drawObject("Scan"),lib.popGraphicsState());
    }
    if(opt.move)p.setCropBox(1,0,559,740);
    if(opt.rotate)p.setRotation(lib.degrees(180));
    if(opt.covering)p.drawRectangle({x:47,y:476,width:460,height:65,color:lib.rgb(1,1,1)});
    if(opt.layer)d.catalog.set(Name.of("OCProperties"),d.context.obj({}));
    if(opt.annotate)mark(d,p);
    if(opt.duplicate)highlight(d,p,"already here");
    if(opt.stamp)p.node.addAnnot(d.context.register(d.context.obj({Type:"Annot",Subtype:"Stamp",
      P:p.ref,Name:"Draft",Rect:[20,100,121,160],F:4})));
 }
 return Buffer.from(await d.save({useObjectStreams:false})).toString("base64");
}
async function load(source){return Doc.load(Buffer.from(source,"base64"),{updateMetadata:false})}
await run(async page=>{
  const [base,other,tiny]=await page.evaluate(()=>[0,1,2].map(id=>{
    const field=document.createElement('canvas');field.width=560;field.height=740;
    const c=field.getContext("2d");
    c.fillStyle="white";c.fillRect(0,0,560,740);c.fillStyle="#07142c";
    c.font="bold 32px serif";c.fillText("COASTAL RECORD",49,90);
    c.font="21px serif";
    for(let j=0;j<12;j++)c.fillText(j===2&&id===1?"A different inlet was surveyed.":("Station "+(j+1)+" was open for readings."),54,148+46*j);
    if(id===2)c.fillRect(501,33,1,1);
    return field.toDataURL();
  }));
  const src=await make([base],{annotate:true});
  const extra=await make([base],{cover:true});
  const input=await load(src),valid=await load(extra);
  assert(samePageProgram(lib,input,0,valid,1));
  let index=0;
  for(const target of [await make([other]),await make([tiny]),await make([base],{layer:true}),await make([base],{rotate:true}),await make([base],{covering:true})]){
    assert(!samePageProgram(lib,input,0,await load(target),0),"changed page "+index++);
  }
  const cases=[
    ["cover",src,extra,1],
    ["shuffled",await make([base,other],{annotate:true}),await make([other,base]),2],
    ["changed",src,await make([other]),0],
    ["subpixel",src,await make([tiny]),0],
    ["duplicate",src,await make([base,base]),0],
    ["ambiguous source",await make([base,base],{annotate:true}),await make([base]),0],
    ["blank",await make([null],{annotate:true}),await make([null]),0],
    ["cutout",src,await make([base],{covering:true}),0],
    ["rotated",src,await make([base],{rotate:true}),0],
    ["cropped",src,await make([base],{move:true}),0],
    ["annotated",src,await make([base],{duplicate:true}),0],
    ["stamp",await make([base],{annotate:true,stamp:true}),extra,0]
  ];
  for(const [title,a,b,n] of cases){
    const result=await page.evaluate(z=>testing.align(z),[a,b,true,false]);
    console.log(title,result.out.map(t=>[t.reason,t.status,t.risks]),!!result.pdf);
    assert.equal(!!result.pdf,n>0,title);
    if(!n)continue;
    const approved=result.out.filter(r=>r.status==="same");
    assert.equal(approved.length,n);
    assert(approved.every(x=>x.reason==="page_markup"));
    const out=await load(result.pdf);
    const pages=out.getPages();
    const objs=pages.map((p,i)=>[i,...(p.node.Annots()?.asArray()||[]).map(x=>out.context.lookup(x))]).filter(a=>a.length>1);
    assert.equal(objs.length,n);
    for(const [index,item]of objs){
      const name=k=>item.lookup(Name.of(k));
      assert.deepEqual(name("QuadPoints").asArray().map(n=>n.asNumber()),quad);
      assert.equal(name("Contents").decodeText(),"reader");
      assert.equal(name("T").decodeText(),"River notes");
      assert(index===1||n===2);
    }
    assert.equal(approved[0].opts[0].page,2);
  }
  console.log("program and scan checks",cases.length);
});
