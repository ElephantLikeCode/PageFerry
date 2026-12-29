import {pathToFileURL} from "node:url";
import {readFileSync} from "node:fs";
const {analyze}=await import(pathToFileURL(process.argv[2]));
const input=JSON.parse(readFileSync(0,"utf8"));
for(const sheet of [...input.old,...input.new])for(const g of sheet.chars)g.inlineRect=g.rect;
const snapshot=id=>({id,key:"pdf-"+id,annotations:id===1?input.annotations:[],itemFingerprint:String(id),file:{path:"test",hash:input.input_sha256[id-1],size:1,modified:1}});
const adapter={pair:async()=>[snapshot(1),snapshot(2)],snapshot:async id=>snapshot(id),pages:async id=>id===1?input.old:input.new,yield:async()=>{}};
const res=await analyze(adapter,1,2,new AbortController().signal,()=>{});
const rows=res.proposals.map(p=>({key:p.source.key,n:p.candidates.length,status:p.status,reason:p.reason,
 recommended:p.candidates.find(c=>c.id===p.recommendedID)?.position??null,
 positions:p.candidates.map(c=>c.position)}));
process.stdout.write(JSON.stringify(rows));
