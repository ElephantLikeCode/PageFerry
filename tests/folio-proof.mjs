import fs from 'node:fs';import path from 'node:path';import {createRequire}from'node:module';import{fileURLToPath,pathToFileURL}from'node:url';import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const q=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
import{createHash}from"node:crypto";
const hash=b=>createHash("sha256").update(b).digest("hex"),sha=f=>hash(fs.readFileSync(f));
const data=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const save=(f,o)=>fs.writeFileSync(f,JSON.stringify(o),{flag:"wx"});
const [html,label]=process.argv.slice(2);
const file=path.resolve(q,"dist",html+".html"),out=path.resolve(q,'qa',label);
assert(/^[A-Za-z0-9-]{1,55}$/.test(html)&&/^[A-Za-z0-9-]{1,52}$/.test(label));
assert(!fs.existsSync(out),"Choose a new QA folder");fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report=[];
try{

for(const [width,height,select] of [[1440,900,'full'],[390,844,'plain'],[320,568,'second'],[1024,768,'first'],[1280,720,'none'],[820,1180,'onlyPhrase'],[1180,820,'rapid'],[375,812,'release']]){
 const mobile=width<850,errors=[],network=[];
 const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width,height},hasTouch:mobile,isMobile:mobile,colorScheme:mobile?"dark":"light",forcedColors:select==='onlyPhrase'?'active':'none'});p.setDefaultTimeout(20000);
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))network.push('unexpected request')});
 const $=id=>p.locator('#'+id), count=async n=>assert.equal(+await $('trackN').textContent(),n);
 const radio=(i,n)=>p.locator('input[name=leaf'+i+'][value="'+n+'"]');
 const wait=async()=>{
   await p.locator('#leafWindow[open] .leafFrame[aria-busy=false]').waitFor({timeout:56000});
   assert.equal(await $("leafPage").getAttribute('width'),'1716');
   assert.equal(await $('leafCut0').getAttribute('width'),'414');
   const overflow=await p.evaluate(()=>['#leafWindow','.leafTop','.leafBoard','.leafAside','.leafSheet','.leafQuote','.leafActions','fieldset','.leafStrip','.leafDetail'].flatMap(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[s,e.scrollWidth,e.clientWidth])));
   assert.deepEqual(overflow,[]);
 };
 const ink=async idx=>p.evaluate(i=>{
   const c=document.getElementById('leafCut'+i),s=c.getContext('2d'),data=s.getImageData(0,0,c.width,c.height).data;let a=c.width,b=-1;
   for(let j=0;j<data.length;j+=4)if(data[j]>206&&data[j+1]>149&&data[j+2]<178){a=Math.min(a,(j/4)%c.width);b=Math.max(b,(j/4)%c.width)}
   return b<a?null:[a/3,b/3]
 },idx);
 const first=select==='first'||select==='full'||select==='plain'||select==='rapid';
 const second=select==='full'||select==='plain'||select==='second'||select==='rapid'||select==='onlyPhrase';
 const withNot=select==='full'||select==='second'||select==='rapid',n=+first+(+second);
 try{
   await p.goto(pathToFileURL(file).href+"#leaf");await wait();
   await count(0);assert(!await $('leafDownload').isEnabled());
   assert.equal(await ink(0),null);assert.equal(await ink(1),null);
   assert.equal(await p.locator('#leafWindow input:checked').count(),0);
   if(select==='release'){
     await $('leafOwn').click();await $('paperDemo').waitFor();
     await $('paperDemo').click();await wait();await $('leafClose').click();await $('leafReopen').waitFor({timeout:45000});
     assert(!await $('leafWindow').count());await $('leafReopen').click();await wait();
     await p.keyboard.press('Escape');await $('leafWindow').waitFor({state:'detached'});
     await $('restart').click();await $('paperDemo').click();await wait();
     console.log('round trip, own files and demo');continue;
   }
   if(select==='rapid'){
     await p.evaluate(()=>{for(let k=0;k<3;k++)for(const c of [1,0,-1])document.querySelector('[name=leaf1][value="'+c+'"]').click()});
   }
   await radio(0,first?0:-1).check();
   await radio(1,second?(withNot?1:0):-1).check();await wait();
   await count(n);assert.equal(await $('leafDownload').isEnabled(),n>0);
   const e=await ink(0),u=await ink(1);
   assert.equal(!!e,first);assert.equal(!!u,second);
   if(first)assert(e[0]<4 && e[1]>60 && e[1]<69);
   if(second)assert((withNot?(u[0]<5):(u[0]>17&&u[0]<25)) && u[1]>150&&u[1]<163);
   await $('leafBefore').click();await wait();assert.equal(await $('leafBefore').getAttribute('aria-pressed'),'true');
   const zoom=async old=>{
     await $("leafZoom").click();await $("leafDetails").waitFor();assert(!await p.locator('.leafFrame').isVisible());
     const sizes=await p.locator('#leafDetails canvas').evaluateAll(cs=>cs.map(c=>{
       let lit=0,word=0,edge=0,data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
       for(let j=0;j<data.length;j+=4){
         if(data[j]>206&&data[j+1]>149&&data[j+2]<178)lit++;
         if(data[j]<120&&data[j+1]<120&&data[j+2]<120){
           word++;let x=(j/4)%c.width,y=Math.floor(j/4/c.width);
           if(x<=1||x>=c.width-2||y<=1||y>=c.height-2)edge++;
         }
       }
       return [c.width,c.height,lit>0,word>450,edge,c.getAttribute("aria-label")];
     }));
     assert.equal(sizes.length,2);
     for(const [i,s] of sizes.entries()){
       assert.deepEqual(s.slice(0,5),[810,63,old||(i===0?first:second),true,0]);
       assert(s[5].includes((old||(i===0?first:second))?"标黄":"没有高亮"));
       if(i===1&&withNot&&!old)assert(s[5].includes("not significant"));
     }
     await $("leafZoom").click();await wait();
   };
   await zoom(true);
   await $('leafAfter').click();await wait(); await zoom(false);assert.deepEqual(await ink(0),e);assert.deepEqual(await ink(1),u);
   await $('leafClose').click();await $('leafWindow').waitFor({state:'detached'});
   await count(n);await $('leafReopen').click();await wait();await count(n);
   assert(await radio(0,first?0:-1).isChecked());assert(await radio(1,second?(withNot?1:0):-1).isChecked());
   let digest='';
   if(n){
     const done=p.waitForEvent('download',{timeout:45000});await $('leafDownload').click();
     const dest=path.join(out,select+'.pdf');await(await done).saveAs(dest);digest=sha(dest);
     assert.match(await $('leafCount').innerText(),/已生成/);
     report.push({select,width,height,n,sha:digest});
   }
   await p.keyboard.press("Escape");await $('leafWindow').waitFor({state:'detached'});
   await $('undo').click();await count(+first);
   await $('leafReopen').click();await wait();assert(!await ink(1));
   console.log(width,select,n,e,u,'verified');
 }catch(e){console.log('failed',select,e.message.slice(0,195));await p.screenshot({path:path.join(out,'fail-'+select+'.png')});throw e}
 finally{await p.close();assert.deepEqual(errors,[]);assert.deepEqual(network,[])}
}
save(path.join(out,'verified.json'),{report,html,reader:sha(file)});
}finally{await browser.close()}
