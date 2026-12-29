// Produce a separate offline testing tool from the exact release bits.
// The matcher receives ordinary PDFs. Scoring metadata never enters it.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL("../../",import.meta.url));
const preview=process.argv.includes("--preview");
const get=name=>fs.readFileSync(path.join(root,name),"utf8").replace(/\r\n/g,"\n");
const pages=process.argv.includes("--pages");
const annual=process.argv.includes("--annual");
const proof=pages||annual||process.argv.includes("--proof");
const version=pages?"续页校对版":annual?"批注校对版":proof?"双栏校对版":"重页复核版";
const app=get(pages?"dist/PageFerry-Pages.html":annual?"dist/PageFerry-Annual.html":proof?"dist/PageFerry-Proof.html":"dist/PageFerry-Guard.html");
const hex=createHash("sha256").update(app).digest("hex");
if(hex!==(pages?"03522ea6ed20fd1e1e777d81e5736466892f126e7f304e6df9fc3fd01e8335e2":annual?"3db876da530c6e1e2a0ab1634614e94e7784f1f7268af187df9b156204b54f39":proof?"19902ef5514ac29625e080aa474df152d08d10271e561e008a0d9be6c4f2375e":"539d98a5ed0e44a4574accc84bd3f248ad8bf297ae0550a859da23cc11a89b90"))throw Error("Release mismatch");
const start=app.indexOf("const DATA = {");
const marker=get("web/app.js").trimStart().split("\n")[0];
const end=app.indexOf(marker,start);
if(start<0||end<=start||end!==app.lastIndexOf(marker))throw Error("Application boundary changed");
const engine=app.slice(start,end);
if(pages&&(!engine.includes("function carryDecision(")||!engine.includes("function carryEdge(")))throw Error("Missing section reader");
if(annual&&!pages&&createHash("sha256").update(engine).digest("hex")!=="93179a069fd4a9d53842ca45b3d4fed9a902bcee957932b4d4ccb7f3238506a1")throw Error("Annual engine mismatch");
const guard=get("web/guard.js").trim();
const checks=proof?[...guard.split(/(?=function reprintNumber\()/u),"function typeTitleLines(","async function raisedReference("]:[guard];
if(engine.includes("window.testing=")||!checks.every(key=>engine.includes(key.trim()))||!engine.includes("function compareFiles("))throw Error("Engine boundary changed");
const local=(n)=>get("tools/trybook/"+n);
let logic=["marks","score","desk"].map(n=>local(n+".js")).join("\n");
// Compose an independent spatial audit. Preserve the original Check release.
function one(a,b){
 const i=logic.indexOf(a);
 if(i<0||i!==logic.lastIndexOf(a))throw Error("Expected a single hook "+a.slice(0,120));
 logic=logic.slice(0,i)+b+logic.slice(i+a.length);
}
one(' ["raster","转图片"', ' ["inset","缩版","纸张不变，正文缩到六分之五","把原页完整放到纸张中央。检查新版中的批注是否跟着移动和缩小。"],\n ["raster","转图片"');
one("async function exercise(",""+local("reduce.js")+"\nasync function exercise(");
one(' const book=mode==="raster"?await printSheets',
 ' const smaller=mode==="inset"?await reducePaper(study,note,signal):null;\n const book=smaller?smaller.volume:mode==="raster"?await printSheets');
one('return {mode,layout,bytes,indices,scores:', 'return {mode,layout,bytes,indices,spec:smaller?.spec,scores:');
one('for(const m of study.rows){\n   if(!oldIndex', 'for(const original of study.rows){\n   const m=projectRow(work,original);\n   if(!oldIndex');
one('try{centres=glyphCentres(await pg.getTextContent({disableNormalization:true}))}', 'try{centres=glyphCentres(await pg.getTextContent({disableNormalization:true}));const f=work.spec?.[p];if(f)centres=centres.map(([x,y])=>[x*f.s+f.x,y*f.s+f.y])}');
one('results[m.index]={m,targets:', 'results[m.index]={m:study.rows[m.index],targets:');
one('targets.length===1?m:null', 'targets.length===1?projectRow(current,m):null');
one('return mark.type==="Text"?"便签锚点":"原坐标";', 'return mark.type==="Text"?"便签锚点":"预期坐标";');
if(/<\/script/i.test(logic+engine))throw Error("Script boundary");
const head=app.match(/<meta http-equiv="Content-Security-Policy".*/)?.[0];
if(!head||!head.includes("connect-src blob:"))throw Error("Missing network restriction");
const out=local("page.html").replace("五种情况","六种情况").replace("插页、调序或删页","缩版、插页、调序或删页").replace("只测换页时的位置","只测换页或缩版时的位置").replace("@HEAD@",()=>head).replaceAll("@VERSION@",version)
  .replace("@SOURCE@",hex).replace("@CSS@",()=>local("print.css")+"\n@media(max-width:490px){nav{flex-wrap:wrap}nav button{flex:1 0 33.3%}}")
  .replace("@ENGINE@",()=>engine).replace("@LOGIC@",()=>logic);
const filename=path.join(root,preview?"qa/trybook":"dist",pages?"PageFerry-Test.html":annual?"PageFerry-Lab.html":proof?"PageFerry-Practice.html":"PageFerry-Verify.html");
fs.mkdirSync(path.dirname(filename),{recursive:true});
fs.writeFileSync(filename,out,"utf8");
console.log(path.basename(filename),version,Buffer.byteLength(out),createHash("sha256").update(out).digest("hex"));
