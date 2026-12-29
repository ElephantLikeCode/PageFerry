// UI layer built from the sealed Proof artefact. Only the display changes.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath}from "node:url";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const get=f=>fs.readFileSync(path.join(root,f),"utf8").replace(/\r\n/g,"\n");
const sha=v=>createHash("sha256").update(v).digest("hex");
const proof=get("dist/PageFerry-Proof.html");
assert.equal(sha(proof),"19902ef5514ac29625e080aa474df152d08d10271e561e008a0d9be6c4f2375e");
const target=path.join(root,"dist","PageFerry-Desk.html");
const marker=get("web/app.js").trimStart().split("\n")[0];
const engine=s=>{
  const a=s.indexOf("const DATA = {"),b=s.indexOf(marker,a);
  assert(a>0&&b>a&&b===s.lastIndexOf(marker));
  return s.slice(a,b);
};
let s=proof;
function change(a,b){
  assert(s.indexOf(a)>=0&&s.indexOf(a)===s.lastIndexOf(a),a);
  s=s.replace(a,()=>b);
}
const head=s.indexOf("</head>");
assert(head>500&&head<s.indexOf("const DATA = {"));
s=s.slice(0,head)+"<style>\n"+get("web/edition.css")+"\n</style>"+s.slice(head);
change("const put=(id,html)=>{$(id).innerHTML=html};",get("web/edition.js")+
    '\nconst put=(id,html)=>{const target=$(id);target.innerHTML=html;if(id==="focus")annotateFolio(target)};');
change("版本变化 · 0.9.9","版本变化 · 校对版");
change("<h3>0.9.9　页边的小图章</h3>","<h3>双栏校对版</h3><p>两版选中文字一样时，还要看上下文。部分待核对项会列出页首的改动，用删除线和下划线指出区别。页首按提取顺序显示一行供参考，请用页码打开原页复核。</p><h3>0.9.9　页边的小图章</h3>");
// Give someone without a previous edition the same reversible batch
// action. Demo PDFs go through the actual reader in full, with no keys.
const exercises=["old","new"].map(k=>fs.readFileSync(path.join(root,"examples","inbox-"+k+".pdf")).toString("base64"));
change('id="readingMode" aria-pressed="false">单份摘录</button></div>',
  'id="readingMode" aria-pressed="false">单份摘录</button><button type="button" id="batchDemo" aria-label="用内置样本试迁移 360 条批注">试迁移 360 条<span aria-hidden="true">→</span></button></div>');
change('  hide("autoOption",readingOnly||!a||!b);',
  '  hide("batchDemo",readingOnly||!!a||!!b);\n  hide("autoOption",readingOnly||!a||!b);');
change('listen("demo",()=>openExample(false));',
  'listen("demo",()=>openExample(false));\n'+
  'listen("batchDemo",async()=>{\n'+
  '  if(readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;\n'+
  '  $("demo").disabled=$("batchDemo").disabled=true;\n'+
  '  try{\n'+
  '    const [a,b]='+JSON.stringify(exercises)+'.map((v,i)=>new File([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],i?"交班记录 · 新版.pdf":"交班记录 · 旧版.pdf",{type:"application/pdf"}));\n'+
  '    await begin(a,b,true);\n'+
  '    if(project?.isDemo){carryReady();const first=project.rows.find(r=>r.body==="case-0294"&&!r.action);if(first)navigate(first.index)}\n'+
  '  }catch(e){formError(reportError(e))}finally{$("demo").disabled=$("batchDemo").disabled=false}\n'+
  '});');
change("纯粹缩放整张讲义或增加页边时，可以尝试迁移手写。","整页缩放时，如果能确认旧版完整嵌入新版，可以尝试按比例迁移手写、直线、方框和部分文本框。遇到重复底图、额外题头、复杂外观和文本变化时请逐页核对。");
change("整页缩放或加宽时，只移动能核对的手写笔迹。","整页等比缩放时，也能移动一部分手写、直线、矩形和文本框。");

change("<h3>选一份还是两份？</h3>","<h3>没有合适的文件？</h3><p>在迁移页点“试迁移 360 条”。示例里有重复的句子，还有被修改和删去的内容。示例先打开第 294 条，核对保存期限。点“抽查”检查原句，再回待办看需要你判断的部分。例子是人造的，不代表其他文档。</p><h3>选一份还是两份？</h3>");
change("分享前请检查笔记、署名和附件。","若需要用 Zotero 重新导入，可按需勾选专用署名和标签。只保存在文库中的批注要先导出为带批注的 PDF。分享前请检查笔记、署名、标签和附件。");
assert(engine(proof)===engine(s)&&!s.includes("window.testing"));
assert(fs.realpathSync(path.dirname(target))===path.dirname(target));
if(fs.existsSync(target))assert(!fs.lstatSync(target).isSymbolicLink()&&fs.lstatSync(target).isFile());
fs.writeFileSync(target,s);
console.log("Desk",sha(s),"engine",sha(engine(s)));
