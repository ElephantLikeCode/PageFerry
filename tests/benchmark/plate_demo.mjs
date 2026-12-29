// Exercise the compiled app on locked public or generated inputs, offline.
// The QA-only entry points are deliberately absent in the user build.
import {chromium} from 'playwright';
import fs from 'node:fs';
import {createHash}from'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {pathToFileURL}from'node:url';
const hash=b=>createHash('sha256').update(b).digest('hex');
const [old,target,dir]=process.argv.slice(2);
const qa=path.resolve("qa/PageFerry-Plate.html");
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 const c=await browser.newContext({offline:true,locale:"zh-CN"});
 const page=await c.newPage(),reject=[];
 page.on("console",m=>{if(m.type()==="log")console.log("browser",m.text().slice(0,118))});
 page.on('pageerror',e=>{reject.push(e.name);console.log(e.message.slice(0,134))});
 c.on('request',r=>{if(/^https?:/i.test(r.url()))reject.push('network')});
 await page.goto(pathToFileURL(qa).href);
 await page.waitForFunction(()=>!!window.testing?.zSource);
 const input=[old,target].map(x=>fs.readFileSync(x));
 const sample=await page.evaluate(async([a,b])=>{
    const {zSource,zNamed,zPayload,asPDF,compareFiles,writeCopy,zOption}=testing;
    const check=(test)=>{if(!test)throw Error('metadata isolation')};
    const meta=(author,tags)=>zSource({pfZAuthor:author,pfZTags:tags});
    const info={type:"Highlight",author:"General",zSource:meta("Other",'["读书会","opinion"]')};
    check(zPayload(info).hidden&&zPayload(info).author==="Other");
    check(zPayload({...info,zSource:meta(null,null)}).author==="General");
    check(zPayload({...info,zSource:meta("",null)}).author==="");
    check(!zPayload({...info,type:"Ink"},"1234")&&zNamed("Zotero-ABCD5678")&&!zNamed("Zotero-ABCD5678!"));
    for(const test of ['{"n":1}','[9]','[null]','[true]','["a",{}]','["a",]','["\\u0000"]','["\\uD850"]',JSON.stringify(['A'.repeat(513)]),JSON.stringify(Array(257).fill(''))]){
      check(meta(null,test).bad&&!meta(null,test).tags.length);
    }
    check(!meta(null,'["正常🍏"]').bad&&meta("a".repeat(2049),null).bad);
    await testing.plateCore();const state=await compareFiles(asPDF(a,"v1.pdf"),asPDF(b,"v2.pdf"));
    const to64=u=>{let res="";for(let i=0;i<u.length;i+=20480)res+=String.fromCharCode(...u.subarray(i,i+20480));return btoa(res)};
    try{
      const rows=state.rows,kept=rows.filter(r=>r.batch&&!r.action&&!r.manual&&r.status==="same"&&r.chosen===0&&r.choices[0]?.exact);
      const opt=zOption(kept,state.a,state.b);
      if(opt.includes('<script')||opt.includes('<svg')||opt.includes('onerror='))throw Error("content appeared in consent label");
      const desc={rows:rows.length,ready:kept.length,option:!!opt,status:{}};
      for(const row of rows){
         const key=row.type+'/'+row.status+'/'+row.reason;
         desc.status[key]=(desc.status[key]||0)+1;
      }
      if(state.b.signed||state.b.outputUnavailable)throw Error('restricted');
      const copies={};
      for(const r of kept){r.byRule=true;r.action="keep"}
      if(kept.length)for(const flag of [false,true]){
        const id=flag?'zotero':'standard';
        try{copies[id]=to64(await writeCopy(state,undefined,flag))}catch(e){
           console.log(e.message);desc[id+'Failure']=e.name;
        }
      }
      return {desc,copies};
    }finally{await state.a.destroy();await state.b.destroy()}
 },input.map(x=>x.toString('base64')));
 assert.deepEqual(reject,[]);
 fs.mkdirSync(dir,{recursive:true});
 const record={...sample.desc,app:hash(fs.readFileSync(qa)),inputs:input.map(hash),output:{}};
 for(const [name,encoded] of Object.entries(sample.copies)){
    const data=Buffer.from(encoded,'base64');
    fs.writeFileSync(path.join(dir,name+'.pdf'),data,{flag:"wx"});
    record.output[name]=hash(data);
 }
 fs.writeFileSync(path.join(dir,'browser.json'),JSON.stringify(record),{flag:'wx'});
 console.log(sample.desc);
}finally{await browser.close()}
