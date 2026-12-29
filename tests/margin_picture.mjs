import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {run} from "./browser.mjs";
const {PDFDocument,PDFHexString:Hex,PDFName:Name,PDFOperator:Op,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
// The only condition opened here is a small passive image on a blank side
// margin. Test the exported bytes, not a candidate or a status label.
async function pair(old,mode){
  const doc=await PDFDocument.create(),ctx=doc.context;
  const font=await doc.embedFont(StandardFonts.Helvetica);
  if(!old){
    const cover=doc.addPage([605,822]);
    if(mode==="program")cover.drawText("Prelude",{x:130,y:710,font,size:14});
  }
  const count=(!old&&mode==="duplicate"||old&&mode==="old-twin")?2:1;
  for(let i=0;i<count;i++){
    const page=doc.addPage([605,822]);
    const add=v=>page.node.addAnnot(ctx.register(ctx.obj({Type:"Annot",P:page.ref,F:4,...v})));
    const lines=["North Channel field experiment",
      "A marker was placed at the eastern end of the coastline near the tower.",
      "The same observation post was used until the first week of October.",
      "The photograph was taken on the gravel beach at low tide.",
      "See the appendix for a map of the estuary and the pipeline."];
    if(!old&&mode==="word")lines[2]=lines[2].replace("first","third");
    for(const [k,t]of lines.entries())page.drawText(t,{x:127,y:720-k*16,font,size:10});
    page.drawRectangle({x:201,y:260,width:(!old&&mode==="figure")?44:65,height:25});
    if(mode==="obscures"||(!old&&mode==="new-dot"))page.drawRectangle({x:29,y:474,width:6,height:6});
    if(!old&&mode==="another")add({Subtype:"Text",Rect:[140,680,156,696],Contents:Hex.fromText("Another note")});
    if(!old||i!==0)continue;
    const right=mode==="right";
    const x=right?519:mode==="middle"?150:mode==="border"?0:18;
    const size=mode==="large"?1:.5,y=470,w=146,h=36;
    const rect=[x,y,x+w*size,y+h*size];
    const bytes=new Uint8Array(w*h*3);
    if(mode==="white")bytes.fill(255);
    else for(let i=2;i<bytes.length;i+=3)bytes[i]=120;
    const image=ctx.register(ctx.flateStream(bytes,{Type:"XObject",Subtype:"Image",
      Width:w,Height:h,BitsPerComponent:8,ColorSpace:"DeviceRGB"}));
    const ops="q "+w+" 0 0 "+h+" 0 0 cm /Image1 Do Q";
    const form=ctx.register(ctx.flateStream(ops+(mode==="operators"?" 0 g 0 0 3 3 re f":""),{
      Type:"XObject",Subtype:"Form",BBox:[0,0,w,h],FormType:1,
      Resources:{XObject:mode==="unused"?{Image1:image,Image2:image}:{Image1:image}}
    }));
    const badge={Subtype:"Stamp",Rect:rect,F:4,Name:"Draft",AP:{N:form}};
    if(mode==="holder")badge.P=ctx.register(ctx.obj({Type:"Example"}));
    if(mode==="sensitive")badge.Name="NotApproved";
    if(mode==="signed")doc.catalog.set(Name.of("TestOnly"),ctx.obj({Type:"Sig"}));
    if(mode==="caption")badge.Contents=Hex.fromText("An important note");
    if(mode==="hidden")badge.F=6;
    if(mode==="state")badge.AP.R=form;
    if(mode==="custom")badge.ExData="Custom";
    if(mode!=="no-mark")add(badge);
    if(mode==="two")add({...badge,Rect:[18,518,91,536]});
    function pen(x,y,name){
      add({Subtype:"Ink",BS:{W:1.5,S:"S"},C:[1,.1,0],
        Contents:Hex.fromText(name),T:Hex.fromText("Reader"),
        Rect:[x-6,y-6,x+80,y+25],InkList:[[x,y,x+33,y+16,x+69,y+2]]});
    }
    if(mode==="separate")add({Subtype:"Highlight",Rect:[51,460,121,480],C:[1,.95,0],QuadPoints:[51,480,121,480,51,460,121,460],Contents:Hex.fromText("Across the margin")});
    if(mode==="cross")pen(68,467,"Overlapping");
    else if(mode==="close")pen(104,461,"Too close");
    else{
      pen(197,273,"Keep this point");
      if(mode==="grouped")pen(72,467,"Overlapping");
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
  // A fully white image on white paper is invisible. It already passes the
  // ordinary visible-page comparison independently of the margin check.
  const accept=["left","right","no-mark","separate","white"];
  const block=["cross","close","duplicate","old-twin","word","figure","middle","large",
    "border","obscures","new-dot","operators","unused","grouped","program","holder","sensitive","signed","caption","custom","state","another"];
  const bad=[];
  for(const mode of [...accept,...block]){
    const [a,b]=await Promise.all([pair(true,mode),pair(false,mode)]);
    const {out,pdf}=await page.evaluate(xs=>testing.align(xs),[a,b,true,false]);
    const valid=!!pdf===accept.includes(mode);
    console.log(mode,!!pdf,out.map(x=>x.type+"/"+x.reason).join(","));
    if(!valid)bad.push(mode);
    if(!pdf||!valid)continue;
    const check=await PDFDocument.load(Buffer.from(pdf,"base64"));
    assert.equal(check.getPageCount(),2);
    assert.equal(check.getPage(0).node.Annots()?.size()||0,0);
    const list=check.getPage(1).node.Annots();
    assert.equal(list.size(),1);
    const item=list.lookup(0);
    const get=k=>item.lookup(Name.of(k));
    assert.equal(get("Subtype").decodeText(),"Ink");
    assert.equal(get("Contents").decodeText(),"Keep this point");
    assert.equal(get("T").decodeText(),"Reader");
    assert.deepEqual(get("InkList").lookup(0).asArray().map(v=>v.asNumber()),[197,273,230,289,266,275]);
  }
  assert.deepEqual(bad,[]);
});
