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
for(const [route,width,height,select] of [['#study',1430,900,'plain'],['#margin',390,844,'full'],['#study',1280,720,'second'],['#margin',360,740,'first']]){
 const mobile=width<600,errors=[],network=[];
 const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width,height},hasTouch:mobile,isMobile:mobile});p.setDefaultTimeout(10000);
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});p.on('request',r=>{if(/^https?:/.test(r.url()))network.push('not-local')});
 const $=id=>p.locator('#'+id), count=async n=>assert.equal(Number(await $('trackN').innerText()),n);
 const check=async ix=>{
   assert.equal(+await $('total').textContent(),2);
   assert.match(await $('counter').textContent(),new RegExp('^'+ix+'\\s*/\\s*2'));
   assert.equal(await p.locator('.editionDesk .selectedText, .editionDesk.selectedText').count(),1);
   assert.match(await p.locator('.noteName').innerText(),/旧稿笔记/);
   assert.match(await p.locator('.noteName').innerText(),/澜/);
   assert.match(await p.locator('.noteMain p').innerText(),ix===1?/引用前/:/结论/);
   assert.equal(await p.locator('.old .excerpt u').innerText(),ix===1?'median error':'significant after adjustment');
   const sizes=await p.evaluate(()=>{let e=document.querySelector('#focus');return[document.documentElement.scrollWidth-innerWidth,e.scrollWidth-e.clientWidth,...['#workspace','#decision','.editionDesk','.papers','.readerNotes'].map(s=>{let a=document.querySelector(s);return a.scrollWidth-a.clientWidth})]});
   assert(sizes.every(x=>x<=1),JSON.stringify(sizes));
 };
 const press=async id=>{await $(id).click();await p.waitForTimeout(95)};
 try{
  await p.goto(pathToFileURL(file).href+route);
  await $('work').waitFor({timeout:30000});await check(1);await count(0);
  await press(select==='second'?'skip':'keep');await check(2);
  await count(select==='second'?0:1);
  const moved=select==='full'||select==='second';
  if(moved)await p.locator('[data-alt="1"]').click();
  const word=async()=>await p.locator('.new .excerpt u').innerText();
  assert.equal(await word(),(moved?'not ':'')+'significant after adjustment');
  for(const layout of ['pair','margin']){
   await p.locator('[data-layout='+layout+']').click();await check(2);
   assert.equal(await word(),(moved?'not ':'')+'significant after adjustment');await count(select==='second'?0:1);
  }
  await press(select==='first'?'skip':'keep');
  const n=select==='first'||select==='second'?1:2;
  await count(n);await press('undo');await count(n-(select==='first'?0:1));
  assert.equal(await word(),(moved?'not ':'')+'significant after adjustment');
  await press(select==='first'?'skip':'keep');await count(n);
  const done=p.waitForEvent('download',{timeout:40000});
  await press('exportBtn');await press('savePDF');
  const dest=path.join(out,select+'.pdf');await(await done).saveAs(dest);
  await $('again').waitFor();assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  report.push({select,width,height,n,sha:sha(dest),route});console.log(select,n,'ok');
 }catch(e){console.log((await p.locator("body").innerText()).slice(-580));throw e}finally{await p.close()}
}
save(path.join(out,'verified.json'),{report,html,reader:sha(file)});
}finally{await browser.close()}
