// Leave the published Desk bundle immutable. Compose the same matching
// code into the offline test fixture and the reader with no testing API.
import {gzipSync} from "node:zlib";
import {spawnSync} from "node:child_process";
import {tidePaper} from "./folio-paper.mjs";
import {registerExample} from "./folio-register.mjs";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const sha=v=>createHash("sha256").update(v).digest("hex");
const read=f=>fs.readFileSync(path.join(root,f),"utf8").replace(/\r\n/g,"\n");
const js=["folio","folio-guards","folio-edges","folio-closer","folio-column","folio-continuous","folio-paired","folio-paragraph","folio-reprint","folio-lines","folio-reflow","folio-targets","folio-running","folio-copies","folio-group","folio-lineage","folio-brackets"].map(f=>read("web/"+f+".js")).join("\n");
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
  // The pinned Desk reader is independently reproducible. In Folio,
  // remove its raw-PDF decision function and route all eleven cases
  // through the portable library, in the reader and test harness alike.
  const reader=read("web/reader.js");
  const proof=reader.slice(reader.indexOf("function verifyWitness("),reader.indexOf("async function matchBooks("));
  assert(proof.endsWith("}\n")&&proof.includes('reason==="index_entry"'));
  one(proof,read("web/folio-witness.js").trimEnd()+"\n");
  const writer=read("web/writer.js"),ink=read("web/ink.js");
  // Verify the late Zotero and visibility checks added by the base
  // reader as well as the original writer. A changed guard must fail
  // this build until the new readback path also enforces it.
  const legacy=writer.slice(writer.indexOf("async function verifyCopy(")).trimEnd()
    .replace("itemOK=n=>n&&n.subtype===item.kind&&",
      "itemOK=n=>n&&zReadBack(item,n)&&n.pfFlagBits===item.readerFlags&&!n.pfConditional&&n.subtype===item.kind&&(!item.paint||n.hasAppearance&&n.annotationFlags===708)&&");
  const legacyInk=ink.slice(ink.indexOf("function inkReadback(")).trimEnd();
  assert(legacy.includes("stored.delete(item.name)")&&legacyInk.includes("Math.fround"));
  one(legacy,read("web/folio-export.js").trimEnd());
  one(legacyInk,"");
  const header=reader.slice(reader.indexOf("function retainedSection("),reader.indexOf("// Normalization is used for search only."));
  assert(header.includes("function headingConflict("));
  one(header,read("web/folio-head.js").trimEnd()+"\n");
  const ready="    return {core,pdf,lib,load,coreURL};";
  one(ready,"    citation=await loadCitations();\n"+ready);
  const at="function reprintNumber(x){";
  one(at,js+"\n"+at);
  const topChoice="    const top=row.choices[0],target=top?.to;";
  one(topChoice,'    if(row.status!=="same"){await recoverWrap(a,row,b);await suggestPassage(a,row,b)}\n'+topChoice);
  const match='    if(row.status==="same"&&fact.exact&&!fact.uncertain){';
  one(match,[
    '    if(row.status==="review"&&row.reason==="scope"&&row.risks.length===1&&row.risks[0]==="scope"&&',
    '       fact.exact&&!fact.uncertain&&await academicSupport(a,row,b,target,null)){',
    '      row.reason=fact.reason="folio_sequence";row.status=fact.status="same";row.risks=fact.risks=[];',
    '    }',
    '    if(row.status==="review"&&row.reason==="scope"&&fact.exact&&!fact.uncertain&&',
    '       await confirmedNumberAboveText(a,row,b,target,editionHazard(a,row,b,target))){',
    '      row.reason=fact.reason="folio_running";row.status=fact.status="same";row.risks=fact.risks=[];',
    '    }',
    '    if(row.status==="same"&&fact.exact&&!fact.uncertain&&await adjoiningWrap(a,row,b,target)){',
    '      row.reason=fact.reason="surrounding";row.status=fact.status="review";row.risks=fact.risks=["surrounding"];',
    '    }',
    '    if(!fact.uncertain&&row.status!=="same"&&(await checkedLineBreak(a,row,b,target)||await pairedWrap(a,row,b,target)||await verifyLongMargins(a,row,b,target))){',
    '      top.evidence=row.reason=fact.reason=row.relatedSpelling?"family_witness":"split_witness";',
    '      top.exact=fact.exact=true;row.status=fact.status="same";row.risks=fact.risks=[];',
    '    }',
    '    if(!fact.uncertain&&fact.exact&&await unchangedParagraph(a,row,b,target)){',
    '      row.reason=fact.reason="paragraph_proof";row.status=fact.status="same";row.risks=fact.risks=[];',
    '    }',match].join("\n"));
  const equivalent='fact.equivalent=row.reason==="soft_break"';
  one(equivalent,'fact.equivalent=row.reason==="family_witness"||row.reason==="split_witness"||row.reason==="soft_break"');
  const label='      if(row.changedHeading){\n        row.reason=fact.reason="heading_change";';
  one(label,[
    '      if(!row.changedHeading)row.changedHeading=editionHazard(a,row,b,target)||structuredChange(a,row,b,target);',
    '      if(row.changedHeading){',
    '        const supported=await stableTypesetting(a,row,b,target,row.changedHeading)||',
    '           await academicSupport(a,row,b,target,row.changedHeading)||',
    '           await reprintEvidence(a,row,b,target,row.changedHeading)||',
    '           await confirmedNumberAboveText(a,row,b,target,row.changedHeading);',
    '        if(supported){row.folioWitness=row.changedHeading;row.reason=fact.reason=supported;row.changedHeading=null}',
    '      }',label].join("\n"));
  const afterType='      if(row.reason!=="letter_heading")row.reason=fact.reason="letter_body";\n    }';
  one(afterType,[afterType,
    '    else if(!fact.equivalent&&!fact.uncertain&&fact.exact&&printTypeFrame(a,row,b,target)){',
    '      fact.equivalent=true;row.reason=fact.reason="reset_type";',
    '    }',
    '    else if(!fact.equivalent&&!fact.uncertain&&fact.exact&&await keptCompound(a,row,b,target)){',
    '      fact.equivalent=true;top.evidence=row.reason=fact.reason="retained_hyphen";',
    '    }'].join("\n"));
  const keep="  await keepMatchedQuads(a,b,rows,signal);";
  one(keep,keep+"\n  await keepLigatureEdges(a,b,rows,signal);\n  await keepPrintedEdges(a,b,rows,signal);\n  await keepTranslatedEdges(a,b,rows,signal);\n  await keepFinalOperators(a,b,rows,signal);\n  await keepMeasuredMarks(a,b,rows,signal);\n  await removeStrayClosers(a,b,rows,signal);\n  await preferLocalRun(a,b,rows,signal);\n  await keepUnlistedSign(a,b,rows,signal);\n  await checkFinalSymbol(a,rows,signal);\n  separateQuotations(a,b,rows);");
  const invalid='Error("这段文字的坐标无效，请改选清楚的文字。")';
  one(invalid,'Object.assign('+invalid+',{code:"folio_invalid_quad"})');
  const fields="  await findEditedFields(a,b,rows,signal);";
  one(fields,fields+"\n  await checkPrintableTargets(b,rows,signal);\n  await orderForReading(a,rows,b,signal);\n  await oldLineEndings(a,b,rows,signal);\n  await reconsiderEdges(a,b,rows,signal);\n  await recheckLongPassages(a,b,rows,signal);\n  await commonReviews(a,b,rows,signal);");
  const begin=s.indexOf("const DATA = {"),end=s.indexOf("  return {a,b,rows,names};",begin);
  assert(begin>0&&end>begin);
  engines.push(sha(s.slice(begin,end)));
  if(dir==="dist"){
    assert(!s.includes("window.testing"));
    const pens='    const marked=project.rows.filter(r=>r.pens&&changes[r.index].action==="keep");';
    one(pens,[
      "    const origin=project;",
      "    const unprintable=await revisitTargets(origin,changes);",
      "    if(project!==origin)return;",
      "    recheck+=unprintable;",pens
    ].join("\n"));
    one(" 条旧版自动迁移的批注需要重新核对，已放回待办。"," 条批注的位置需要重新核对，已放回待办。");
    const left=s.indexOf('<section class="cover">');
    const right=s.indexOf("</section>",left)+"</section>".length;
    assert(left>0&&right>left);
    const plate=read("web/folio-cover.html");
    const audit=read("_build/js/release/build/bridge/inspection/inspection.js");
    assert(audit.includes("newInspection")&&!audit.includes("</script"));
    const inspector=read("web/folio-inspect.js").replace("__INSPECTION_GZIP__",gzipSync(audit,{level:9}).toString("base64"));
    const ui=[read("web/folio-numbers.js"),read("web/folio-ui.js"),read("web/folio-shared.js"),inspector].join("\n");
    const retract='<button class="textLink" id="retractAuto"';
    one(retract,'<button class="textLink" id="sampleCheck" hidden>随机抽样</button>'+retract);
    one('  hide("retractAuto",!auto||!preview);','  sampleButton(preview,rows);\n  hide("retractAuto",!auto||!preview);');
    one('function setupAutoReview(){','function setupAutoReview(){\n  listen("sampleCheck",openSample);');
    assert(plate.includes('id="paperDemo"')&&!ui.includes("</script"));
    one(s.slice(left,right),plate);
    const proofs=await Promise.all([false,true].map(tidePaper));
    const source=proofs.map(x=>x.toString("base64"));
    const register=await Promise.all([false,true].map(registerExample));
    const sources=register.map(x=>x.toString("base64"));
    const target='listen("batchDemo",async()=>{';
    one(target,[
      'async function openPageExample(){',
      '  if(readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
      '  $("demo").disabled=true;',
      '  try{',
      '    const [a,b]='+JSON.stringify(sources)+'.map((s,i)=>new File([from64(s)],i?"码头调查 · 南站.pdf":"码头调查 · 北站.pdf",{type:"application/pdf"}));',
      '    await begin(a,b,true);',
      '  }catch(e){formError(reportError(e))}finally{$("demo").disabled=false}',
      '}',
      'if(location.hash==="#together")window.addEventListener("load",openPageExample,{once:true});',
      'window.addEventListener("hashchange",()=>{if(location.hash==="#together")openPageExample()});',
      target
    ].join("\n"));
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
    one(endStyle,"\n"+read("web/folio.css")+"\n"+read("web/folio-inspect.css")+"\n"+endStyle);
    one('从 <i>PDF</i> 摘出<br>批注和笔记<em>。</em>','从 <i>PDF</i> 摘出批注和笔记');
    const instructional='setText("pickIntro",read?"选择或拖入一份 PDF。":"拖入文件，或在下方选择。");';
    one(instructional,instructional.replace("拖入文件，或在下方选择。","先选旧版，再选新版。也可以把文件拖到对应的位置。"));
    one("实验版只保存副本，导出后请核对。","引文校勘实验版　·　导出副本后请核对原页。");
    one("版本变化 · 校对版","版本说明");
    one("点“抽查”可以复核、撤回整批。","点“抽查”查看已自动迁移的项目。可随机核对最多 12 条单段文字标记，存疑时单条退回，也能撤回整批。抽样进度只在本次阅读中保留。");
    one("<h3>双栏校对版</h3>","<h3>引文校勘实验版</h3><p>对照引文和上下文，导出副本时可另存 Markdown 引文对照。若已勾选自动迁移，会额外核验成组页码与部分论文的出版信息。自动判断仍可能有误，请抽查原页。</p><h3>双栏校对版</h3>");
    one('if(id==="focus")annotateFolio(target)','if(id==="focus"){annotateFolio(target);showFolioEvidence(target)}');
    one('function exportReport(){',ui+'\nfunction exportReport(){');
    const report='<div class="utilities"><button id="report"';
    one(report,'<div class="folioDownload"><button id="concordance" class="textLink">下载引文对照（Markdown）</button><p>按处理状态列出两版页码和原文片段。含候选位置，不附文件名、批注作者或笔记。</p></div>'+report);
    one('listen("report",exportReport);','listen("concordance",exportConcordance);listen("report",exportReport);');
    one('!row.manual&&row.reason==="soft_break"&&row.status==="same"',
      '!row.manual&&["soft_break","split_witness","family_witness","retained_hyphen"].includes(row.reason)&&row.status==="same"');
    one('function readingTitle(r,reason){',[
      'function readingTitle(r,reason){',
      '  if(pageNumberClue(r))return "核对原段落";',
      '  if(originalCandidate(r)&&reason==="retained_hyphen")return "保留了连字符";',
      '  if(originalCandidate(r)&&reason==="parallel_quote")return "有两段文字相同";\n  if(originalCandidate(r)&&reason==="symbol_boundary")return "核对公式末尾";',
      '  if(!r.manual&&!r.action&&r.choices?.[0]?.readingChoice&&r.chosen<=0)return r.choices[0].readingChoice==="edge"?"核对高亮的边界":"同一句话，先核对前后文";',
      '  if(contextualRow(r)!==r)return "断词附近有改动";',
      '  if(originalCandidate(r)&&r.status==="same"&&["split_witness","family_witness"].includes(reason))return "断行位置不同";',
      '  if(originalCandidate(r)&&r.choices[0].evidence==="wrap_location")return r.changedHeading?"找到候选，标题有变":"请核对候选位置";'
    ].join("\n"));
    one('function readingHint(r,reason,signals) {',[
      'function readingHint(r,reason,signals) {',
      '  if(pageNumberClue(r))return "打开整页，确认这条笔记仍属于同一段。";',
      '  if(originalCandidate(r)&&reason==="retained_hyphen")return "点“整页”查看换行前后的高亮。";',
      '  if(originalCandidate(r)&&reason==="parallel_quote")return "请核对两处的标题与段落，选择笔记所指的位置。";\n  if(originalCandidate(r)&&reason==="symbol_boundary")return "先看整页。若有遗漏，请在新版重选，或先跳过。";',
      '  if(!r.manual&&!r.action&&r.choices?.[0]?.readingChoice&&r.chosen<=0)return "请看原页。确认前不会写入。";',
      '  if(contextualRow(r)!==r)return "下划线内是选区，旁边的文字仅供核对。";',
      '  if(originalCandidate(r)&&r.status==="same"&&["split_witness","family_witness"].includes(reason))return "在“整页”里查看高亮是否覆盖原词。";'
    ].join("\n"));
    one('const type=c.evidence==="edited_box"', 'const type=c.readingChoice==="lines"?"分行相同":c.readingChoice==="edge"?"原范围":c.readingChoice==="flanks"?"两侧相符":c.evidence==="edited_box"');
    one('function annotatedDiff(r){','function annotatedDiff(r,reading=false){\n  const sourceRow=r;r=reading?quotationReading(r):contextualRow(r);');
    one('const [was,now,signals]=annotatedDiff(row);\n  const explanation=',
        'const [was,now,signals]=annotatedDiff(row,true);\n  const explanation=');
    one('    const line=i=>head[i]+"<br>… <u>"+body[i]+"</u>";',[
      '    if(reading&&pageNumberClue(r)){',
      '      return [head[0]+"<br>"+numberedExcerpt(project.a,r.from,body[0]),',
      '        head[1]+"<br>"+numberedExcerpt(project.b,to,body[1]),head[2],head[3]];',
      '    }',
      '    const line=i=>head[i]+"<br>… <u>"+body[i]+"</u>";'
    ].join("\n"));
    one('  const old=r.patch?.label||clipText(project.a,r.from);\n  const next=clipText(project.b,to),choice=r.choices[r.chosen];',[
      '  const choice=r.choices[r.chosen];',
      '  const display=t=>r!==sourceRow||originalCandidate(r)&&["split_witness","family_witness","wrap_location","retained_hyphen"].includes(choice.evidence)?citation.printBreaks(t):t;',
      '  const old=r.patch?.label||display(clipText(project.a,r.from));',
      '  const next=display(clipText(project.b,to));'
    ].join("\n"));
    one("const group=versionGroup(r);totals[group]++;","const group=versionGroup(r);totals[group]++;\n    const clue=excerptChange(r),words=shownBreak(r);if(words.length===2)totals.wrap=(totals.wrap||0)+1;\n    if(clue)totals[clue.kind]=(totals[clue.kind]||0)+1;");
    one("return {r,group};","return {r,group,clue,words};");
    one('v=>current==="all"||current===v.group','v=>current==="all"||current===v.group||current===v.clue?.kind||current==="wrap"&&v.words.length===2');
    one('Object.entries({all:"全部",...groups})','Object.entries({all:"全部",number:"数字有变",cue:"用词与符号",wrap:"断词换行",pagination:"页首数字",...groups})');
    one('仅对照有批注的片段。页码按旧版 → 新版显示。','仅对照有批注的片段。页码为旧版 → 新版，↵ 表示换行。');
    one('    $("modalContent").scrollTop=0;\n  }\n  $("indexFilters")','    numericVariants($("indexRows"));\n    $("modalContent").scrollTop=0;\n  }\n  $("indexFilters")');
    one('shown.slice(start,start+perPage).map(({r,group})=>','shown.slice(start,start+perPage).map(({r,group,clue,words})=>');
    one("'+compareExcerpt(r)+'","'+(current==='wrap'?'<span class=\"indexBreak\" dir=\"ltr\">'+esc(words[0])+' → '+esc(words[1])+'</span>':clue&&current===clue.kind?'<span class=\"indexCue\">'+esc(clue.text)+'</span>':'')+compareExcerpt(r)+'");
    one('c.evidence==="field"?"前后文有变"','c.evidence==="field"?"有改动"');
  }
  if(dir==="qa"){
    one("window.testing={typeTitleLines","window.testing={reviewTogether,typeTitleLines");
  }
  // All the local scripts share a single module scope. Catch duplicate
  // declarations and other syntax errors before replacing either file.
  const open='<script type="module">',close='</script>';
  const start=s.indexOf(open),stop=s.lastIndexOf(close);
  assert(start>0&&start===s.lastIndexOf(open)&&stop>start);
  const syntax=spawnSync(process.execPath,["--input-type=module","--check"],{
    input:s.slice(start+open.length,stop),encoding:"utf8",windowsHide:true,
  });
  if(syntax.error)throw syntax.error;
  assert.equal(syntax.status,0,syntax.stderr?.slice(-1500));
  const target=path.join(root,dir,"PageFerry-Folio.html");
  assert.equal(fs.realpathSync(path.dirname(target)),path.dirname(target));
  if(fs.existsSync(target))assert(!fs.lstatSync(target).isSymbolicLink()&&fs.lstatSync(target).isFile());
  fs.writeFileSync(target,s);
  console.log(dir,sha(s),"alignment",engines.at(-1));
}
assert.equal(...engines);
