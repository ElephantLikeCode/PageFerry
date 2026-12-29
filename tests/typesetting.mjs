// Real PDF write and reopen for typographic equivalence. Keep true edits
// out of the automatic file, including words that look like line breaks.
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {run} from "./browser.mjs";
const {PDFDocument,PDFName:Name,PDFHexString:Hex,StandardFonts,degrees}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
async function source(mode,prev,style){
  const doc=await PDFDocument.create();
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const header=style==="date",n=header?6:1;
  const target=header?2:0;
  const now=!prev;
  const annual=mode==="year";
  const marks=[];
  for(let i=0;i<n;i++){
    const page=doc.addPage([620,805]);
    const line=(s,h,left=64,flag=false)=>{
      page.drawText(s,{font,size:10,x:left,y:h});
      if(flag)marks.push([left,h+9,left+font.widthOfTextAtSize(s,10),h+9,left,h-2,left+font.widthOfTextAtSize(s,10),h-2]);
    };
    if(header){
      const caption=annual?"Annual conditions":"A PREPRINT";
      const prefix=caption+" - ";
      const tag=prefix+(now&&!(mode==="sparse"&&i!==target)?
        (mode==="invalid"?"FEBRUARY 31, 2022":"OCTOBER 16, 2022"):"MARCH 22, 2021");
      line(tag,mode==="notMargin"?540:763);
      if(i===0){
        const id=now&&mode==="otherId"?"0000.00042":"0000.00001";
        if(mode!=="noId")page.drawText("arXiv:"+id+(prev?"v1":"v2")+" [test.Mock] 20 Feb 2020",
          {font,x:26,y:165,size:15,rotate:degrees(mode==="notSide"?0:90)});
        line("A survey of tidal fluctuations along the western inlet",712);
        line("Several towns in the region contributed their own maps and soundings.",680);
        line("The original ledger was kept in the township archives for six decades.",666);
      }
    }
    const copy=mode==="double"&&now&&i===target+1;
    if(i!==target&&!copy){
      line("Survey register number "+i,612);
      line("Local readings were also tabulated at the end of the month.",582);
      continue;
    }
    if(header){
      const h=mode==="notMargin"?517:718;
      const block=[
        "This report describes the layout of the old estuary and recent field surveys.",
        "Photographs from the earlier campaign provide additional views along the shore.",
        now&&mode==="role"?"Inland water quality":"Coastal water quality",
        "The "+(prev?"recent":"latest available")+" field notebook gives a useful example of sampling at the pier.",
        "The measuring platform is located "+(now&&mode==="number"?"52":"25")+" metres beyond the public path.",
        "The station "+(now&&mode==="negation"?"does not record":"records")+" daily readings throughout spring.",
        "Between the dunes the incoming current carries fine sand into the former harbour entrance.",
        "In calm weather a second wooden marker can be seen beside the ruins of the breakwater.",
        "At low water the harbour master uses a separate reference level for the inner moorings.",
        "A small set of gauge readings survives from the early years of the harbour survey.",
        "The register explains the range of the water levels on every morning of the campaign.",
        "Tidal observations at the eastern end of the "+(now&&mode==="place"?"bay":"quay")+" follow the original calendar.",
        "From the end of April the outer station takes over the readings on public holidays.",
        "These measurements are used by the pilots as the fishing boats make their approach.",
        "The coast guard uses the same marks on the old landing jetty."];
      block.forEach((s,k)=>line(s,h-k*14,64,k===11));
    }else{
      const bend=mode==="unwind"?!prev:prev;
      const compound=mode==="prefix";
      const word=compound?"recreation":"observations";
      line("Field journal",736);
      line("When the sea is calm we record "+(mode==="single"&&bend?"the results":word)+" on waterproof paper.",677);
      line(mode==="explicit"?"Notice the earlier form ob-servations in the hand-written register.":"The last boat leaves the pier at sunrise, just as the returning tide starts to rise.",663);
      line("The river curves round the old harbour and joins the channel at the end of the breakwater.",649);
      const s=compound?"The second voyage was arranged for ":"The earlier pilot recorded detailed ";
      const t=compound?" beside the lighthouse.":" during the morning tide.";
      const cut=mode==="short"?1:2;
      const lead=s+word.slice(0,cut)+"-";
      const tail=word.slice(cut)+t;
      if(bend){
        line(lead,635,64,true);
        line(tail,mode==="gap"?599:621,mode==="column"?283:64,true);
      }else line(s+(mode==="letter"?"observation":word)+t,635,64,true);
      line("After the last measurement the two observers return to the river mouth for lunch.",607);
      line("The remaining notes are copied into the permanent register before sunset.",593);
    }
    if(prev){
      const q=marks.flat(),xs=q.filter((_,j)=>j%2===0),ys=q.filter((_,j)=>j%2===1);
      page.node.addAnnot(doc.context.register(doc.context.obj({
        Type:"Annot",Subtype:"Highlight",Contents:Hex.fromText("Original"),T:Hex.fromText("Reader"),
        Rect:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],QuadPoints:q,C:[1,.8,.1],F:4,P:page.ref
      })));
    }
  }
  return Buffer.from(await doc.save({useObjectStreams:false})).toString("base64");
}
await run(async page=>{
 const invalid=[];
 const metrics=await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
 for(const [style,modes]of [["break",["wrapped","unwind","gap","column","single","explicit","prefix","letter","short"]],
    ["date",["running","role","number","negation","place","otherId","noId","notSide","sparse","invalid","year","notMargin","double"]]]){
   for(const mode of modes){
     const [a,b]=await Promise.all([source(mode,true,style),source(mode,false,style)]);
     const res=await page.evaluate(args=>testing.align(args),[a,b,true,false]);
     const row=res.out[0],should=["wrapped","unwind","running"].includes(mode);
     console.log(mode,row.status,row.reason,row.risks.join(","),row.opts.length,!!res.pdf);
     if(should!==!!res.pdf)invalid.push(mode);
     if(!res.pdf||!should)continue;
     const next=style==="date"?2:0;
     const pg=await page.evaluate(([s,n])=>testing.inspect(s,n),[res.pdf,next]);
     assert.equal(pg.a.length,1);
     const [m]=pg.a;
     assert.equal(m.titleObj.str,"Reader");assert.equal(m.contentsObj.str,"Original");
     assert.equal(m.subtype,"Highlight");
     assert.equal(row.reason,style==="date"?"running_date":"printed_break");
     const reopened=await PDFDocument.load(Buffer.from(res.pdf,'base64'));
     const ref=reopened.getPage(next).node.Annots().get(0);
     const rects=reopened.context.lookup(ref).lookup(Name.of('QuadPoints')).asArray().map(n=>n.asNumber());
     assert.equal(rects.length,mode==="unwind"?16:8);
     const targets=mode==="unwind"?[["The earlier pilot recorded detailed ob-",635],["servations during the morning tide.",621]]:
       mode==="running"?[["Tidal observations at the eastern end of the quay follow the original calendar.",564]]:
       [["The earlier pilot recorded detailed observations during the morning tide.",635]];
     for(const [index,[text,baseline]] of targets.entries()){
       const [x,upper,end,yt,x2,lower,xe,yb]=rects.slice(index*8);
       const right=64+[...text].reduce((len,c)=>len+metrics.widthOfTextAtSize(c,10),0);
       console.log(index,x,end,right,upper,lower,baseline);
       assert(Math.abs(x-64)<.08&&Math.abs(x-x2)<.08);
       assert(Math.abs(end-right)<.35&&Math.abs(end-xe)<.08);
       assert(Math.abs(yt-upper)<.08&&Math.abs(lower-yb)<.08);
       assert(upper>=baseline+6&&upper<baseline+12&&lower>baseline-5&&lower<baseline+1);
     }
   }
 }
 assert.deepEqual(invalid,[]);
});
