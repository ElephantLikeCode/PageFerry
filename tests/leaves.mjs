import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
const {PDFDocument:Doc,PDFName:Name}=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {order,variants}=JSON.parse(fs.readFileSync("qa/leaves/plan.json"));
await run(async page=>{
 for(const prefix of ["","zh-"]){
   const load=s=>read64("qa/leaves/"+prefix+s+".pdf");
   for(const key of variants){
     const raw=await page.evaluate(x=>testing.align(x),[load("old"),load(key),true,false]);
     const rows=raw.out,proof=rows.filter(r=>r.reason==="numbered_insert");

     assert.equal(rows.length,8);
     const local=["vector","clipped","stamp","moved"].includes(key);
     const scope=key==="good"?6:local?5:0;
     assert.equal(proof.length,scope,prefix+key);
     if(local)assert.notEqual(rows[4].status,"same",prefix+key);
     if(["repeated","plaincopy","extrahead","nohead","caption","gap","renumbered","amended"].includes(key))
       assert.notEqual(rows[4].status,"same",prefix+key);
     if(key==="missing")assert.notEqual(rows[6].status,"same",prefix+key);
     if(key==="good"){
       assert(raw.pdf&&rows.every(x=>x.status==="same"),prefix);
       const doc=await Doc.load(Buffer.from(raw.pdf,"base64"));
       const all=new Map(),refs=new Set();
       for(const [i,p] of doc.getPages().entries())for(const ref of p.node.Annots()?.asArray()||[]){
          const a=doc.context.lookup(ref);
          if(a.lookup(Name.of("Subtype")).toString()==="/Popup")continue;
          const id=a.lookup(Name.of("NM")).decodeText(),body=a.lookup(Name.of("Contents")).decodeText();
          assert(!refs.has(id));refs.add(id);
          if(body.startsWith("Visit"))assert.equal(Number(body.slice(6)),order[i]);
          all.set(body,id);
       }
       assert.equal(all.size,10);
       assert.equal(all.get("Visit 0"),"Book-1");
       assert.equal(all.get("Target"),"Entry-7");
       assert.equal(all.get("Visit 4"),"Folio-5");
       assert.equal(all.get("Visit 7"),"z-77");
       assert.equal(all.get("Follow up"),"reply-329");
       for(const i of [1,2,3,5,6])assert.match(all.get("Visit "+i),/^PageFerry-/);
     }
   }
 }
});
console.log("Insertion and identity cases",2*variants.length);
