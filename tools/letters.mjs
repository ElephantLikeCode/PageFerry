// Install the optional narrowly-scoped print checks on the Guard artifact.
import {gzipSync} from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
const js=fs.readFileSync(path.join(root,"web/letters.js"),"utf8").replace(/\r\n/g,"\n");
assert(!js.includes("</script"));
for(const [dir,hex]of [["dist","539d98a5ed0e44a4574accc84bd3f248ad8bf297ae0550a859da23cc11a89b90"],["qa","5b618b7a44c789b1d8271acffc0abe9d2c8402f24ad797395299c2c92aab7915"]]){
 const name=path.join(root,dir,"PageFerry-Letters.html");
 let s=fs.readFileSync(path.join(root,dir,"PageFerry-Guard.html"),"utf8");
 assert.equal(sha(s),hex);
 const one=(a,b)=>{
    let i=s.indexOf(a);
    assert(i>=0&&i===s.lastIndexOf(a),"Expected a single hook for "+a.slice(0,95));
    s=s.slice(0,i)+b+s.slice(i+a.length);
 };
 const moduleText=fs.readFileSync(path.join(root,"_build/js/release/build/bridge/letters/letters.js"),"utf8").replace(/\r\n/g,"\n");
 assert(moduleText.includes("typeLigatures")&&!moduleText.includes("</script"));
 one('"module":"','"letters":"'+gzipSync(moduleText,{level:9}).toString('base64')+'","module":"');
 const hook="function reprintNumber(x){";
 one(hook,js+"\n"+hook);
 one('    const top=row.choices[0],target=top?.to;',
    '    await rankByProse(a,row,b);\n    const top=row.choices[0],target=top?.to;');
 const edit='        row.reason=fact.reason="heading_change";';
 one("      if(row.changedHeading){\n"+edit,
     '      if(row.changedHeading&&await typeHeading(a,row,b,target,row.changedHeading)){\n'+
     '        row.reason=fact.reason="letter_heading";row.changedHeading=null;\n'+
     '      }else if(row.changedHeading&&await raisedReference(a,row,b,target,row.changedHeading)){\n'+
     '        row.reason=fact.reason="note_marker";row.changedHeading=null;\n'+
     '      }\n      if(row.changedHeading){\n'+edit);
 const check='    for(const twin of existing.get(target.page)||[]){';
 one(check,'    if(!fact.equivalent&&!fact.uncertain&&fact.exact&&await typeWords(a,row,b,target)){\n'+
    '      fact.equivalent=true;\n'+
    '      if(row.reason!=="letter_heading")row.reason=fact.reason="letter_body";\n'+
    '    }\n'+check);
 if(dir==="qa")one('window.testing={frameIndex,','window.testing={typeChecks,typeWords,typeHeading,raisedReference,rankByProse,frameIndex,');
 else{
   assert(!s.includes("window.testing"));
   one("页渡 · 重页复核版","页渡 · 文字校对版");
   one("<span>重页复核版</span>","<span>文字校对版</span>");
   one('  heading_change:"标题有变化。',[
    '  letter_heading:"英文连字在两版中的编码不同。按普通字母展开后，标题和选区相同，两侧的文字也对得上。",',
    '  letter_body:"印刷连字和分开的英文字母对应，选区和前后文可以核对。",',
    '  note_marker:"论文页首的脚注上标与页底编号同时改变，脚注和页面其余文字一致。",',
    '  nearby_prose:"前后几行都对得上，已将这处原文提到第一位。还有其他候选，请核对上下文。",',
    '  heading_change:"标题有变化。'
   ].join("\n"));
 }
 assert(fs.realpathSync(path.dirname(name))===path.dirname(name));
 if(fs.existsSync(name)){
   assert(!fs.lstatSync(name).isSymbolicLink()&&fs.lstatSync(name).isFile());
   assert(fs.readFileSync(name,"utf8").includes("async function typeChecks("));
 }
 fs.writeFileSync(name,s,"utf8");
 console.log(dir,sha(s));
}
