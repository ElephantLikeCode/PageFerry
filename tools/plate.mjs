// Optional local reader. Build on the measured Print artifact without changing it.
import {readFileSync as read,writeFileSync as write,existsSync,lstatSync,realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const p=n=>path.join(root,n);
const sha=data=>createHash("sha256").update(data).digest("hex");
const additions=read(p("web/plate.js"),"utf8").replace(/\r\n/g,"\n");
assert(!/<\/script/i.test(additions));
function once(s,needle,body){
  const i=s.indexOf(needle);
  assert(i>=0&&s.lastIndexOf(needle)===i,"Expected exactly one hook for "+needle.slice(0,96));
  return s.slice(0,i)+body+s.slice(i+needle.length);
}
const bytes=read(p("_build/js/release/build/bridge/plate/plate.js"),"utf8").replace(/\r\n/g,"\n");
assert(bytes.includes("isolatedBackground")&&!bytes.includes("</script"));
const pack=gzipSync(bytes,{level:9}).toString("base64");
for(const [dir,original] of [["dist","008461ee1006bcbb0892c2763b25f9eec36057f3b4f32d2945f1351d8793441c"],["qa","83947b0767be7572ae82da0e708eda3a0ffabea1c524f86624e7ee207b63a608"]]){
  const qa=dir==="qa",raw=read(p(dir+"/PageFerry-Print.html"));
  assert.equal(sha(raw),original);
  let source=raw.toString("utf8");
  const patch=(a,b)=>{source=once(source,a,b)};
  patch('"module":"','"plate":"'+pack+'","module":"');
  const hook="function printSize(da,scale){";
  patch(hook,additions+"\n"+hook);
  patch("  if(j<0||cache.size>=60)return;",
    "  if(cache.size>=60)return;\n  if(j<0){\n    const task=plateOwner(a,i,b,signal).catch(()=>{signal?.throwIfAborted();return null});\n    cache.set(i,task);\n    return task;\n  }");
  patch("async function mountProgram(a,i,b,j,signal,drawing=false,physical=false){",
        "async function mountProgram(a,i,b,j,signal,drawing=false,physical=false,plate=null){");
  patch("  const result=JSON.parse(a.core.mountedSheet(new Float64Array([p.w,p.h,q.w,q.h]),",
    "  const result=plate?await plateGeometry(a,i,b,j,plate,new Float64Array([p.w,p.h,q.w,q.h]),new Float64Array(frames),old):JSON.parse(a.core.mountedSheet(new Float64Array([p.w,p.h,q.w,q.h]),");
  patch("  return {matrix:result,shapes,old,src,spelling,root:p.node.Resources()};",
    "  return {matrix:result,shapes,old,src,spelling,root:p.node.Resources(),retained:plate?.retained};");
  patch('      if(row.changedHeading){\n        row.reason=fact.reason="heading_change";',
    '      if(row.changedHeading&&await preservedHeading(a,row,b,target,signal)){\n        row.changedHeading=null;\n        row.reason=fact.reason="scaled_markup";\n      }\n      if(row.changedHeading){\n        row.reason=fact.reason="heading_change";');
  patch("      if(j===-1&&!mount&&!scan)j=await settled(i);",
    '      if(j===-1&&!mount&&!scan)j=await settled(i);\n      if(j>=0&&!mount&&!scan&&await plateDuplicate(a,i,b,j,signal)){blocked(row,"ink_ambiguous");continue}');
  patch('!pen.shape.CL&&pen.shape.IT!=="FreeTextCallout"','implicitLeader(p,pen)&&pen.shape.IT!=="FreeTextCallout"');
  patch('  if(shape.L)shape.L=move(shape.L);','  if(shape.CL&&boxAllowed)shape.CL=move(shape.CL);\n  if(shape.L)shape.L=move(shape.L);');
  patch('if(mount&&row.type==="FreeText")data=printBox((await engine()).lib,a.core,a.pages[i],b.pages[j],data,mount);',
    'if(mount&&row.type==="FreeText"){\n            try{data=printBox((await engine()).lib,a.core,a.pages[i],b.pages[j],data,mount)}\n            catch(err){\n              signal?.throwIfAborted();\n              if(!mount.verified||row.strokes.some(t=>t.replyTo||t.replies?.length||t.readerPolicy?.hold||t.readerPolicy?.locked))throw err;\n              refused.push(pen);continue;\n            }\n          }');
  // A scan search assumes unchanged paper dimensions. A separate
  // exact clipped plate may be known even when that search abstains.
  patch('      if(scan===false)continue;', '      if(scan===false){\n        if(pairing[i]!==-1||a.pages[i].text||a.pages[i].raw)continue;\n        const fitted=await sheetRoute(a,i,b,signal);\n        if(!fitted?.verified||!fitted.background||!fitted.matrix)continue;\n      }');
  if(qa){
    patch('window.testing={printSize,','window.testing={plateCore,plateOwner,platePhoto,plateGeometry,printSize,');
  }else{
    assert(!source.includes('window.testing'));
    patch("页渡 · 排印版","页渡 · 复印与排印版");
    patch("<span>排印版</span>","<span>复印与排印版</span>");
  }
  const out=p(dir+"/PageFerry-Plate.html");
  assert.equal(realpathSync(path.dirname(out)),path.dirname(out));
  if(existsSync(out)){
    assert(lstatSync(out).isFile()&&!lstatSync(out).isSymbolicLink());
    assert(read(out,"utf8").includes("function plateOwner("));
  }
  write(out,source);
  console.log(dir,sha(source));
}
