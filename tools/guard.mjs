// Build a separate guarded reader, leaving the registered images unchanged.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
const js=fs.readFileSync(path.join(root,"web/guard.js"),"utf8").replace(/\r\n/g,"\n");
assert(!js.includes("</script"));
for(const [dir,hex]of [["dist","047e5595d71aa1de931c3d4c1677aa97b4d6fe658c530048a31cfc76ac49d38c"],["qa","a49a47da96e4f5b0c026698aee78bc9c0415539e9cdf67039d86aca994d92dae"]]){
 const name=path.join(root,dir,"PageFerry-Guard.html");
 let s=fs.readFileSync(path.join(root,dir,"PageFerry-Plate.html"),"utf8");
 assert.equal(sha(s),hex);
 const one=(a,b)=>{
    let i=s.indexOf(a);
    assert(i>=0&&i===s.lastIndexOf(a),"Expected a single hook for "+a.slice(0,95));
    s=s.slice(0,i)+b+s.slice(i+a.length);
 };
 const marker="async function plateDuplicate(a,i,b,j,signal){";
 one(marker,js+"\n"+marker);
 one('if(j>=0&&!mount&&!scan&&await plateDuplicate(a,i,b,j,signal)){blocked(row,"ink_ambiguous");continue}',
     'const hasReprint=j>=0&&((!mount&&!scan&&await plateDuplicate(a,i,b,j,signal))||await reprintRival(a,i,b,j,signal));');
 one('plans.set(row,j===-2||row.sparse?', 'row.reprintTwin=hasReprint;\n        plans.set(row,j===-2||row.sparse||hasReprint?');
 one('const link=orderLink(row);','const link=row.reprintTwin?\'<small class="small">新版里还有相似的复印页。这里只列出已核对过坐标的页码。请确认这一份，或跳过整组。</small>\':orderLink(row);');
 one("  const contents=async node=>{\n    const obj=get(node,\"Contents\"),items=[];",
     "  let lineJoined=null;\n  const contents=async node=>{\n    const obj=get(node,\"Contents\"),items=[];");
 one("    for(let k=1;k<plain.length;k++){\n      if(physical&&",
     "    const outer=plain.length>=3&&/^[\\t\\n\\r ]*q[\\n\\r][\\t\\n\\r ]*$/u.test(plain[0])&&\n      /^[\\t\\n\\r ]*Q[\\n\\r][\\t\\n\\r ]*$/u.test(plain.at(-1));\n    for(let k=1;k<plain.length;k++){\n      if(outer&&k===1&&/^[\\t\\n\\r ]*q[\\n\\r\\t ]/u.test(plain[1]))continue;\n      if(outer&&k===plain.length-1&&/(?:^|[\\t\\n\\r ])Q[\\n\\r][\\n\\r\\t ]*$/u.test(plain[k-1]))continue;\n      if(physical&&");
 one("    return trim(plain.join(\" \"));\n  };\n  const old=await contents(p.node);",
     "    if(node===p.node&&plain.length>1)lineJoined=trim(plain.join(\"\\n\"));\n    return trim(plain.join(\" \"));\n  };\n  let old=await contents(p.node);");
 one("    if(body===old)break;\n    mountAssert(frames.length",
     "    if(body===old)break;\n    if(lineJoined!==null&&body===lineJoined){\n      mountAssert(binaryGlyphs(lineJoined));\n      old=lineJoined;\n      break;\n    }\n    mountAssert(frames.length");
 one("  const matrix=t=>t.map(overlayNumber);",
     "  const matrix=t=>t.map(reprintNumber);");
 one("      k===name(\"XObject\")||k===name(\"ProcSet\")));",
     "      k===name(\"XObject\")||k===name(\"ProcSet\")||\n      ((k===name(\"Font\")||k===name(\"ExtGState\"))&&resources.lookup(k)instanceof Dict&&\n        resources.lookup(k).keys().length===0)));");
 if(dir==="qa")one('window.testing={plateCore,','window.testing={frameIndex,reprintRival,plateCore,');
 else{
    assert(!s.includes("window.testing"));
    one("页渡 · 复印与排印版","页渡 · 重页复核版");
    one("<span>复印与排印版</span>","<span>重页复核版</span>");
 }
 assert.equal(fs.realpathSync(path.dirname(name)),path.dirname(name));
 if(fs.existsSync(name)){
    assert(!fs.lstatSync(name).isSymbolicLink()&&fs.lstatSync(name).isFile());
    assert(fs.readFileSync(name,"utf8").includes("const reprintSets="));
 }
 fs.writeFileSync(name,s,"utf8");
 console.log(dir,sha(s));
}
