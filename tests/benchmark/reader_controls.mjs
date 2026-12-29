// Offline behavioral controls for two forms of nonstandard reader notes.
// No document samples are read by this test. Only generated strings and paths.
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
import {createRequire} from "node:module";
import {inflateSync} from "node:zlib";
const {PDFDocument,PDFName:Name,PDFHexString:Str,StandardFonts}=createRequire(path.join(process.cwd(),"package.json"))("./node_modules/pdf-lib/dist/pdf-lib.min.js");
const ok=["standard","no-intent","interpolated","plain-name","letter","two-lines","font-family","soft-edge","split-page"];
const bad=["clipped","mask-to-left","light-box","unpainted","hidden","narrow-mask","view-crop","view-bleed","changed","repeated","drop","newnote","layered","wrong-fill","attached","wide","moving","unlabelled","letter-diff","letter-rich","letter-shift","letter-size","letter-light","letter-outside","letter-rotate","letter-tone","letter-font","letter-hide","letter-repeat","letter-drop","far-edge","leak-edge","wrong-layer","letter-family-drop"];
const fontcase=m=>m==="two-lines"||m==="font-family"||m.startsWith("letter");
const render=async (old,mode)=>{
 const d=await PDFDocument.create(),ctx=d.context;
 const font=await d.embedFont(StandardFonts.Helvetica);
 const pageRef=()=>d.addPage([600,820]);
 if(!old){
   const p=pageRef();
   p.drawText("Working copy   /   second printing",{x:60,y:680,font,size:19});
 }
 const copies=old?1:["repeated","letter-repeat"].includes(mode)?2:["drop","letter-drop"].includes(mode)?0:1;
 for(let r=0;r<copies;r++){
   const page=pageRef();
   const line=["Baltic Reed Beds   /   survey record 08","The map shows the reference plots at the upper end of the reed bed.",
    "Surveyors visited the shore twice just before the autumn tide.",
    "The water level was measured at the post on the far bank.",
    "Each dashed line indicates a route between two sample areas."];
   if(!old&&mode==="changed")line[1]=line[1].replace("upper","lower");
   for(const [i,t]of line.entries())page.drawText(t,{x:74,y:690-i*25,font,size:11});
   page.drawRectangle({x:76,y:415,width:213,height:93,borderWidth:1});
   const put=a=>page.node.addAnnot(ctx.register(ctx.obj({Type:"Annot",P:page.ref,...a})));
   if(!old){
     if(mode==="newnote")put({Subtype:"Square",F:4,Rect:[105,425,205,475],C:[.6,0,.7],Border:[0,0,2]});
     continue;
   }
   if(fontcase(mode)){
     const word="Water levels",next="at sunrise";
     const plain=mode==="two-lines"?word+" "+next:word;
     const alias=mode==="font-family"?"TextFace":"TestF";
     const face=ctx.register(ctx.obj({Type:"Font",Subtype:"Type1",Encoding:"WinAnsiEncoding",BaseFont:mode==="letter-family-drop"?"Times-Italic":"Helvetica"}));
     const draw=(t,y)=>"/Tx BMC q /DeviceRGB cs 0 .2 .4 scn /DeviceRGB CS "+(mode==="letter-tone"?"0 .6 .4":"0 .2 .4")+" SCN BT "+
       (mode==="letter-rotate"?"0 1 -1 0":"1 0 0 1")+" "+(mode==="letter-outside"?-21:2)+" "+y+" Tm /"+alias+" "+
       (mode==="letter-size"?455:12)+" Tf "+(mode==="letter-hide"?3:0)+" Tr <"+Buffer.from(t).toString("hex")+"> Tj ET Q EMC";
     const appearance=ctx.register(ctx.flateStream(draw(mode==="letter-light"?"Water level":word,29)+(mode==="two-lines"?"\n"+draw(next,12):""),
      {Type:"XObject",Subtype:"Form",BBox:[0,0,160,48],Matrix:[1,0,0,1,mode==="letter-shift"?20:0,0],Resources:{Font:{[alias]:face}}}));
     const rich='<body><p><span>'+(mode==="letter-rich"?"North gate":plain)+'</span></p></body>';
     put({Subtype:"FreeText",F:4,IT:"FreeTextTypewriter",Rect:[108,420,268,468],T:Str.fromText("Reader"),
        RC:Str.fromText(rich),Contents:Str.fromText(mode==="letter-diff"?"Water temperature":plain),
        AP:{N:appearance},DA:mode==="letter-font"?Str.fromText("//Unknown 245 Tf 0 g"):undefined});
   }else{
     const w=mode==="wide"?60:200,h=100;
     const alpha=new Uint8Array(w*h),data=new Uint8Array(3*w*h);
     for(let x=0;x<w;x++)for(let y=0;y<h;y++){
        const k=y*w+x;
        const mark=42+13*Math.sin(.077*x);
        if(!(mode==="soft-edge"||mode==="far-edge"||mode==="leak-edge")||x>6){
        if((mode==="light-box"||Math.abs(y-mark)<3)&&mode!=="unpainted"){
           alpha[k]=200;data[k*3]=31;data[k*3+1]=111;data[k*3+2]=75;
        }
     }
     }
     if(mode==="leak-edge")alpha[w*49+2]=159;
     if(mode==="hidden")data[0]=255;
     const mask={Type:"XObject",Subtype:"Image",Width:w,Height:h,BitsPerComponent:8};
     if(mode==="interpolated")mask.Interpolate=true;
     const am=ctx.register(ctx.flateStream(alpha,{...mask,Width:mode==="narrow-mask"?w-2:w,ColorSpace:"DeviceGray"}));
     const image=ctx.register(ctx.flateStream(data,{...mask,ColorSpace:"DeviceRGB",SMask:am}));
     const tag=mode==="plain-name"?"Im402":"Im1";
     const ctrl=mode==="no-intent"?"":"/Perceptual ri ";
     const ops="q Q q 0 0 "+(mode==="clipped"?99:100)+" 50 re W n "+ctrl+"q 100 0 0 50 "+(mode==="mask-to-left"?-1:0)+" 0 cm /"+tag+" Do Q Q";
     const form=ctx.register(ctx.flateStream(ops,{Type:"XObject",Subtype:"Form",FormType:1,BBox:[0,0,100,50],Resources:{XObject:{[tag]:image}},Matrix:mode==="moving"?[1,0,0,1,0,10]:undefined}));
     put({Subtype:"Square",F:708,Rect:mode==="soft-edge"||mode==="leak-edge"?[-2,425,98,475]:mode==="far-edge"?[-15,425,85,475]:mode==="view-crop"?[-10,425,90,475]:mode==="view-bleed"?[550,425,650,475]:[105,425,205,475],
       BS:{W:0},Border:[0,0,0],AP:{N:form,R:mode==="layered"?form:undefined},
       IC:mode==="wrong-fill"?[.4,.4,0]:undefined,Contents:mode==="attached"?Str.fromText("Extra text"):undefined,
       "AAPL:AKExtras":mode==="unlabelled"?undefined:Str.fromText("fictional editor marker")});
     if(mode==="split-page"||mode==="wrong-layer"){
       put({Subtype:"Square",F:708,Rect:[-3,212,97,262],BS:{W:0},Border:[0,0,0],AP:{N:form},
       "AAPL:AKExtras":Str.fromText("another fictional marker"),IC:mode==="wrong-layer"?[.1,.1,0]:undefined});
     }
   }
 }
 return Buffer.from(await d.save({useObjectStreams:false})).toString("base64");
};
const [test,root]=process.argv.slice(2);
assert.ok(test&&root);
const dir=path.resolve(root);
fs.mkdirSync(dir,{recursive:true});
const errors=[],stats=[];
const browser=await chromium.launch({headless:true,channel:"chrome"});
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
 const page=await ctx.newPage();
 ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("Network")});
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(test)).href);
 await page.waitForFunction(()=>!!window.testing);
 for(const name of ok.concat(bad)){
   const a=await render(true,name),b=await render(false,name);
   const {out,pdf}=await page.evaluate(x=>window.testing.align(x),[a,b,true,false]);
   const reason=out[0]?.reason||"none";
   const wanted=ok.includes(name);
   if(name==="split-page"&&!(out.length===2&&out.some(z=>z.reason==="paper_clipped")))errors.push("missing-visible-warning");
   console.log(name,Number(wanted),Number(!!pdf),reason);
   stats.push({name,wanted,automatic:!!pdf,reason});
   if(wanted!==!!pdf)errors.push(name);
   if(!pdf)continue;
   const doc=await PDFDocument.load(Buffer.from(pdf,"base64"));
   assert.equal(doc.getPageCount(),2);
   assert.equal(doc.getPage(0).node.Annots()?.size()||0,0);
   const list=doc.getPage(1).node.Annots();
   assert.equal(list.size(),1);
   const z=list.lookup(0),get=k=>z.lookup(Name.of(k));
   assert.equal(get("Subtype").decodeText(),fontcase(name)?"FreeText":"Square");
   assert.equal(get("AAPL:AKExtras"),undefined);
   assert.equal(get("RC"),undefined);
   if(fontcase(name)){
     assert.equal(get("F").asNumber(),4);
     assert.equal(get("Contents").decodeText(),name==="two-lines"?"Water levels at sunrise":"Water levels");
   }else{
     assert.equal(get("F").asNumber(),708);
     const form=get("AP").lookup(Name.of("N"));
     const pic=form.dict.lookup(Name.of("Resources")).lookup(Name.of("XObject")).lookup(Name.of("Im0"));
     assert.equal(inflateSync(pic.getContents()).length,200*100*3);
     assert.equal(inflateSync(pic.dict.lookup(Name.of("SMask")).getContents()).length,200*100);
   }
   for(const [end,v]of [["before",a],["target",b],["result",pdf]])
      fs.writeFileSync(path.join(dir,name+"-"+end+".pdf"),Buffer.from(v,"base64"));
 }
}finally{await browser.close()}
fs.writeFileSync(path.join(dir,"controls.json"),JSON.stringify(stats));
assert.deepEqual(errors,[]);
console.log("passed",ok.length,bad.length);
