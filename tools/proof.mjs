// Rebuild a stricter reader from the registered Letters version.
// Only narrow two entry points. Preserve all original observations.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath}from "node:url";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
for(const [dir,ref]of [["dist","e9a32658cae2c9d3f003a787e86f918298786c2eafc8df4f1de1762af46ce9c1"],["qa","50b720eb6c3f7aef528d48f7ce8f2168147e91ca7bfc86ff024c9f31b8bf1e5e"]]){
 const target=path.join(root,dir,"PageFerry-Proof.html");
 let s=fs.readFileSync(path.join(root,dir,"PageFerry-Letters.html"),"utf8");
 assert.equal(sha(s),ref);
 function replace(old,now){
   assert(s.indexOf(old)>=0&&s.indexOf(old)===s.lastIndexOf(old));
   s=s.replace(old,()=>now);
 }
 // The first changed line might already have been acknowledged as a
 // running header. Require the same full three-line evidence even when
 // the only remaining flag is a typographical one in the body.
 const first=s.indexOf('  const p=a.pages[x.page],q=b.pages[y.page];\n  for(let k=0;k<3;k++){',s.indexOf('async function typeHeading('));
 const end=s.indexOf('  return normalType(api,normalizeSpaces(clipText(a,x))',first);
 assert(first>0&&end>first&&end-first<540);
 const helper='function typeTitleLines(api,a,x,b,y){\n'+s.slice(first,end)+'  return true;\n}\n';
 const begin='async function typeHeading(a,row,b,y,pair){';
 replace(s.slice(first,end),'  if(!typeTitleLines(api,a,x,b,y))return false;\n');
 replace(begin,helper+begin);
 replace('return api.typeLigatures(left,right)&&typeContext(api,a,x,b,y);',
    'return api.typeLigatures(left,right)&&typeTitleLines(api,a,x,b,y)&&typeContext(api,a,x,b,y);');
 replace('clean(describe(pg,s.start-135,s.start)),clean(describe(pg,s.end,s.end+135))',
    'clean(describe(pg,Math.max(0,s.start-135),s.start)),clean(describe(pg,s.end,Math.min(pg.text.length,s.end+135)))');
 if(dir==='qa'){
   replace('window.testing={typeChecks,','window.testing={typeTitleLines,typeChecks,');
 }else{
   assert(!s.includes('window.testing'));
   replace("页渡 · 文字校对版","页渡 · 双栏校对版");
   replace("<span>文字校对版</span>","<span>双栏校对版</span>");
   replace("印刷连字和分开的英文字母对应，选区和前后文可以核对。","印刷连字对应普通英文字母。页面开头三行、选区和前后文已核对。");
 }
 assert(fs.realpathSync(path.dirname(target))===path.dirname(target));
 if(fs.existsSync(target))assert(!fs.lstatSync(target).isSymbolicLink()&&fs.lstatSync(target).isFile()&&fs.readFileSync(target,"utf8")===s);
 else fs.writeFileSync(target,s,{flag:"wx"});
 console.log(dir,sha(s));
}
