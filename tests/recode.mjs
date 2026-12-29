import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
import {run} from "./browser.mjs";
const lib=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex}=lib;
const {jpegTables}=new Function(fs.readFileSync("web/recode.js","utf8")+"\nreturn {jpegTables};")();
async function make(images,opts={}){
  const d=await Doc.create();
  if(opts.cover)d.addPage([500,700]).drawText("Revision");
  for(const sample of images){
    const p=d.addPage([500,700]);
    let ref;
    if(typeof sample==="string"){
      ref=(await d.embedJpg(Buffer.from(sample,"base64"))).ref;
    }else{
      const raw=Buffer.from(sample.rgb,"base64");
      const bytes=opts.extra?Buffer.concat([raw,Buffer.of(0,0,0)]):raw;
      const fields={Type:"XObject",Subtype:"Image",Width:800,Height:1120,BitsPerComponent:8,ColorSpace:"DeviceRGB"};
      if(!opts.plain)fields.DecodeParms=opts.predict?{Predictor:1}:{};
      if(opts.interpolate)fields.Interpolate=false;
      ref=d.context.register(opts.plain?d.context.stream(bytes,fields):d.context.flateStream(bytes,fields));
    }
    p.node.setXObject(Name.of("Sheet"),ref);
    p.pushOperators(lib.pushGraphicsState(),lib.concatTransformationMatrix(500,0,0,700,opts.pan?1:0,0),lib.drawObject("Sheet"),lib.popGraphicsState());
    if(opts.covering)p.drawRectangle({x:120,y:565,width:100,height:48,color:lib.rgb(1,1,1)});
    if(opts.move)p.setCropBox(0,1,500,699);
    if(opts.turn)p.setRotation(lib.degrees(180));
    if(opts.layer)d.catalog.set(Name.of("OCProperties"),d.context.obj({}));
    if(opts.stamp)p.node.addAnnot(d.context.register(d.context.obj({Type:"Annot",Subtype:"Stamp",Rect:[12,20,120,90],Name:"Draft",F:4})));
    if(opts.mark){
      const q=[51,605,455,605,51,565,455,565];
      p.node.addAnnot(d.context.register(d.context.obj({
        Type:"Annot",Subtype:"Highlight",P:p.ref,
        Rect:[50,564,456,606],QuadPoints:q,C:[1,.8,.1],F:4,
        T:Hex.fromText("Coast"),Contents:Hex.fromText("Test gauge")
      })));
    }
  }
  return Buffer.from(await d.save({useObjectStreams:false})).toString("base64");
}
// A new, in-memory fixture. Produce regular single-scan JFIF, with no
// EXIF/ICC in the input files. No network, specimen PDFs or fonts needed.
async function examples(){
  const w=800,h=1120;
  const canvas=new OffscreenCanvas(w,h),g=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
  const encode=async q=>{
    const blob=await canvas.convertToBlob({type:"image/jpeg",quality:q});
    let d=new Uint8Array(await blob.arrayBuffer());
    if(d[20]===255&&d[21]===226){
       const end=22+(d[22]*256+d[23]);
       d=new Uint8Array([...d.slice(0,20),...d.slice(end)]);
    }
    return d.toBase64();
  };
  const open=async b=>{
    const im=await createImageBitmap(new Blob([Uint8Array.fromBase64(b)],{type:"image/jpeg"}),{colorSpaceConversion:"none"});
    g.drawImage(im,0,0);im.close();
  };
  const paint=i=>{
    g.fillStyle="#fff";g.fillRect(0,0,w,h);
    g.fillStyle="#13202e";g.font="bold 34px sans-serif";
    g.fillText("Field sheet "+i+"     Record 185.4",77,192);
    g.font="18px sans-serif";
    for(let t=0;t<31;t++){
      if(t%i===0)continue;
      g.fillText("Sounding "+String(t).padStart(3,"0")+"  from pier "+(t*i)+" at the first tide of the morning.",64,250+t*24);
    }
  };
  function color(){
    const rgba=g.getImageData(0,0,w,h).data,channels=new Uint8Array(w*h*3);
    for(let i=0,j=0;i<rgba.length;i+=4){
      channels[j++]=rgba[i];channels[j++]=rgba[i+1];channels[j++]=rgba[i+2];
    }
    return {rgb:channels.toBase64()};
  }
  paint(3);const a=await encode(.94),fromRGB=color(),aq=await encode(.78);
  paint(5);const b=await encode(.88);
  await open(a);const decoded=color();
  g.fillStyle="#fffeff";g.fillRect(8,9,1,1);
  const changed=color();
  await open(a);const aa=await encode(.78),low=await encode(.51),tiny=await encode(.32);
  g.fillStyle="#fff";g.fillRect(419,156,62,44);
  g.fillStyle="#13202e";g.font="bold 34px sans-serif";g.fillText("19",419,192);
  const digit=await encode(.78);
  await open(a);g.fillStyle="white";g.fillRect(65,153,590,54);
  const erase=await encode(.78);
  await open(a);g.fillStyle="black";g.fillRect(255,810,8,13);
  const far=await encode(.78);
  await open(a);g.fillStyle="black";g.fillRect(76,51,1,1);
  const pixel=await encode(.78);
  await open(b);const bb=await encode(.69);
  return {a,b,aa,bb,low,tiny,digit,erase,far,pixel,decoded,changed,fromRGB,aq,decodedB:color()};
}
await run(async page=>{
  const {a,b,aa,bb,low,tiny,digit,erase,far,pixel,decoded,changed,fromRGB,aq,decodedB}=await page.evaluate(examples);
  const data=Buffer.from(aa,"base64");
  assert.equal(jpegTables(data)?.width,800);
  for(const raw of [data.slice(0,80),data.slice(0,-1),Buffer.concat([data,Buffer.of(0)]),Buffer.alloc(190)])assert(!jpegTables(raw));
  for(const extra of [225,226,254,192,219]){
    const raw=Buffer.concat([data.slice(0,20),Buffer.of(255,extra,0,4,1,1),data.slice(20)]);
    assert(!jpegTables(raw));
  }
  const one=await make([a],{mark:true}),two=await make([a,b],{mark:true});
  const flat=await make([fromRGB],{mark:true});
  const cases=[
    ["unpacked",one,[decoded],{},[1]],["rgb-plain",one,[decoded],{plain:true},[1]],
    ["storedAfterCover",one,[decoded],{cover:true},[2]],
    ["swappedFormats",two,[decodedB,decoded],{},[2,1]],
    ["fromPixels",flat,[aq],{},[1]],["differentSource",flat,[aa]],
    ["oneByte",one,[changed]],["extraBytes",one,[decoded],{extra:true}],
    ["decodeSettings",one,[decoded],{predict:true}],["interpolate",one,[decoded],{interpolate:true}],
    ["duplicateRGB",one,[decoded,decoded]],["duplicateDifferentFormat",one,[decoded,a]],
    ["repackedAndShifted",one,[decoded],{pan:true}],["repackedAndMasked",one,[decoded],{covering:true}],
    ["newMarks",one,[decoded],{mark:true}],["wrongRGB",one,[decodedB]],
    ["lower",one,[low],{},[1]],["cover",one,[aa],{cover:true},[2]],["shuffle",two,[bb,aa],{},[2,1]],
    ["digit",one,[digit]],["erased",one,[erase]],["elsewhere",one,[far]],["pixel",one,[pixel]],
    ["tooLossy",one,[tiny]],["repeated",one,[aa,aa]],["changedAndExact",one,[a,aa]],
    ["repeatedOld",await make([a,a],{mark:true}),[aa]],
    ["samePhotoDifferentMatrix",one,[aa],{pan:true}],["box",one,[aa],{move:true}],
    ["turned",one,[aa],{turn:true}],["occluded",one,[aa],{covering:true}],["layer",one,[aa],{layer:true}],
    ["stamp",one,[aa],{stamp:true}],["alreadyMarked",one,[aa],{mark:true}],["missing",one,[bb]]
  ];
  for(const [name,src,imgs,options={},dest=[]]of cases){
    const updated=await make(imgs,options);
    const out=await page.evaluate(data=>testing.align(data),[src,updated,true,false]);
    const placed=out.out.filter(x=>x.status==="same");
    console.log(name,placed.length,out.out[0].reason);
    assert.deepEqual(placed.map(x=>x.opts[0].page),dest,name);
    assert.equal(!!out.pdf,!!dest.length,name);
    for(const k of dest){
      const view=await page.evaluate(([s,n])=>testing.inspect(s,n),[out.pdf,k-1]);
      assert.equal(view.a.length,1);
      assert.equal(view.a[0].contentsObj.str,"Test gauge");
      assert.equal(view.a[0].titleObj.str,"Coast");
    }
  }
});
