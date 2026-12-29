// Optional local reader. Build on the signed, measured Zotero artifact without changing it.
import {readFileSync as read,writeFileSync as write,existsSync,lstatSync,realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {gzipSync,gunzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const p=n=>path.join(root,n);
const sha=data=>createHash("sha256").update(data).digest("hex");
const additions=read(p("web/print.js"),"utf8").replace(/\r\n/g,"\n");
assert(!/<\/script/i.test(additions));
function once(s,needle,body){
  const i=s.indexOf(needle);
  assert(i>=0&&s.lastIndexOf(needle)===i,"Expected exactly one hook for "+needle.slice(0,96));
  return s.slice(0,i)+body+s.slice(i+needle.length);
}
for(const [dir,original] of [["dist","fe428949a5d0403dfdc02eac40daa76a1b8ba4ff4cb6735df2d467c34f46e327"],["qa","71106cf3d52533f37627a694f00b0ded4b71c32b17c14c28640edcb0e9eb3b1e"]]){
  const qa=dir==="qa",raw=read(p(dir+"/PageFerry-Zotero.html"));
  assert.equal(sha(raw),original);
  let source=raw.toString("utf8");
  const patch=(a,b)=>{source=once(source,a,b)};
  const packed=source.match(/"worker":"([A-Za-z0-9+/=]+)"/)?.[1];
  let code=gunzipSync(Buffer.from(packed,"base64")).toString("utf8");
  for(const key of ["Key","Tags","AuthorName"]){
    const old="const name='Zotero:"+key+"';if(!dict.has(name))return null;const v=dict.get(name);";
    code=once(code,old,old+"if(v==null)return null;");
  }
  patch(packed,gzipSync(code,{level:7}).toString("base64"));
  const entry="function noteFrom(item,page) {";
  patch(entry,additions+"\n"+entry);
  const definition=read(p("tools/annotation-path.js"),"utf8").replace(/\r\n/g,"\n");
  const native=definition.match(/function annotationPath\(\)\{\n([\s\S]*)\n\}\n$/)?.[1];
  assert(native&& !/<\/script/i.test(native));
  patch("  if(highlights){",native+"  if(highlights){");
  patch('  const rounded=roundedStyle(session.a);','  const rounded=roundedStyle(session.a),sourceStyle=printStyle(session.a);');
  patch('const style=await rounded(r,s,q,alpha);','const style=await sourceStyle(r,s,q,alpha)||await rounded(r,s,q,alpha);');
  patch('AP:{N:style?roundHighlight(ctx,style,alpha):appearance(ctx,q,r.type,rgb,alpha,rect)}','AP:{N:style?.ap?penForm(ctx,style,profiles):style?roundHighlight(ctx,style,alpha):appearance(ctx,q,r.type,rgb,alpha,rect)}');
  patch('writeEditorial(ctx,page,common,r,index,nm,s,check);','const icon=await sourceStyle(r,s,q,r.paper?.alpha??1);\n      writeEditorial(ctx,page,common,r,index,nm,s,check,icon?penForm(ctx,icon,profiles):null);');
  patch('function writeEditorial(ctx,page,common,r,index,nm,s,check){','function writeEditorial(ctx,page,common,r,index,nm,s,check,icon){');
  patch('spec.Name=a.name||"Note";spec.Open=false;','spec.Name=a.name||"Note";spec.Open=false;\n      if(icon&&row===r)spec.AP={N:icon};');
  patch('function carryDrawing(core,p,q,pen,placement){','function carryDrawing(core,p,q,pen,placement,boxAllowed=false){');
  patch('if(!pen.drawing||pen.row.type==="FreeText"||','if(!pen.drawing||(!boxAllowed&&pen.row.type==="FreeText")||');
  patch('if(!mount&&!scan&&row.type!=="FreeText"&&pairing[i]===-1){','if(!mount&&!scan&&pairing[i]===-1){');
  patch('if(mount)data=(row.type==="Drawing"?carryDrawing:liftInk)','if(mount&&row.type==="FreeText")data=printBox((await engine()).lib,a.core,a.pages[i],b.pages[j],data,mount);\n          else if(mount)data=(row.type==="Drawing"?carryDrawing:liftInk)');
  patch('mount?.matrix?row.type==="Drawing"?"mounted_drawing":"mounted_ink"', 'mount?.matrix?row.type==="Ink"?"mounted_ink":"mounted_drawing"');
  patch('const source=info.zSource?.box;', 'if(pen.zFitted)return pen.zFitted;\n  const source=info.zSource?.box;');
  if(qa)patch('window.testing={zSource,','window.testing={printSize,printBox,zSource,');
  else{
    assert(!source.includes('window.testing'));
    patch("页渡 · 校对版（支持 Zotero 字段）","页渡 · 排印版");
    patch("<span>校对版</span>","<span>排印版</span>");
  }
  const out=p(dir+"/PageFerry-Print.html");
  assert.equal(realpathSync(path.dirname(out)),path.dirname(out));
  if(existsSync(out)){
    assert(lstatSync(out).isFile()&&!lstatSync(out).isSymbolicLink());
    assert(read(out,"utf8").includes("function printBox("));
  }
  write(out,source);
  console.log(dir,sha(source));
}
