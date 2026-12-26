import {run,read64} from "./browser.mjs";
import path from "node:path";
import fs from "node:fs";
const audit=process.env.PF_AUDIT;
const args=process.argv.slice(2);
const tags=args.filter(x=>!x.startsWith("-"));
const save=args.includes("--save");
const base=path.join("qa",process.env.PF_RUN||"audit")+"/";
fs.mkdirSync(base,{recursive:true});
const sets=tags.length?tags:fs.readdirSync(path.join(audit,"fixtures")).filter(s=>s.endsWith(".json")).map(s=>s.slice(0,-5));
await run(async page=>{
 let failed=[];
 for(const tag of sets){
  try{
  if(save&&fs.existsSync(base+tag+".pdf"))throw Error("Choose a fresh PF_RUN directory for output verification.");
  const fn=path.join(audit,"fixtures",tag+".json");
  const src=fs.existsSync(fn)?JSON.parse(fs.readFileSync(fn,"utf8")):{old:"fixtures/"+tag+"-old.pdf",new:"fixtures/"+tag+"-new.pdf"};
  const start=performance.now();
  // Only the PDF bytes go to the application. Expectations stay on disk.
  const data=await page.evaluate(input=>window.testing.align(input),[...["old","new"].map(k=>read64(path.resolve(audit,src[k]))),save]);
  const dt=(performance.now()-start)/1000;
  const counts={};
  for(const r of data.out)counts[r.reason]=(counts[r.reason]||0)+1;
  console.log(tag,data.out.length,dt.toFixed(2)+"s",JSON.stringify(counts));
  fs.writeFileSync(base+tag+".json",JSON.stringify(data.out));
  if(data.pdf)fs.writeFileSync(base+tag+".pdf",Buffer.from(data.pdf,"base64"));
  }catch(e){console.error(tag,e.message.slice(0,240));failed.push(tag)}
 }
 if(failed.length)throw Error("Failed sets: "+failed.join(", "));
});
