// Independent browser runs on synthetic material only. No network.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=path.resolve(process.argv[2]||"qa/reader-study");
const hash=b=>createHash('sha256').update(b).digest('hex');
const image=fs.readFileSync('qa/PageFerry-Reader.html');
const plan=fs.readFileSync(path.join(root,"plan.json")),spec=JSON.parse(plan);
const save=(name,bytes)=>{
 const p=path.join(root,name);
 if(fs.existsSync(p))assert.equal(hash(fs.readFileSync(p)),hash(bytes));
 else fs.writeFileSync(p,bytes,{flag:"wx"});
 return hash(bytes);
};
assert.equal(hash(image),spec.images.qa);
assert(!fs.existsSync(path.join(root,"run.json")));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const rejects=[];
try{
 const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
 ctx.on("request",r=>{if(/^https?:/i.test(r.url()))rejects.push("network")});
 const page=await ctx.newPage();
 page.on("pageerror",e=>{rejects.push(e.name);console.log("page error",e.message.slice(0,128))});
 await page.goto(pathToFileURL(path.resolve("qa/PageFerry-Reader.html")).href);
 await page.waitForFunction(()=>!!window.testing?.letterHint);
 fs.mkdirSync(path.join(root,"out"),{recursive:true});
 const rows={};
 const samples=[["sumbit","submit"],["16.05%","16.50%"],["130","180"],["60","90"],["×","+"],["第十五天","第十六天"],["<svg>","<svg!>"],["éab","éba"],["A👨‍👩‍👧‍👦x","A🍊x"],["not","note"],["Café","Café"],["x=y","x=y"]];
 const cues=await page.evaluate(q=>q.map(([before,after])=>{
     const d={before,after};
     const texts=["before","after"].map(k=>{
        const b=document.createElement("div");
        b.innerHTML=testing.markLetters(d,k);
        if(b.textContent!==d[k]||b.querySelector("*:not(mark)"))throw Error("changed source or markup");
        return b.querySelector("mark")?.textContent||"";
     });
     return {texts,cue:testing.letterHint(d)};
 }),samples);
 assert.deepEqual(cues[0].texts,["mb","bm"]);
 assert.deepEqual(cues[1].texts,["05","50"]);
 assert.deepEqual(cues[2].texts,["3","8"]);
 assert.deepEqual(cues[5].texts,["五","六"]);
 assert.match(cues[0].cue,/顺序/);
 assert.deepEqual(cues[8].texts,["👨‍👩‍👧‍👦","🍊"]);
 for(const [key,c]of Object.entries(spec.pairs)){
   const data=["before","target"].map((v,i)=>{
      const file=fs.readFileSync(path.join(root,"input",key+"-"+v+".pdf"));
      assert.equal(hash(file),c.source[i]);return file.toString("base64");
   });
   let pdf=null,bits=[],error=null,sidecar=null,edits=null;
   try{
      const res=await page.evaluate(async([a,b,kind])=>{
         if(kind!=="flag"){
             const t=await testing.align([a,b,true,false]);
             return {pdf:t.pdf,bits:t.out.map(m=>[m.type,m.status,m.reason])};
         }
         const {asPDF,compareFiles,writeCopy,writeXFDF}=testing;
         const state=await compareFiles(asPDF(a,"v1.pdf"),asPDF(b,"v2.pdf"));
         try{
            const bits=state.rows.map(m=>[m.type,m.status,m.reason]);
            if(state.rows.length!==1)throw Error("Unexpected number of roots");
            const r=state.rows[0];
            if(!r.batch||r.chosen!==0||r.status!=="same")return {bits};
            r.action="keep";
            const bytes=await writeCopy(state);
            const pdf=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join(""));
            let sidecar=null,edits=null;
            try{sidecar=(await writeXFDF(state)).result}catch(e){if(!r.readerLocked)throw e}
            if(r.readerLocked){
              edits={};
              const attempt=async()=>{try{await writeCopy(state);return false}catch{return true}};
              const old=r.body;
              r.body+=".";edits.content=await attempt();r.body=old;
              r.manual=true;edits.manual=await attempt();r.manual=false;
            }
            return {pdf,bits,sidecar,edits};
         }finally{await state.a.destroy();await state.b.destroy()}
      },[...data,c.group]);
      bits=res.bits;edits=res.edits??null;
      if(res.pdf)pdf=save(path.join("out",key+".pdf"),Buffer.from(res.pdf,"base64"));
      if(res.sidecar)sidecar=save(path.join("out",key+".xfdf"),Buffer.from(res.sidecar));
   }catch(e){error=e.name;console.log("check",key,e.message.split("\n")[0].slice(0,110))}
   rows[key]={pdf,sidecar,error,bits,edits};
   if(Object.keys(rows).length%24===0)console.log("reader",Object.keys(rows).length);
 }
 await ctx.close();
 assert.deepEqual(rejects,[]);
 const info={plan:hash(plan),image:hash(image),version:browser.version(),rows,cues:cues.length};
 console.log(save("run.json",Buffer.from(JSON.stringify(info)+"\n")));
}finally{await browser.close()}
