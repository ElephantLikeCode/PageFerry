// Optional new image. The registered Desk and Proof files are read only.
import {gzipSync}from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath}from "node:url";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const get=k=>fs.readFileSync(path.join(root,k),"utf8").replace(/\r\n/g,"\n");
const sha=v=>createHash("sha256").update(v).digest("hex");
const js=get("web/series.js");
const module=get("_build/js/release/build/bridge/series/series.js");
assert(!js.includes("</script")&&module.includes("serialLayout")&&!module.includes("</script"));
for(const [dir,file,hash]of [
  ["qa","Proof","44b09ea2cae4bfe8694640c738dee762de7fa426eb36580b4d5c7c538be6f0e8"],
  ["dist","Desk","602afbe61e1cce6efe8a46285a608bf97ffb46d40ae02c0995a05b27b21d982f"]
]){
  let s=get(dir+"/PageFerry-"+file+".html");
  assert.equal(sha(s),hash);
  const replace=(a,b)=>{
    assert(s.includes(a)&&s.indexOf(a)===s.lastIndexOf(a),a.slice(0,95));
    s=s.replace(a,()=>b);
  };
  replace('"module":"','"serial":"'+gzipSync(module,{level:9}).toString("base64")+'","module":"');
  const start="async function typeChecks(){";
  replace(start,js+"\n"+start);
  const flag='      if(row.changedHeading){\n        row.reason=fact.reason="heading_change";';
  replace(flag,'      if(row.changedHeading&&await serialHeading(a,row,b,target,row.changedHeading,signal)){\n'+
      '        row.changedHeading=null;row.reason=fact.reason="serial_date";\n      }\n'+flag);
  const step='        row.risks=fact.risks=["heading_change"];\n      }';
  replace(step,step+'else if(row.reason!=="serial_date"){\n'+
        '        const check=serialQuestion(a,row.from,b,target);\n'+
        '        if(check){row.serialWarning=check;row.reason=fact.reason="serial_warning";\n'+
        '          row.status=fact.status="review";row.risks=fact.risks=["serial_warning"];}\n      }');
  if(dir==="qa"){
    replace("window.testing={typeTitleLines,","window.testing={serialQuestion,serialDate,serialHead,serialRun,serialEnd,serialTextOnly,serialField,serialChecks,serialHeading,typeTitleLines,");
  }else{
    assert(!s.includes("window.testing"));
    replace('  heading_change:"标题有变化。','  serial_warning:"同一句话前面的条件可能已变。请对照原页，再决定是否保留这条批注。",\n  serial_date:"页眉中的出版年份更新了。印刷页码、节号和整页正文相同，选区也能按字符核对。若笔记关乎时效，请看两个日期。",\n  heading_change:"标题有变化。');
    replace('!["scope","typography","heading_change","similar","slot","nearby_prose","unverified"].includes(reason)',
            '!["scope","typography","heading_change","similar","slot","nearby_prose","unverified","serial_date"].includes(reason)');
    const strip="  const diff=editionStrip(row,row.reason,chosen(row));";
    replace(strip,'  if(row.serialWarning&&row.reason==="serial_warning"&&row.chosen<=0&&!row.manual&&!row.byRule&&!row.action){\n'+
      '    const [title,left,right]=row.serialWarning;\n'+
      '    const block=document.createElement("section");block.className="folioChange";\n'+
      '    const h=document.createElement("h3");h.textContent=title;block.append(h);\n'+
      '    for(const [note,txt]of [["旧版",left],["新版",right]]){\n'+
      '      const p=document.createElement("p"),span=document.createElement("span"),t=document.createElement("bdi");\n'+
      '      span.textContent=note;t.textContent=txt;p.append(span,t);block.append(p);\n'+
      '    }\n'+
      '    heading.after(block);return;\n  }\n'+strip);
    replace("页渡 · 双栏校对版","页渡 · 年版校对");
    replace("<span>双栏校对版</span>","<span>年版校对</span>");
    replace("<h3>双栏校对版</h3>","<h3>核对连续出版物</h3><p>当两份材料的印刷页码、节号和整页正文相同，页眉上的出版年份更新时，可以自动迁移其中一部分批注。点“抽查”查看日期。正文或适用范围可能已经调整，涉及时效的内容请回原页核实。</p><h3>双栏校对版</h3>");
  }
  const dest=process.argv.includes("--lab")?path.join(root,"local/round05","Series-"+dir+".html"):path.join(root,dir,"PageFerry-Series.html");
  assert(fs.realpathSync(path.dirname(dest))===path.dirname(dest));
  if(fs.existsSync(dest)){
    assert(fs.lstatSync(dest).isFile()&&!fs.lstatSync(dest).isSymbolicLink());
    if(!process.argv.includes("--lab"))assert.equal(sha(fs.readFileSync(dest)),sha(s));
  }
  if(process.argv.includes("--lab")||!fs.existsSync(dest))fs.writeFileSync(dest,s,{flag:process.argv.includes("--lab")?"w":"wx"});
  console.log(dir,sha(s));
}
