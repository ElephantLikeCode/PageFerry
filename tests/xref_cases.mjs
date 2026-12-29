import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const prefix="qa/xref/";
await run(async page=>{
  const before=read64(prefix+"marked.pdf");
  for(const k of ["regular","gap","far","compressed"]){
    const pdf=read64(prefix+k+".pdf");
    const r=await page.evaluate(x=>testing.align(x),[before,pdf,true]);
    assert.equal(r.out.length,1,k);
    assert.equal(r.out[0].status,"same",k);
    assert(r.pdf,k);
    fs.writeFileSync(prefix+k+"-out.pdf",Buffer.from(r.pdf,"base64"));
  }
  const stats=await page.evaluate(()=>{
    const fn=testing.completeXref;
    const raw=t=>new TextEncoder().encode(t);
    const header="%PDF-1.7\n%marker\n";
    const fake=(size,sub)=>raw(header+"xref\n0 1\n0000000000 65535 f \n"+sub+"\ntrailer\n<<\n/Size "+size+"\n>>\n\nstartxref\n"+header.length+"\n%%EOF");
    const live="0000000010 00003 n \n";
    const tests=[
      [fake(21,"7 1\n"+live+"6 1\n"+live),21],
      [fake(7,"7 1\n"+live),7],
      [fake(7,"6 1\n"+live),8],
      [fake(7,"6 1\n"+live).slice(0,-4),7],
      [fake(7,"6 1\n"+live.replace(" n "," x ")),7],
      [fake(7,"6 1\n"+live+"6 1\n"+live),7],
      [fake(2000000000,"1999999999 1\n"+live),2000000000],
    ];
    const rejected=tests.filter(([bytes,size])=>{
      try{fn(bytes,size);return false}
      catch(e){return /PDF 对象/.test(e.message)}
    });
    const gap=fake(12,"4 1\n"+live+"9 1\n"+live);
    const before=gap.slice();
    const dense=fn(gap,12);
    const after=fn(dense,12);
    return [rejected.length,tests.length,dense===after,before.every((x,j)=>x===gap[j])];
  });
  assert.deepEqual(stats,[7,7,true,true]);
  console.log("Malformed, repeated and excessive index ranges rejected, second pass unchanged");
});
