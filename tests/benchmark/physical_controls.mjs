// Independent browser runs on synthetic material only. No network.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const [folder,from,to]=process.argv.slice(2);
const plan=fs.readFileSync(path.join(folder,'conditions.json'));
const spec=JSON.parse(plan);
const hash=b=>createHash('sha256').update(b).digest('hex');
const write=(p,content)=>{
 if(fs.existsSync(p))assert.equal(hash(fs.readFileSync(p)),hash(content),path.basename(p));
 else fs.writeFileSync(p,content,{flag:'wx'});
};
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||'chrome'});
try{
  for(const [tag,file]of [['base',from],['form',to]]){
   const image=hash(fs.readFileSync(file));
   assert.equal(image,spec.image[tag]);
   const records={conditions:hash(plan),image,version:browser.version(),rows:{}};
   const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1216,height:900}});
   const errors=[];
   ctx.on('request',r=>{if(/^https?:/u.test(r.url()))errors.push('network')});
   const page=await ctx.newPage();
   page.on('pageerror',e=>errors.push(e.name));
   await page.goto(pathToFileURL(path.resolve(file)).href);
   await page.waitForFunction(()=>!!window.testing?.align);
   fs.mkdirSync(path.join(folder,tag),{recursive:true});
   for(const [key,rec]of Object.entries(spec.pairs)){
      const data=['before','target'].map((n,i)=>{
         const b=fs.readFileSync(path.join(folder,'input',key+'-'+n+'.pdf'));
         assert.equal(hash(b),rec.source[i]);
         return b.toString('base64');
      });
      let bits=[],pdf=null,error=null;
      try{
        const z=await page.evaluate(args=>window.testing.align([...args,true,false]),data);
        bits=z.out.map(a=>[a.type,a.status,a.reason||'']);
        pdf=z.pdf;
      }catch(e){
        error=e.name;
        console.log('browser',tag,key,e.message.split('\n')[0].substring(0,85));
      }
      if(pdf){
         const b=Buffer.from(pdf,'base64');
         write(path.join(folder,tag,key+'.pdf'),b);
         pdf=hash(b);
      }
      records.rows[key]={bits,pdf,error};
      if(Object.keys(records.rows).length%16===0)console.log('pairs',tag,Object.keys(records.rows).length);
   }
   await ctx.close();
   assert.deepEqual(errors,[]);
   write(path.join(folder,tag+'.json'),Buffer.from(JSON.stringify(records)+'\n'));
  }
}finally{await browser.close()}
