// Display review cues even after an automatic selection has been made.
// Only the interface is touched. The entire data / read / align / write
// block has to be identical to the one used for the prospective study.
import path from "node:path";
import fs from "node:fs";
import {fileURLToPath}from "node:url";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const get=k=>fs.readFileSync(path.join(root,k),"utf8").replace(/\r\n/g,"\n");
const sha=v=>createHash("sha256").update(v).digest("hex");
const initial=get("dist/PageFerry-Series.html");
assert.equal(sha(initial),"db50a882c93714323eae734c855715a7f44ec6ad627f54a9c3e36861e21ee28a");
const extract=s=>{
  const i=s.indexOf("const DATA = {"),marker=get("web/app.js").trimStart().split("\n")[0],j=s.indexOf(marker,i);
  assert(i>0&&j>i&&j===s.lastIndexOf(marker));
  return s.slice(i,j);
};
let html=initial;
const one=(src,dst)=>{
  assert(html.includes(src)&&html.indexOf(src)===html.lastIndexOf(src),src.substring(0,75));
  html=html.replace(src,()=>dst);
};
one('row.action||row.byRule||(textOnly&&row.changedHeading&&row.chosen===0)||',
    '((row.action||row.byRule)&&!(reason==="serial_date"&&row.chosen===0&&row.action==="keep"))||(textOnly&&row.changedHeading&&row.chosen===0)||');
one("页渡 · 年版校对","页渡 · 批注校对");
one("<span>年版校对</span>","<span>批注校对</span>");
one('  heading.insertAdjacentHTML("afterend",diff);',
    '  heading.insertAdjacentHTML("afterend",diff);\n'+
    '  if(row.reason==="serial_date"){\n'+
    '    const label=container.querySelector(".folioChange h3");\n'+
    '    if(label)label.textContent="页眉的出版日期更新了，正文未改";\n  }');
const outline='    heading.after(block);return;';
one(outline,
    '    if(title!=="编号未能对应"){\n'+
    '      const [a,b]=block.querySelectorAll("bdi");\n'+
    '      const bits=JSON.parse(project.a.core.comparison(left,right)).parts;\n'+
    '      for(const [elm,key]of [[a,"before"],[b,"after"]]){\n'+
    '        if(bits.map(p=>p[key]||"").join("")!==elm.textContent)continue;\n'+
    '        const nodes=document.createDocumentFragment();\n'+
    '        for(const p of bits){\n'+
    '          if(!p[key])continue;\n'+
    '          if(p.same)nodes.append(p[key]);else{const em=document.createElement("mark");em.textContent=p[key];nodes.append(em)}\n'+
    '        }\n'+
    '        elm.replaceChildren(nodes);\n'+
    '      }\n'+
    '    }\n'+outline);
assert(!html.includes("window.testing")&&extract(initial)===extract(html));
const name=path.join(root,"dist","PageFerry-Annual.html");
assert(fs.realpathSync(path.dirname(name))===path.dirname(name));
if(fs.existsSync(name))assert(!fs.lstatSync(name).isSymbolicLink()&&fs.statSync(name).isFile());
fs.writeFileSync(name,html);console.log("Annual",sha(html),"engine",sha(extract(html)));
