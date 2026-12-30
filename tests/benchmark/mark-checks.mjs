// Run the exact QA reader on small local-only control documents.
// New browser contexts bound memory when rotating through PDF appearances.
import {chromium} from "playwright";
import {readFileSync,writeFileSync,existsSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,join} from "node:path";
import assert from "node:assert/strict";
const base=resolve(process.argv[2]);
const sha=b=>createHash("sha256").update(b).digest("hex");
const prior=process.argv.includes("--baseline");
const html=new URL(prior?"../../qa/PageFerry-Folio.html":"../../qa/PageFerry-Marks.html",import.meta.url);
const qa=sha(readFileSync(html));
assert.equal(qa,prior?"e8db5913aa584ce556684541b1b517b046c9c7fd2d6f63bbb312b6865edb9de3":"1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1");
const b=readFileSync(join(base,"types.json"));
assert.equal(sha(b),"4b387eb8924e63167d7a6317e86146af055b7a1e1a3e98036e7f7288243ef45c");
const tasks=JSON.parse(b);
assert.equal(Object.keys(tasks).length,166);
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
let context,page,i=0;
try{
  const errors=[];
  for(const [key,checks]of Object.entries(tasks)){
    assert(/^p[cdelxyz]\d{3}$/.test(key));
    const load=(s,j)=>{
      const buf=readFileSync(join(base,"types",key,s+".pdf"));
      assert.equal(sha(buf),checks[j]);
      return buf.toString("base64");
    };
    const next=load("new",4);
    for(let turn=0;turn<4;turn++){
      const dest=join(base,"runs",key,String(turn));
      const receipt=join(dest,"run.json");
      if(existsSync(receipt))continue;
      mkdirSync(dest,{recursive:true});
      if(i%32===0){
        if(context)await context.close();
        context=await browser.newContext({offline:true,locale:"zh-CN"});
        context.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("unexpected network request")});
        page=await context.newPage();
        page.on("pageerror",e=>errors.push(e.message.slice(0,120)));
        await page.goto(html.href);
        await page.waitForFunction(()=>!!window.testing);
      }
      const {out,pdf}=await page.evaluate(d=>window.testing.align(d),[load("old"+turn,turn),next,true,false]);
      assert.deepEqual(errors,[]);
      assert.equal(out.length,1);
      assert.match(out[0].note,/^case-0001/);
      const raw=pdf?Buffer.from(pdf,"base64"):null;
      if(raw)writeFileSync(join(dest,"raw.pdf"),raw,{flag:"wx"});
      writeFileSync(receipt,JSON.stringify({qa,kind:out[0].type,selected:out[0].status==="same",
        raw:raw?sha(raw):null}),{flag:"wx"});
      i++;
    }
    if(i%32===0)console.log("checks",i);
  }
}finally{await browser.close()}
