// Rotate markup on the same text. Use a fresh page for each pair,
// block network access and recycle the process between small batches.
import {chromium} from "playwright";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,lstatSync,realpathSync,existsSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";

const sha=buf=>createHash("sha256").update(buf).digest("hex");
const html=new URL("../../qa/PageFerry-Marks.html",import.meta.url);
const qa=sha(readFileSync(html));
assert.equal(qa,"1ccac301d65014e4912f01c1080e9aaf766e46ad725cb49cbf0fcf0f010422c1");
const dir=resolve(process.argv[2]),jobs=process.argv.slice(3);
assert.equal(realpathSync(dir),dir);
assert(jobs.length>0&&jobs.length<=8);
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
  for(const key of jobs){
    assert(/^f[tu][0-9]{2}$/.test(key));
    const src=join(dir,"inputs",key),input=JSON.parse(readFileSync(join(src,"sealed.json")));
    const next=readFileSync(join(src,"new.pdf"));
    assert.equal(sha(next),input.next);
    const errors=[];
    const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    ctx.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("unexpected network")});
    try{
      for(let n=0;n<4;n++){
        const out=join(dir,"output",key,String(n));
        const receipt=join(out,"run.json");
        if(existsSync(receipt))continue;
        mkdirSync(out,{recursive:true});
        assert.equal(realpathSync(out),out);
        const old=readFileSync(join(src,"old"+n+".pdf"));
        assert.equal(sha(old),input.old[n]);
        const page=await ctx.newPage();
        page.on("pageerror",err=>errors.push(err.message.slice(0,140)));
        await page.goto(html.href);
        await page.waitForFunction(()=>!!window.testing);
        const {out:rows,pdf,pdfAll,signed,xfdf,xfdfAll}=await page.evaluate(
          args=>window.testing.align(args),[old.toString("base64"),next.toString("base64"),true,true]);
        assert.deepEqual(errors,[]);
        assert(!signed&&!xfdf&&!xfdfAll);
        assert.equal(rows.length,input.n);
        const files={};
        for(const [name,bytes]of [["raw",pdf],["suggested",pdfAll]]){
          if(!bytes)continue;
          const path=join(out,name+".pdf"),data=Buffer.from(bytes,"base64");
          if(existsSync(path)){
            assert(lstatSync(path).isFile());
            assert.equal(sha(readFileSync(path)),sha(data));
          }else writeFileSync(path,data,{flag:"wx"});
          files[name]=sha(data);
        }
        writeFileSync(receipt,JSON.stringify({qa,key,n,old:sha(old),next:sha(next),files}),{flag:"wx"});
        await page.close();
      }
    }finally{await ctx.close()}
  }
}finally{await browser.close()}
