import fs from 'node:fs';
import {fileURLToPath}from'node:url';
import path from 'node:path';
import {importAnnotations,writeAnnotations}from'./zotero-module/src/pdf/index.js';
import {PDFAssembler}from'./zotero-module/src/pdf/pdfassembler.js';
import {readRawAnnotations}from'./zotero-module/src/pdf/annotations/read.js';
const assets=fileURLToPath(new URL('../../node_modules/pdfjs-dist/',import.meta.url));
async function provider(name){
 if(!/^(?:standard_fonts|cmaps|wasm)\/[A-Za-z0-9._+-]+\.(?:bcmap|pfb|ttf|otf|wasm)$/i.test(name))throw Error('unexpected asset: '+name);
 return new Uint8Array(fs.readFileSync(assets+name));
}
const buf=f=>new Uint8Array(fs.readFileSync(f)).buffer;
const [action,...files]=process.argv.slice(2);
async function check(f,d){
 const reader=new PDFAssembler();
 await reader.init(buf(f),'');
 const raw=await readRawAnnotations(await reader.getPDFStructure(),reader.pdfManager.pdfDocument);
 const arr=await importAnnotations(buf(f),[],'',false,provider);
 const keep=({type,authorName,tags,comment,position,id,text,color})=>({type,authorName,tags,comment,position,id,text,color});
 fs.writeFileSync(d,JSON.stringify({raw:raw.map(keep),items:arr.imported.map(keep)}),{flag:'wx'});
 const z=Object.groupBy(arr.imported,v=>v.type);
 console.log(path.basename(f),raw.length,arr.imported.length,arr.imported.filter(x=>x.authorName).length,arr.imported.filter(x=>x.tags.length).length,Object.entries(z).map(([k,v])=>k+'='+v.length).join(' '));
}
if(action==='make'){
 const p=n=>path.join(files[0],n);
 const list=JSON.parse(fs.readFileSync(p('input.json'),'utf8'));
 const withNotes=await writeAnnotations(buf(p('base.pdf')),list,'',provider);
 fs.writeFileSync(p('old.pdf'),new Uint8Array(withNotes),{flag:'wx'});
 await check(p('old.pdf'),p('old-import.json'));
}else if(action==='check'){
 for(const file of files){
   const dst=file+'.z.json';
   if(!fs.existsSync(dst))await check(file,dst);
 }
}else throw Error('mode');
