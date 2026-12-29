import assert from "node:assert/strict";
import fs from "node:fs";
import {run} from "./browser.mjs";
const dir="qa/reduction/";
const pairs=[
 ...["rz50","rz55","rz61","rz65","rz75","rz70","rz85","rz91"].map(k=>["old",k,[2,2,2,1,1,1]]),
 ...["rz48","rzlast","rzedit","rzneg","rzmark","rzremove","rzcorner","rzpixel","rzratio","rzother","rzlarge"].map(k=>["old",k,[]]),
 ["old","rzrepeat",[1,1,1]],["old","rzmixed",[1,1,1]],["old","rzfit",[]]
];
const bind=name=>fs.readFileSync(dir+name+".pdf").toString("base64");
await run(async page=>{
 for (const [a,b,target]of pairs){
   const out=await page.evaluate(data=>testing.align(data),[bind(a),bind(b),true,false]);
   const placed=out.out.filter(x=>x.status==="same");
   const got=placed.map(x=>x.opts[0].page);
   console.log(b,got.length,placed.at(0)?.reason||"-");
   assert.deepEqual(got,target,b);
   assert.equal(!!out.pdf,target.length>0);
   assert(placed.every(x=>x.reason==="reduced_markup"));
   for(const k of new Set(target)){
     const pageInfo=await page.evaluate(([s,n])=>testing.inspect(s,n),[out.pdf,k-1]);
     assert.equal(pageInfo.a.length,3);
     assert(pageInfo.a.every(x=>x.titleObj.str==="Folio Workshop"));
   }
 }
});
