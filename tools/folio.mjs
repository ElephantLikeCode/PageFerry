// Leave the published Desk bundle immutable. Compose the same matching
// code into the offline test fixture and the reader with no testing API.
import {gzipSync} from "node:zlib";
import {tidePaper} from "./folio-paper.mjs";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
const read=f=>fs.readFileSync(path.join(root,f),"utf8").replace(/\r\n/g,"\n");
const js=read("web/folio.js")+"\n"+read("web/folio-guards.js");
const bridge=read("_build/js/release/build/bridge/folio/folio.js");
assert(bridge.includes("pageSeries")&&bridge.includes("concordance")&&!bridge.includes("</script")&&!js.includes("</script"));
const encoded=gzipSync(bridge,{level:9}).toString("base64");
const engines=[];
for(const [dir,src,pin] of [
  ["qa","Proof","44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8"],
  ["dist","Desk","602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f"]
]){
  let s=read(dir+"/PageFerry-"+src+".html");
  assert.equal(sha(s),pin);
  function one(a,b){
    const i=s.indexOf(a);
    assert(i>=0&&i===s.lastIndexOf(a),"Expected a single hook for "+a.slice(0,120));
    s=s.slice(0,i)+b+s.slice(i+a.length);
  }
  one('"module":"','"folio":"'+encoded+'","module":"');
  const ready="    return {core,pdf,lib,load,coreURL};";
  one(ready,"    citation=await loadCitations();\n"+ready);
  const at="function reprintNumber(x){";
  one(at,js+"\n"+at);
  const match='    if(row.status==="same"&&fact.exact&&!fact.uncertain){';
  one(match,[
    '    if(row.status==="review"&&row.reason==="scope"&&row.risks.length===1&&row.risks[0]==="scope"&&',
    '       fact.exact&&!fact.uncertain&&await academicSupport(a,row,b,target,null)){',
    '      row.reason=fact.reason="folio_sequence";row.status=fact.status="same";row.risks=fact.risks=[];',
    '    }',match].join("\n"));
  const label='      if(row.changedHeading){\n        row.reason=fact.reason="heading_change";';
  one(label,[
    '      if(!row.changedHeading)row.changedHeading=editionHazard(a,row,b,target);',
    '      if(row.changedHeading){',
    '        const supported=await stableTypesetting(a,row,b,target,row.changedHeading)||',
    '           await academicSupport(a,row,b,target,row.changedHeading);',
    '        if(supported){row.folioWitness=row.changedHeading;row.reason=fact.reason=supported;row.changedHeading=null}',
    '      }',label].join("\n"));
  const keep="  await keepMatchedQuads(a,b,rows,signal);";
  one(keep,keep+"\n  await keepLigatureEdges(a,b,rows,signal);");
  const begin=s.indexOf("const DATA = {"),end=s.indexOf("  return {a,b,rows,names};",begin);
  assert(begin>0&&end>begin);
  engines.push(sha(s.slice(begin,end)));
  if(dir==="dist"){
    assert(!s.includes("window.testing"));
    const left=s.indexOf('<section class="cover">');
    const right=s.indexOf("</section>",left)+"</section>".length;
    assert(left>0&&right>left);
    const plate=read("web/folio-cover.html");
    const ui=read("web/folio-numbers.js")+"\n"+read("web/folio-ui.js");
    assert(plate.includes('id="paperDemo"')&&!ui.includes("</script"));
    one(s.slice(left,right),plate);
    const proofs=await Promise.all([false,true].map(tidePaper));
    const source=proofs.map(x=>x.toString("base64"));
    const button='listen("batchDemo",async()=>{';
    one(button,[
      'listen("paperDemo",async()=>{',
      '  if(readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
      '  $("demo").disabled=$("paperDemo").disabled=true;',
      '  try{',
      '    const [a,b]='+JSON.stringify(source)+'.map((value,i)=>new File([from64(value)],i?"潮位观测 · 修订版.pdf":"潮位观测 · 初稿.pdf",{type:"application/pdf"}));',
      '    await begin(a,b,true);',
      '    if(project?.isDemo&&project.rows.length===5){carryReady();navigate(2)}',
      '  }catch(error){formError(reportError(error))}finally{$("demo").disabled=$("paperDemo").disabled=false}',
      '});',button].join("\n"));
    const visibility='  hide("batchDemo",readingOnly||!!a||!!b);';
    one(visibility,visibility+'\n  hide("paperDemo",readingOnly||!!a||!!b);');
    one("<title>页渡 · 双栏校对版</title>","<title>页渡 PageFerry · 引文校勘版</title>");
    one('<b>页渡</b><span>双栏校对版</span>','<b>页渡</b><span lang="en">PageFerry</span>');
    one("%231a3fa6","%2300635d");
    one('name="theme-color" content="#f7f5ee"','name="theme-color" content="#f9f8f3"');
    const endStyle='</style>\n<script type="module">';
    one(endStyle,"\n"+read("web/folio.css")+"\n"+endStyle);
    one('从 <i>PDF</i> 摘出<br>批注和笔记<em>。</em>','从 <i>PDF</i> 摘出批注和笔记');
    const instructional='setText("pickIntro",read?"选择或拖入一份 PDF。":"拖入文件，或在下方选择。");';
    one(instructional,instructional.replace("拖入文件，或在下方选择。","先选旧版，再选新版。也可以把文件拖到对应的位置。"));
    one("实验版只保存副本，导出后请核对。","引文校勘实验版　·　导出副本后请核对原页。");
    one("版本变化 · 校对版","版本说明");
    one("<h3>双栏校对版</h3>","<h3>引文校勘实验版</h3><p>对照引文和上下文，导出副本时可另存 Markdown 引文对照。若已勾选自动迁移，会额外核验成组页码与部分论文的出版信息。自动判断仍可能有误，请抽查原页。</p><h3>双栏校对版</h3>");
    one('if(id==="focus")annotateFolio(target)','if(id==="focus"){annotateFolio(target);showFolioEvidence(target)}');
    one('function exportReport(){',ui+'\nfunction exportReport(){');
    const report='<div class="utilities"><button id="report"';
    one(report,'<div class="folioDownload"><button id="concordance" class="textLink">下载引文对照（Markdown）</button><p>按处理状态列出两版页码和原文片段。含候选位置，不附文件名、批注作者或笔记。</p></div>'+report);
    one('listen("report",exportReport);','listen("concordance",exportConcordance);listen("report",exportReport);');
    one("const group=versionGroup(r);totals[group]++;","const group=versionGroup(r);totals[group]++;\n    const number=variantNumber(r);if(number)totals.number=(totals.number||0)+1;");
    one("return {r,group};","return {r,group,number};");
    one('v=>current==="all"||current===v.group','v=>current==="all"||current===v.group||current==="number"&&!!v.number');
    one('Object.entries({all:"全部",...groups})','Object.entries({all:"全部",number:"数字有变",...groups})');
    one('仅对照有批注的片段。页码按旧版 → 新版显示。','仅对照有批注的片段。页码按旧版 → 新版显示。「数字有变」只筛出摘录中有一处数字替换的条目。');
    one('    $("modalContent").scrollTop=0;\n  }\n  $("indexFilters")','    numericVariants($("indexRows"));\n    $("modalContent").scrollTop=0;\n  }\n  $("indexFilters")');
    one('c.evidence==="field"?"前后文有变"','c.evidence==="field"?"有改动"');
  }
  const target=path.join(root,dir,"PageFerry-Folio.html");
  assert.equal(fs.realpathSync(path.dirname(target)),path.dirname(target));
  if(fs.existsSync(target))assert(!fs.lstatSync(target).isSymbolicLink()&&fs.lstatSync(target).isFile());
  fs.writeFileSync(target,s);
  console.log(dir,sha(s),"alignment",engines.at(-1));
}
assert.equal(...engines);
