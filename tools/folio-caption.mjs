// A hand-drawn tide chart and two captions. All of these records and
// the journal identity are fictional. No publisher material is bundled.
import {createRequire}from "node:module";
import {resolve}from "node:path";
import {pathToFileURL}from "node:url";
import assert from "node:assert/strict";
import {front}from "./folios.mjs";
const {PDFHexString,PDFName,rgb}=createRequire(resolve("package.json"))("pdf-lib");
const blue=rgb(.015,.32,.34),red=rgb(.61,.24,.11),ink=rgb(.06,.16,.25),slate=rgb(.27,.34,.38),rule=rgb(.78,.83,.82);
export const comments=["回看这组观测，核对低潮时段。","复核南岸的测量方法，北岸用的是另一支标尺。"];
const panels=[
 {title:"Tidal height at the eastern gate.",station:"Eastern lock",values:[1.8,2.1,2.6,2.7,2.2,1.4,1,0.8,1.0,1.5,2.1,2.4,2.3],
 intro:["The harbour gauge recorded the depth of the channel","for one winter day. Each point in the curve represents","a reading taken at a fixed position below the bridge."],
 split:["The team compared the morning obser-","vations with the log kept by the duty officer"],
 tail:["before filing the signed copy in the public archive.","The original record remains in the harbour office.","A second observer noted the times of high and low","water on a paper form beside the mooring post."]},
 {title:"Readings from the southern bank.",station:"South bank",values:[1.1,1.6,1.9,2.5,2.9,2.6,1.9,1.3,0.7,0.6,1.2,1.7,2],
 intro:["The scale was placed against a flat wall at the edge","of the channel. A separate observer made a note of","the depth of the water during each watch."],
 split:["The clerks made independent measure-","ments of the distance between the two marks"],
 tail:["using the instrument borrowed from the local museum.","They kept a written copy of the record in the cabin.","The measurements were checked again before the","team returned to the landing stage after dark."]},
];
function plot(p,x,y,w,h,face,title,panel,station){
 const colour=panel===panels[0]?blue:red;
 const line=(x1,y1,x2,y2,color,t=.5)=>p.drawLine({start:{x:x1,y:y1},end:{x:x2,y:y2},color,thickness:t});
 p.drawText(station,{x,y:y+h+31,font:title,size:16,color:ink});
 p.drawText("Water level (m)",{x,y:y+h+12,font:face,size:10,color:slate});
 for(let n=0;n<=3;n++){
  const u=y+n*h/3;
  line(x,u,x+w,u,rule);
  p.drawText(String(n),{x:x-14,y:u-3,font:face,size:9,color:slate});
 }
 for(let n=0;n<=4;n++){
  const u=x+w*n/4;
  p.drawText(n*6+" h",{x:u-7,y:y-17,font:face,size:9,color:slate});
 }
 const xy=i=>[x+w*i/12,y+panel.values[i]*h/3];
 for(let i=0;i<=12;i++){
  const [u,v]=xy(i);
  if(i)line(...xy(i-1),u,v,colour,1.6);
  p.drawCircle({x:u,y:v,size:2.3,color:colour});
 }
}
function exhibit(b,mode){
 const {book,p,i,face,title,revised}=b;
 const current=i-(revised?5:2);
 const label=(t,y,size=11,font=face,x=81,color=ink)=>{
  assert(x+font.widthOfTextAtSize(t,size)<582,t);
  p.drawText(t,{x,y,size,font,color});
 };
 label("FIELD RECORDS     /     HARBOUR MUSEUM",737,9,title,81,blue);
 p.drawLine({start:{x:81,y:724},end:{x:545,y:724},color:rule,thickness:.7});
 if(current<0||current>=panels.length){
  label("The survey ledger",638,24,title);
  label("Each observer signed the page before leaving the harbour.",589);
  label("The second shift took the observations to the records office.",568);
  label("The measurements were recorded in metres on the same day.",547);
  label("Record "+i+"    /    hourly notes",493,12,title);
  label("Fields in the ledger include the date, the gauge and the observer.",465);
  if(revised&&mode==="caption-repeat"&&i===3)label("Figure 2.",430);
  if(revised&&mode==="caption-real-dash"&&i===3)label("An old index has the word obser-vations.",430);
  return;
 }
 const z=panels[current],different=current===1&&revised;
 const station=different?"North bank":z.station;
 const wide=revised;
 plot(p,91,wide?429:462,wide?429:185,wide?181:139,face,title,z,station);
 const x=wide?91:313,base=wide?351:646,step=wide?15:14,size=wide?11:10;
 let lines=[different?"Readings from the northern bank.":z.title,...z.intro];
 if(revised&&mode==="caption-number"&&!current)lines[1]="The harbour gauge recorded the depth of 2 channels";
 if(revised&&mode==="caption-negation"&&!current)lines[1]="The harbour gauge did not record the channel depth";
 if(revised&&mode==="caption-injection"&&!current)lines[1]="The scale read <b>LOW</b> at the channel edge";
 if(revised&&mode==="caption-invisible"&&!current)lines[3]="a reading taken only in the sheltered part of the bay.";
 if(revised&&mode==="caption-long"&&!current)lines[2]="for one winter night. Each point in the curve represents";
 const oldLines=z.split,full=oldLines.join("").replace("-","");
 const before=lines.length;
 if(wide)lines.push(full);else lines.push(...oldLines);
 lines.push(...z.tail);
 if(wide&&mode==="caption-after"&&!current)lines[before+1]="without filing the signed copy in the public archive.";
 if(wide&&mode==="caption-far"&&!current)lines[before+3]="A second observer did not record the time of low";
 if(wide){
  const join=(j,k)=>lines.slice(j,k).join(" ");
  lines=[lines[0],join(1,3),lines[3],...lines.slice(before)];
  if(face.widthOfTextAtSize(lines[1],size)>454){
    const tmp=lines[1].split(" "),t=tmp.splice(-4).join(" ");
    lines[1]=tmp.join(" ");lines[2]=t+" "+lines[2];
  }
 }
 const fig=wide&&mode==="caption-rename"&&!current?"Figure S2.":"Figure "+(current+2)+".";
 label(fig,base,11,title,x,blue);
 const quads=[];
 for(const [j,t]of lines.entries()){
  const y=base-(j+1)*step-3;
  const ux=wide&&mode==="caption-drift"&&j===0?x+52:x;
  const font=j===0?title:face;
  label(t,y,size,font,ux);
  if(!wide&&j>=before&&j<before+2){
    const end=x+face.widthOfTextAtSize(t,size);
    quads.push(x,y+9,end,y+9,x,y-2,end,y-2);
  }
 }
 if(!wide){
  const note=book.context.register(book.context.obj({
    Type:"Annot",Subtype:"Highlight",F:4,Rect:[x,quads[13],Math.max(quads[2],quads[10]),quads[1]],
    QuadPoints:quads,C:[1,.85,.33],NM:PDFHexString.fromText("plot-"+current),
    Contents:PDFHexString.fromText(comments[current])
  }));
  p.node.set(PDFName.of("Annots"),book.context.obj([note]));
 }
}
export async function caption(revised,mode="caption-normal"){
 return front(revised,"ed-not",state=>exhibit(state,mode));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const docs=await Promise.all([caption(false),caption(true)]);
 process.stdout.write(JSON.stringify(docs.map(a=>a.toString("base64"))));
}
