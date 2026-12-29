import {createRequire} from "node:module";
import fs from "node:fs";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument,PDFHexString:Hex,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const code=["reader","owners","manuscript"].map(k=>fs.readFileSync("web/"+k+".js","utf8")).join("\n");
const {possibleColumns,compactSpan,numberedBookPart}=new Function(code+"\nreturn {possibleColumns,compactSpan,numberedBookPart}")();
function typeset(lines){
  let raw="",text="";
  const starts=[],offsets=[];
  for(const t of lines){
    starts.push(text.length);
    for(const c of t){
      if(!/\s/u.test(c)){offsets.push(raw.length);text+=c.toLowerCase()}
      raw+=c;
    }
    raw+="\n";
  }
  offsets.push(raw.length);
  return {raw,text,lines:starts,offsets,uncertain:[]};
}
const body=[
 "River atlas and marine observations",
 "A sample is recorded along the edge of a bay after each tide.",
 "Use the tables in the appendix to locate the original diagram.",
 "The instrument serial number is placed beneath the channel label.",
 "All the observations from the western coast have a separate heading.",
 "Do not remove the reference line before checking both stations.",
 "The figures are part of this report and are available for inspection."
];
function part(id,overrides={},dual=false){
  const lines=Object.assign([id,...body],overrides);
  const p=typeset(lines);
  const start=p.text.indexOf("western");
  return {a:{pages:dual?[p,p]:[p],failed:[]},x:{page:0,start,end:start+7}};
}
const between=(x,y)=>numberedBookPart(x.a,x.x,y.a,y.x);
assert(between(part("Chapter 1"),part("CHAPTER 1")));
assert(between(part("Kapitel 23"),part("KAPITEL 23")));
assert(!between(part("Chapter 1"),part("CHAPTER 2")));
assert(!between(part("Chapter 1"),part("CHAPTER 1",{1:"A different heading"})));
assert(!between(part("Chapter 1"),part("CHAPTER 1",{},true)));
assert(!between(part("Area 9"),part("AREA 9")));
assert(!between(part("Appendix 1"),part("Appendix 11")));
const alphabet=Array.from({length:7},(_,k)=>[...body.slice(1,6),String(5*(k+1))]).flat();
const sample=typeset(alphabet),cols=possibleColumns({pages:[{...sample,rotation:0}]})[0];
assert.equal(cols.v.length,7);
assert.equal(cols.step,5);
assert.equal(compactSpan({page:0,start:cols.v[2].lo,end:cols.v[2].hi},cols),null);
assert.equal(possibleColumns({pages:[{...sample,rotation:90}]})[0],null);
const inline=typeset(alphabet.map(v=>/^\d+$/.test(v)?"Invoice "+v:v));
assert.equal(possibleColumns({pages:[{...inline,rotation:0}]})[0],null);
const table=typeset(Array.from({length:18},(_,i)=>[String(i*5+5),"Fees in dollars"]).flat());
assert.equal(possibleColumns({pages:[{...table,rotation:0}]})[0],null);
const places=["Whiteport","Turner Bay","Bishop Hill","Bracken Wood","Oakfield","Lavender Hills",
  "Spinnaker","Goldstone","Timber Heights","Green Island","Long Pond","River Park"];
const key="measurement";
async function file(old,mode,reverse){
  const doc=await PDFDocument.create();
  const face=await doc.embedFont(StandardFonts.Helvetica);
  const ink=(s,p,x,y)=>p.drawText(s,{x,y,size:10,font:face});
  const number=old!==reverse;
  for(let sheet=0;sheet<2;sheet++){
    const p=doc.addPage([650,754]);
    ink(!old&&mode==="role"?"Registry of unrelated historical records":"Seasonal observations for the reservoir",p,78,716);
    for(let j=0;j<6;j++){
      const id=6*sheet+j,top=671-93*j;
      const loc=mode==="twin"?"Whiteport":places[id];
      
      const lead=mode==="amount"&&id===2?"The maximum payment is "+(old?"USD 115":"USD 105")+" for one standard":
          mode==="units"&&id===2?"The field team recommends "+(old?"1.5":"15")+" mL for the":
          mode==="sign"&&id===2?"The amount must never fall below "+(old?"-11.5":"11.5")+" for this":
          "For the "+loc+" pier we record the time, date and accurate";
      const prep="";
      const mid=prep+(mode==="negative"&&!old&&id===2?"only excluded ":"")+(id===2||mode==="twin"?key:"distance")+" reported by the "+loc+" field team using a reference level and a permanent gauge.";
      ink(lead,p,78,top);
      if(number)ink(String((id+21)*5+(mode==="broken"&&sheet?2:0)),p,mode==="inline"?92:12,top-18);
      ink(mid,p,78,top-18);
      ink("The measuring team must account for fresh water that flows past "+loc+" at high tide.",p,78,top-36);
      ink("A reserve instrument is kept in the reception booth near the entrance to "+loc+".",p,78,top-54);
      ink("Confirm that the control has the original reference height before departure and file the dated record.",p,78,top-72);
      if(old&&id===2){
        const left=78+face.widthOfTextAtSize(prep,10),right=left+face.widthOfTextAtSize(key,10);
        const baseline=top-18;
        p.node.addAnnot(doc.context.register(doc.context.obj({
          Type:"Annot",Subtype:"Highlight",Contents:Hex.fromText("field"),NM:Hex.fromText("field"),
          Rect:[left,baseline-2,right,baseline+9],QuadPoints:[left,baseline+9,right,baseline+9,left,baseline-2,right,baseline-2],
          C:[1,0.9,0],F:4,P:p.ref})));
      }
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
  const records=[];
  for(const [mode,reverse]of [["simple",false],["simple",true],["role",false],["role",true],["negative",false],["broken",false],["inline",false],["twin",false],["amount",false],["units",false],["sign",false],["amount",true],["negative",true]]){
    const [a,b]=await Promise.all([file(true,mode,reverse),file(false,mode,reverse)]);
    const v=await page.evaluate(z=>testing.align(z),[a,b,true,false]);
    const row=v.out[0];records.push({mode,reverse,risks:row.risks,reason:row.reason,automatic:!!v.pdf,quote:row.opts[0]?.quote});
  }
  console.log(JSON.stringify(records));
  for(const r of records){
    if(r.mode==="simple"){
      assert.equal(r.quote,key);
      assert(r.automatic);
      assert.equal(r.reason,"line_number");
    }else{
      assert.notEqual(r.reason,"line_number");
      if(r.mode!=="inline"&&r.mode!=="twin")assert(!r.automatic);
    }
  }
});
