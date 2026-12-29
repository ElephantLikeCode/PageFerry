// An exact proof of the reviewed stamp on an otherwise byte-identical file.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const identify=v=>createHash("sha256").update(v).digest("hex");
const {sealStampPixels,stampedCopy}=new Function("fingerprint","paperPixels","nextPaint",
 fs.readFileSync("web/layer_read.js","utf8")+"\nreturn {sealStampPixels,stampedCopy}")(identify,async b=>b.pixels,async()=>{});
const doc={getPage:async()=>({getViewport:()=>({rotation:0,width:64,height:57,
   convertToViewportRectangle:([a,b,c,d])=>[a,57-b,c,57-d]})})};
const sample={doc,pixels:new Uint8ClampedArray(64*57*4)};
sample.pixels.fill(255);sample.pixels[4*(64*25+29)]=2;
const saved={doc,pixels:sample.pixels.slice()};
const item={page:0,rect:[20.3,13,43.2,38.9],screenProof:"approved"};
const job={sample,appearanceBytes:"pin",info:{unstable:0},checked:new WeakMap(),checkedClip:new WeakMap()};
const test=equal=>stampedCopy(job,saved,item,equal);
item.clipProof=await sealStampPixels(sample,item,sample.pixels,1040);
item.screenClip=await sealStampPixels(sample,item,sample.pixels,1740);
job.checkedClip.set(item,item.screenClip);
assert.equal(await test(true),false);
job.checked.set(item,item.screenProof);
assert.equal(await test(true),true);
saved.pixels[0]=254;
assert.equal(await test(false),false);
assert.equal(await test(true),true);
job.info.unstable=1;
assert.equal(await test(true),false);
job.info.unstable=0;
for(const [x,y] of [[29,25],[28,28],[12,10],[51,51],[20,20],[35,44]]){
  const where=4*(64*y+x);
  saved.pixels[where]^=1;
  assert.equal(await test(true),false);
  saved.pixels[where]^=1;
}
sample.pixels[4*(64*21+38)]=0;
saved.pixels[4*(64*21+38)]=0;
assert.equal(await test(true),false);
job.checkedClip.delete(item);
assert.equal(await test(true),false);
assert.equal(await sealStampPixels(sample,{...item,rect:[0,1,65,2]},sample.pixels,1040),null);
console.log("Verified reviewed area, approval, eight-pixel rim, changed content and rejected subsets.");
