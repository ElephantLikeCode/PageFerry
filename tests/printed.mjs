// Exercise real PDF type sizes, dot leaders and per-character coordinates.
// No bookmarks or PDF title fields are present. Verify the normal export path.
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument:Doc,PDFHexString:Hex,StandardFonts}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const labels=["West Quay","Tidal paths","Zinc plates","Harbour lights","Safety","Coastal winds"];
async function book(old,mode){
  const pdf=await Doc.create(),f=await pdf.embedFont(StandardFonts.Helvetica);
  const b=await pdf.embedFont(StandardFonts.HelveticaBold);
  const put=(p,t,y,n=11)=>p.drawText(t,{x:48,y,size:n,font:n>=15?b:f});
  const page=()=>pdf.addPage([610,812]);
  const toc=page();
  put(toc,"Contents",747,24);
  for(let i=0;i<labels.length;i++){
    const n=i+1;
    const title=i===2&&mode==="stale"?"Zinc plates for archival use":labels[i];
    const folio=i===2&&mode==="off"?n+1:n;
    if(mode!=="missing"||i!==2)put(toc,"2."+n+" "+title+" . . . . . . . . . . . . . . . . . . . . "+folio,670-i*30);
  }
  if(mode==="double")put(toc,"2.3 Zinc plates . . . . . . . . . . . . . . . . . . . . 2",355);
  if(!old)put(page(),"Preface to this edition",662,20);
  const mark=(p,x1,x2)=>{
    p.node.addAnnot(pdf.context.register(pdf.context.obj({
      Type:"Annot",Subtype:"Highlight",Contents:Hex.fromText("Archive"),
      NM:Hex.fromText("read-here"),Rect:[x1,615,x2,633],
      QuadPoints:[x1,633,x2,633,x1,615,x2,615],C:[1,.9,.1],F:4,P:p.ref})));
  };
  for(let i=0;i<labels.length;i++){
    const p=page();
    if(i===0)put(p,mode==="changed"?"Chapter 2 Old estimates":"Chapter 2 Unloading",748,23);
    if(i===1&&mode==="chapter")put(p,"Chapter 5",720,23);
    const line="2."+(i+1)+" ";
    const title=i===2&&mode==="renamed"?"Zinc plates revised":labels[i];
    const size=i===2&&mode==="flat"?11:17;
    put(p,old?"Layout for our records":"Revised work programme",675);
    put(p,line+title,619,size);
    put(p,old?"A pilot boat crosses the inlet each morning to reach the ferry.":"A supply boat crosses the inlet each evening and returns to port.",590);
    put(p,old?"The second part of the route crosses a protected area.":"Ensure the surface is dry before applying the first coat of paint.",570);
    if(i===2&&(old||mode==="occupied"))mark(p,48+b.widthOfTextAtSize(line,size),48+b.widthOfTextAtSize(line+"Z",size));
  }
  if(mode==="clone")put(page(),"2.3 Zinc plates",484,17);
  return Buffer.from(await pdf.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
  const initial=await book(true,"");
  const got=[];
  for(const mode of ["valid","stale","off","missing","double","flat","changed","chapter","clone","renamed","occupied"]){
    const result=await page.evaluate(v=>testing.align(v),[initial,await book(false,mode),true,false]);
    const r=result.out[0];console.log(mode,r.reason,r.status,r.risks,r.opts[0]?.quote,r.opts[0]?.page,Boolean(result.pdf));
    got.push({mode,r,copied:!!result.pdf});
  }
  for(const {mode,r,copied}of got){
    if(mode==="valid"){
      assert.equal(r.reason,"printed_title");
      assert.equal(r.opts[0].quote,"Z");
      assert(copied);
    }else{
      assert.notEqual(r.reason,"printed_title",mode);
      assert(!copied,mode);
    }
  }
});
