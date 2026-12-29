// Produce a separate offline testing tool from the exact release bits.
// The matcher receives ordinary PDFs. Scoring metadata never enters it.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL("../../",import.meta.url));
const preview=process.argv.includes("--preview");
const get=name=>fs.readFileSync(path.join(root,name),"utf8").replace(/\r\n/g,"\n");
const input=preview&&process.argv.includes("--candidate")?"local/arc99/":"";
const {version}=JSON.parse(get(input+"package.json"));
const app=get(input+"dist/PageFerry.html");
const hex=createHash("sha256").update(app).digest("hex");
if(!preview&&JSON.parse(get("tests/benchmark/editions.json")).layers[version].standalone!==hex)throw Error("Release mismatch");
const start=app.indexOf("const DATA = {");
const end=app.indexOf(get(input+"web/app.js").trimStart().split("\n")[0],start);
if(start<0||end<start||!app.slice(end).startsWith(get(input+"web/app.js").replace("@RELEASE@",version)))throw Error("Review entry point changed");
const engine=app.slice(start,end);
for(const file of ["reader","writer","ink","typed","printed","ownership","automatic","review"]){
   if(!engine.includes(get(input+"web/"+file+".js").replace("@RELEASE@",version)))throw Error(file);
}
if(engine.includes("window.testing="))throw Error("Test hooks in release");
const local=(n)=>get("tools/trybook/"+n);
const logic=["marks","score","desk"].map(n=>local(n+".js")).join("\n");
if(/<\/script/i.test(logic+engine))throw Error("Script boundary");
const head=app.match(/<meta http-equiv="Content-Security-Policy".*/)?.[0];
if(!head||!head.includes("connect-src blob:"))throw Error("Missing network restriction");
const out=local("page.html").replace("@HEAD@",()=>head).replaceAll("@VERSION@",version)
  .replace("@SOURCE@",hex).replace("@CSS@",()=>local("print.css"))
  .replace("@ENGINE@",()=>engine).replace("@LOGIC@",()=>logic);
const filename=path.join(root,preview?"qa/trybook/PageFerry-Check.html":"dist/PageFerry-Check.html");
fs.mkdirSync(path.dirname(filename),{recursive:true});
fs.writeFileSync(filename,out,"utf8");
console.log(path.basename(filename),version,Buffer.byteLength(out),createHash("sha256").update(out).digest("hex"));
