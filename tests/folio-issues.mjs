import fs from 'node:fs';import path from 'node:path';import {createRequire}from'node:module';import{fileURLToPath,pathToFileURL}from'node:url';import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve("package.json"))("playwright");
const q=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
import{createHash}from"node:crypto";
const hash=b=>createHash("sha256").update(b).digest("hex"),sha=f=>hash(fs.readFileSync(f));
const data=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const save=(f,o)=>fs.writeFileSync(f,JSON.stringify(o),{flag:"wx"});

import {chart} from './folio-issue-paper.mjs';
const [html,label,level="0,5"]=process.argv.slice(2);
const file=path.resolve(q,"dist",html+".html"),out=path.resolve(q,"qa",label);
const reader=sha(file);assert(/^[A-Za-z0-9-]{1,55}$/.test(html)&&/^[A-Za-z0-9-]{1,52}$/.test(label));
assert(!fs.existsSync(out),"Choose a new QA folder");fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({channel:"chrome",headless:true});
const report=[];
try{
 const omissions=["same","not","not-after","negation","neg-later","direction","date","swap","erase","outer","role","number","identity","third","footer","order","folio","repeat","echo","existing","line","doi-reference","doi-next","doi-middle","doi-page","doi-conflict","doi-missing","front-doi"];
 for(const [ti,target]of ["map","old map","The observer","carried the old map","map from the outer gate","observer carried the old map from the outer gate to the inner pier","The observer carried the old map from the outer gate to the inner pier."].entries()){
  if(level&&level!=="all"&&!level.split(",").includes(String(ti)))continue;
  for(const test of (level?omissions:["same"])){
   const errors=[],p=await b.newPage({offline:true,locale:'zh-CN',viewport:{width:1320,height:800}});
   p.setDefaultTimeout(24000);
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});p.on('pageerror',e=>errors.push(e.message));
   const $=id=>p.locator('#'+id);
   try{
    await p.goto(pathToFileURL(file).href);
    for(const fresh of [false,true]){
      const pdf=await chart(fresh,test,target);
      await $(fresh?'fileB':'fileA').setInputFiles({name:fresh?'new.pdf':'old.pdf',mimeType:'application/pdf',buffer:pdf});
    }
    assert(!await $('autoSafe').isChecked());await $('autoSafe').check();await $('start').click();await $('work').waitFor();
    await p.waitForFunction(()=>document.getElementById('total')?.textContent.trim()==='1'&&document.querySelector('.deskPage'));
    const n=+await $('trackN').textContent();assert.equal(+await $('total').textContent(),1);
    if(n){
      await $('reviewAuto').click();
      const done=p.waitForEvent('download');
      await $('exportBtn').click();await $('savePDF').click();
      await(await done).saveAs(path.join(out,ti+'-'+test+'.pdf'));await $('again').waitFor();await p.keyboard.press('Escape');
    }
    const reason=(await $('focus').innerText()).split('\n').slice(0,7).join(' ').slice(0,65);
    assert.deepEqual(errors,[]);
    if(["identity","third","footer","folio","order","swap","not","not-after","role","direction","date","outer","erase","repeat","doi-next","doi-middle","doi-page","doi-conflict","doi-missing"].includes(test))assert.equal(n,0,test);
    if(["same","doi-reference","front-doi"].includes(test))assert.equal(n,1);
    report.push({test,ti,n,reason});console.log(ti,test,n,reason);
   }finally{await p.close()}
  }
 }
 save(path.join(out,'run.json'),{reader,report});
}finally{await b.close()}
