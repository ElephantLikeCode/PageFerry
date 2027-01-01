import fs from 'node:fs';import path from 'node:path';import{createRequire}from'node:module';import{fileURLToPath,pathToFileURL}from'node:url';import assert from'node:assert/strict';
import {tidePaper}from'./folio-quantity-paper.mjs';
const require=createRequire(path.resolve('package.json')),{chromium}=require("playwright"),{PDFDocument,PDFName}=require("pdf-lib");
const q=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),[html,out]=process.argv.slice(2),url=pathToFileURL(path.resolve(q,'dist',html+'.html')).href;
assert(/^[A-Za-z0-9-]{1,52}$/.test(out)&&/^[A-Za-z0-9-]{1,48}$/.test(html));
const save=path.resolve(q,'qa',out);assert(!fs.existsSync(save));fs.mkdirSync(save,{recursive:true});
const original=async kind=>{
 const book=await PDFDocument.load(await tidePaper(false,kind),{updateMetadata:false}),[a,b]=book.getPages();
 for(const ref of a.node.Annots().asArray())book.context.delete(ref);
 a.node.delete(PDFName.of('Annots'));book.context.delete(b.node.Annots().get(2));b.node.Annots().remove(2);
 b.node.Annots().remove(1);
 return Buffer.from(await book.save({useObjectStreams:false}))
}
const pairs=[["12.6 km","14.8 km"],["12.60 mm","12.80 mm"],["-12.6 m","-14.8 m"],["98.1%","98.5%"],["0.03 km","0.003 km"],["1,284 km","1,584 km"],["1.2e-3 km","1.2e-4 km"],["4 mm","-4 mm"],["2019","2021"],["10 km","100 km"],["12.6 km","14.8 m"],["-4 mm","4 mm"],["12.6 km","12.6 m"],["3.2 mm","5.2 mm"],["10-12 km","10-14 km"],["24 h","48 h"]];
import {createHash}from'node:crypto';
const hash=b=>createHash("sha256").update(b).digest("hex"),digest=f=>hash(fs.readFileSync(f));
const reader=digest(fileURLToPath(url));
const expected=[["12.6","14.8"],
["12.60","12.80"],
["-12.6","-14.8"],
["98.1%","98.5%"],
["0.03","0.003"],
["1,284","1,584"],
["1.2e-3","1.2e-4"],
["4","-4"],
["2019","2021"],
["10","100"],
["12.6 km","14.8 m"],
["-4","4"],
["12.6 km","12.6 m"],
["3.2","5.2"],
["10-12","10-14"],
["24","48"]];
const b=await chromium.launch({channel:'chrome',headless:true});
const result=[],p=await b.newPage({offline:true,locale:'zh-CN',viewport:{width:1280,height:800}});
p.setDefaultTimeout(50000);const errors=[];
p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')});p.on('pageerror',e=>errors.push(e.message));
const $=id=>p.locator('#'+id);
try{
 for(const [idx,pair]of pairs.entries()){
  for(const place of ['all','side',...([0,3,4,10,13].includes(idx)?['value']:[])]){
   const kind=[...pair,place],width=[390,1280,320,768][(idx*3+result.length)%4];
   await p.setViewportSize({width,height:844});await p.goto(url);let target;
   for(const fresh of [false,true]){
     const buffer=fresh?await tidePaper(true,kind):await original(kind);
     if(fresh)target=buffer;
     await $(fresh?'fileB':'fileA').setInputFiles({name:fresh?'修改稿.pdf':'原稿.pdf',mimeType:'application/pdf',buffer});
   }
   assert(!await $('autoSafe').isChecked());await $('start').click();
   await p.waitForFunction(()=>document.getElementById('total')?.textContent.trim()==='1'&&document.querySelector('#focus .readLabel'));
   await p.waitForTimeout(90);
   const rec=await p.evaluate(()=>{
    const f=document.getElementById('focus'),txt=sel=>f.querySelector(sel)?.textContent,all=sel=>Array.from(f.querySelectorAll(sel),e=>e.textContent);
    return {headline:txt('.readLabel h2'),notice:txt('.changedNumber,.changedCue'),tip:txt('.explain p'),ink:all('.excerpt u'),mark:all('.excerpt mark'),html:all('.excerpt'),overflow:f.scrollWidth-f.clientWidth,notes:txt('.noteMain p')};
   });
   assert.equal(rec.notes,"数字要抄到附表里。");assert(rec.overflow<=1);assert(!errors.length);
   const id=idx+'-'+place,entry={id,idx,width,kind,...rec};
   if(idx===10&&place==='value'){
     // Unit and number both changed, and only a partial range selected.
     assert.equal(rec.headline,"未找到位置");assert.deepEqual(rec.ink,[]);
     assert.equal(await p.locator('#keep:enabled').count(),0);
   }else{
     const selection=pair.map(t=>place==="all"?t:place==="side"?"the coast":t.split(" ")[0]);
     assert.deepEqual(rec.ink,selection);
     assert.deepEqual(rec.mark,expected[idx]);
     assert.equal(rec.notice,expected[idx].join(" → "));
     if(place==="side"){
       assert.match(rec.headline,/高亮没变/);assert.match(rec.tip,/不在黄色范围内/);
     }else{
       assert.match(rec.headline,/高亮里的/);assert.match(rec.tip,/旧笔记会附/);
     }
     if([0,3,6,12,14].includes(idx)&&place!=="value")await p.screenshot({path:path.join(save,id+".png")});
     await $('keep').click();
     const done=p.waitForEvent('download');
     await $('exportBtn').click();await $('savePDF').click();
     const dest=path.join(save,id+'.pdf');await(await done).saveAs(dest);await $('again').waitFor();
     fs.writeFileSync(path.join(save,id+'-clean.pdf'),target);
     entry.pdf=digest(dest);entry.target=hash(target);entry.wanted=selection[1];
   }
   result.push(entry);console.log(id,rec.headline,rec.notice||"",entry.wanted||"held");
   fs.writeFileSync(path.join(save,'run.json'),JSON.stringify({reader,html,result},null,2));
   assert.deepEqual(errors,[]);
  }
 }
 assert.equal(result.length,37);
}finally{await b.close()}
