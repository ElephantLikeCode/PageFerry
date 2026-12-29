// Compare exact library calls on hash-locked public PDFs only.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const base=path.resolve(process.env.PF_LAB||"local/round05");
const app=path.resolve(process.env.PF_TEST||"local/round05/release-test.html");
const libs=path.resolve(process.env.PF_HYPOTHESIS||"local/round05/hypothesis-baseline");
const {init,choose}=await import(pathToFileURL(path.join(libs,"core.ts")));
const sha=bytes=>createHash("sha256").update(bytes).digest('hex');
const pin=f=>sha(fs.readFileSync(f));
const hooks=path.join(import.meta.dirname,"hypo_adapter.js");
const trials=path.join(base,"selector");
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const lock=read(path.join(trials,"before.json"));
assert.equal(pin(app),lock.geometry);
assert.equal(pin(hooks),lock.code['hypo_adapter.js']);
const original=path.join(import.meta.dirname,"hypo_trial.mjs");
assert.equal(pin(original),lock.code['hypo_trial.mjs']);
const extra=read(path.join(trials,"transport.json"));
assert.equal(extra.original,pin(original));
assert.equal(extra.trial,pin(import.meta.filename));
assert.equal(extra.lock,pin(path.join(trials,"before.json")));
assert.equal(extra.group,"shelf");
assert.equal(path.basename(base),"shelf");
const verified=read(path.join(libs,"verified.json"));
for(const [key,hash]of Object.entries(verified.output))assert.equal(pin(path.join(libs,key)),hash);
const qa=fs.readFileSync(app,'utf8');
const html=path.join(trials,"mapped.html"),index=qa.lastIndexOf("</script>");
fs.writeFileSync(html,qa.slice(0,index)+"\n"+fs.readFileSync(hooks,'utf8')+"\n"+qa.slice(index));
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
try{
 for(const group of process.argv.slice(2).filter(arg=>arg!=="--check")){
   assert(lock.groups.includes(group));
   for(const [name,m] of Object.entries(lock.inputs).filter(([k,d])=>d.split===group)){
    const output=path.join(trials,name+".json");
    if(process.argv.includes("--check")&&!fs.existsSync(output))continue;
    if(fs.existsSync(output)){
      let past=read(output);assert.deepEqual(past.inputs,m.files);assert.equal(past.n,m.n);if(!process.argv.includes("--check"))continue
    }
    const pair=["old.pdf","new.pdf"].map((p,i)=>{
       const raw=fs.readFileSync(path.join(base,'pairs',name,p));assert.equal(sha(raw),m.files[i]);return raw.toString('base64')
    });
    const net=[],ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    try{
      ctx.on("request",r=>{if(/^https?:/.test(r.url()))net.push(1)});
      const page=await ctx.newPage();
      await page.goto(pathToFileURL(html).href);
      // Keep the same bytes, library and inputs. Each control message
      // stays below Chrome's message buffer even for the larger book.
      await page.evaluate(()=>{window.parts=[[],[]]});
      const size=4*1024*1024;
      for(const [i,s]of pair.entries())for(let n=0;n<s.length;n+=size)
        await page.evaluate(([i,part])=>{window.parts[i].push(part)},[i,s.slice(n,n+size)]);
      const inputs=await page.evaluate(()=>{
        const x=window.parts.map(v=>v.join(""));
        delete window.parts;
        return window.testing.hypoSource(x);
      });
      assert.equal(inputs.reports.length,m.n);
      const records=[];
      for(const method of ["hypothesis","quote"]){
        init(inputs.texts);
        for(const el of inputs.reports){
          const row={method,id:el.id,source:el.source,sourceQ:el.sourceQ,dropped:el.dropped||"",result:null};
          if(el.selectors.length)try{
            row.result=await choose(method==="quote"?el.selectors.slice(-1):el.selectors);
          }catch(e){
            if(e.message==="Quote not found")row.dropped="notFound";
            else{row.dropped="error";row.error=e.constructor.name}
          }
          records.push(row)
        }
      }
      const rows=await page.evaluate(rs=>window.testing.hypoConvert(rs),records);
      assert.equal(net.length,0);
      const rec={n:m.n,inputs:m.files,items:rows};
      assert(!/prefix|suffix|contents|[a-z]+:\/\//i.test(JSON.stringify(rec)));
      if(process.argv.includes("--check")){
        assert.deepEqual(read(output),rec);
        console.log("Identical via both transports",name);
      }else fs.writeFileSync(output,JSON.stringify(rec),{flag:"wx"});
      console.log(group,name,m.n,rows.filter(r=>r.method==="hypothesis"&&r.result).length,rows.filter(r=>r.dropped==="error").length)
    }finally{await ctx.close()}
   }
 }
}finally{await browser.close()}
