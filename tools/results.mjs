import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
const preview=process.argv.includes("--preview");
const source=preview?"local/round05/ledger/preview.json":"docs/review05.json";
const target=preview?"qa/results/demo.html":"dist/PageFerry-results.html";
const read=p=>fs.readFileSync(p,"utf8");
const data=JSON.parse(read(source));
const hash=p=>createHash("sha256").update(fs.readFileSync(p)).digest("hex");
if(data.preview!==preview)throw Error("Cannot publish a preview");
if(!preview){
  const history=JSON.parse(read("tests/benchmark/editions.json")).layers;
  if(data.version!=="0.5.8"||data.sha256.standalone!==history[data.version]?.standalone)throw Error("The study app has changed");
  if(data.release!==JSON.parse(read("package.json")).version||hash("dist/PageFerry.html")!==history[data.release]?.standalone)throw Error("The release has changed");
  if(data.sha256.app066!==history["0.6.6"]?.standalone||data.sha256.pf066!==history["0.6.6"]?.test)throw Error("Check the last paper study");
  for(const code of [68,73,74,75,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99]){
    const rec=history["0."+Math.floor(code/10)+"."+code%10];
    if(rec?.test!==data.sha256["pf0"+code]||rec?.standalone!==data.sha256["app0"+code])throw Error("Unverified build "+code);
  }
  if(data.sha256.app065!==history["0.6.5"]?.standalone)throw Error("The follow-up build has changed");
}
const pix=Object.fromEntries(["cross-a","cross-b","pens"].map(id=>[id,
  "data:image/png;base64,"+fs.readFileSync("docs/v05/"+id+".png").toString("base64")]));
pix.penPaths=JSON.parse(read("docs/v05/hand-lines.json"));
const safe=o=>JSON.stringify(o).replaceAll("<","\\u003c");
const logic=read("tools/results.js")+"\n"+read("tools/observations.js")+"\n"+read("tools/last.js")+"\n"+read("tools/additions.js")+"\n"+read("tools/recent.js")+"\n"+read("tools/field.js")+"\n"+read("tools/manuals.js")+"\n"+read("tools/library.js")+"\n"+read("tools/supplements.js")+"\n"+read("tools/proceedings.js")+"\n"+read("tools/interoperability.js")+"\n"+read("tools/annual_report.js")+"\n"+read("tools/appendix.js");
if(/<\/script/i.test(logic))throw Error("Unescaped script");
let out=read("tools/results.html").replace("@STYLE@",()=>read("tools/results.css"))
  .replace("@DATA@",()=>safe(data)).replace("@IMAGES@",()=>safe(pix)).replace("@LOGIC@",()=>logic);
if(/@(STYLE|DATA|LOGIC|IMAGES)@/.test(out))throw Error("Unfilled template");
if(preview)out=out.replace("<body>",'<body><p id="watermark">内部排版校样 · 数据未齐，不作为测试结论</p>');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,out);
console.log(target,hash(target),Buffer.byteLength(out));
