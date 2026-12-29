import {createRequire} from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const text=f=>fs.readFileSync("web/"+f+".js","utf8");
const owners=new Function(text("reader")+"\n"+text("owners")+"\nreturn {ownerAt,verifyNeighborhood}");
const {ownerAt,verifyNeighborhood}=owners();
function plain(lines){
  let text="",raw="",offsets=[],starts=[];
  for(const s of lines){
    starts.push(text.length);
    for(const c of s){
      if(!/\s/.test(c)){text+=c.toLowerCase();offsets.push(raw.length)}
      raw+=c;
    }
    raw+="\n";
  }
  offsets.push(raw.length);
  return {text,raw,lines:starts,offsets,uncertain:[]};
}
function example(old,mode="unchanged"){
  const number=old?"4.2":"4.3";
  const id=old?"Northern estuary":mode==="change"?"Southern estuary":"Northern estuary";
  const pages=[["4.1 Sampling areas .....................1",number+" "+id+" ........ 2","4.6 Field notes ................33"],
    [number+" "+id,"Check the permission form before departure.",
      "All observations must contain a verified temperature reading.",
      "The thermometer should be logged at noon for the open water",
      "sample together with the local time, depth and instrument code.",
      "Other rows should remain empty."]];
  if(!old)switch(mode){
    case "duplicate":pages.push([number+" "+id,"Repeated title."]);break;
    case "index":pages[0][1]="4.3 Western reservoir .........2";break;
    case "index-missing":pages[0].pop();break;
    case "reused":pages[0].push("6.3 "+id+" ........ 9");break;
    case "word":pages[1][3]=pages[1][3].replace("noon","moon");break;
    case "space":pages[1][3]=pages[1][3].replace("open water","openwater");break;
    case "caps":pages[1][4]=pages[1][4].replace("depth","DEPTH");break;
    case "label":pages[1][1]="Branch office:";break;
    case "move":pages[1][2]="All observations must NOT contain a verified temperature reading.";break;
    case "id":pages[1][0]=pages[1][0].replace("4.3","5.3");break;
  }
  return pages;
}
function view(old,mode){
  const pages=example(old,mode).map(plain);
  const start=pages[1].text.indexOf(old||mode!=="word"?"noon":"moon");
  return [{failed:[],pages},{page:1,start,end:start+4}];
}
for(const mode of ["unchanged","duplicate","index","index-missing","reused","word","space","caps","id"]){
  const [a,x]=view(true,mode),[b,y]=view(false,mode);
  assert.equal(ownerAt(a,x).title,"Northern estuary");
  assert.equal(verifyNeighborhood(a,x,b,y,"contents_pair"),mode==="unchanged",mode);
}
const [a,x]=view(true),[b,y]=view(false);
assert.equal(verifyNeighborhood(a,x,{...b,failed:[1]},y,"contents_pair"),false);
assert.equal(verifyNeighborhood(a,x,b,{...y,tail:{} },"contents_pair"),false);
assert.equal(verifyNeighborhood(a,x,...view(false,"change"),"contents_pair"),false);
async function build(old,mode){
  const doc=await Doc.create(),font=await doc.embedFont(StandardFonts.Helvetica),ctx=doc.context;
  for(const [i,lines]of example(old,mode).entries()){
    const p=doc.addPage([540,760]);
    for(const [j,t]of lines.entries()){
      const x=50,y=668-j*18,size=10;
      p.drawText(t,{x,y,size,font});
      if(!old||!t.includes("noon"))continue;
      const left=x+font.widthOfTextAtSize(t.slice(0,t.indexOf("noon")),size);
      const right=left+font.widthOfTextAtSize("noon",size);
      const top=y+8,low=y-2;
      p.node.addAnnot(ctx.register(ctx.obj({Type:"Annot",Subtype:"Highlight",
        Rect:[left,low,right,top],QuadPoints:[left,top,right,top,left,low,right,low],C:[1,1,0],F:4,
        Contents:Hex.fromText("Check reading time"),T:Hex.fromText("R")})));
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
 const old=await build(true,"unchanged");
 for(const mode of ["unchanged","change","word","space","caps","label","move","id","index","index-missing","reused"]){
   const b=await build(false,mode);
   const z=await page.evaluate(v=>testing.align(v),[old,b,true,false]);
   console.log("owner",mode,z.out[0].status,z.out[0].reason,!!z.pdf);
   if(mode==="unchanged")assert(z.pdf);
   else assert(!z.pdf,mode);
 }
});
