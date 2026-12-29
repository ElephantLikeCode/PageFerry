// No score tables or target locations enter the quote selector.
import {chromium} from "playwright";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const src=import.meta.dirname;
const lab=path.resolve(process.env.PF_FIRST||"local/round05");
const parent=path.join(lab,"bind40"),home=path.join(lab,"flux-check");
const pkg=path.resolve(process.env.PF_HYPOTHESIS||"local/round05/hypothesis-baseline");
const sha=b=>createHash("sha256").update(b).digest('hex');
const digest=f=>sha(fs.readFileSync(f));
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const plan=read(path.join(home,"locked.json"));
for(const [tag,hash]of Object.entries(plan.caller))assert.equal(digest(path.join(src,tag)),hash);
for(const [tag,hash]of Object.entries(plan.module))assert.equal(digest(path.join(pkg,tag)),hash);
const {makeQuoteAnchor,locateQuote}=await import(pathToFileURL(path.join(pkg,"fluxreader.ts")));
const app=path.join(parent,"release-test.html");
assert.equal(plan.qa,digest(app));
const qa=fs.readFileSync(app,"utf8");
const html=path.join(home,"geometry.html"),i=qa.lastIndexOf("</script>");
assert.ok(i>0);
const data=qa.slice(0,i)+"\n"+fs.readFileSync(path.join(src,"flux_view.js"),"utf8")+"\n"+qa.slice(i);
if(!fs.existsSync(html))fs.writeFileSync(html,data,{flag:"wx"});
assert.equal(digest(html),sha(data));
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
try{
 for(const [file,info]of Object.entries(plan.inputs)){
    assert(/^ar3[0-9]{2}$/.test(file));
    const out=path.join(home,file+".json");
    if(fs.existsSync(out)){
      const item=read(out);assert.equal(item.n,info.n);assert.deepEqual(item.inputs,info.files);continue;
    }
    const pair=["old.pdf","new.pdf"].map((p,i)=>{
       const raw=fs.readFileSync(path.join(parent,'pairs',file,p));assert.equal(sha(raw),info.files[i]);return raw.toString('base64')
    });
    const net=[],ctx=await browser.newContext({offline:true,locale:"zh-CN"});
    try{
      ctx.on("request",r=>{if(/^https?:/i.test(r.url()))net.push(1)});
      const page=await ctx.newPage();
      page.setDefaultTimeout(90000);
      await page.goto(pathToFileURL(html).href);
      const {reports,texts,old}=await page.evaluate(z=>window.testing.flux(z),pair);
      assert.equal(reports.length,info.n);
      const rows=[];
      for(const method of ["stored","guided"]){
        let target;
        if(method==="guided"){
          assert.equal(rows.length,info.n);
          const hint=path.join(home,"hints",file+".json");
          assert.equal(digest(hint),info.map);
          target=read(hint);
        }
        for(const el of reports){
          const record={method,id:el.id,source:el.source,sourceQ:el.sourceQ,dropped:el.dropped||"",result:null};
          if(!el.dropped){
            const a=makeQuoteAnchor(old[el.source],el.start,el.end);
            const index=method==="guided"?target[el.id]:el.source;
            assert(Number.isSafeInteger(index)&&index>=0);
            if(index>=texts.length)record.dropped="pageAbsent";
            else try{
              const result=locateQuote(texts[index],a);
              if(result)record.result={index,start:result.start,end:result.end};
              else record.dropped="notFound";
            }catch(e){record.dropped="error";record.error=e.name}
          }
          rows.push(record);
        }
      }
      const items=await page.evaluate(rs=>window.testing.fluxMap(rs),rows);
      assert.equal(net.length,0);
      const z=JSON.stringify({n:info.n,inputs:info.files,items});
      assert(!/prefix|suffix|contents|[a-z]+:\/\//i.test(z));
      fs.writeFileSync(out,z,{flag:"wx"});
      const flags={};
      for(const s of items){const reason=s.dropped||"mapped";flags[reason]=(flags[reason]||0)+1}
      console.log(file,info.n,JSON.stringify(flags));
    }finally{await ctx.close()}
 }
}finally{await browser.close()}
