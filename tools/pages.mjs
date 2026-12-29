// Compose an independent follow-up. The two frozen candidates remain unchanged.
import path from "node:path";
import fs from "node:fs";
import {fileURLToPath}from "node:url";
import {createHash}from "node:crypto";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const get=k=>fs.readFileSync(path.join(root,k),"utf8").replace(/\r\n/g,"\n");
const sha=v=>createHash("sha256").update(v).digest("hex");
import {gzipSync} from "node:zlib";
const script=get("web/carryover.js");
const cond=get("_build/js/release/build/bridge/carryover/carryover.js");
assert(cond.includes("continuousSection")&&!script.includes("</script"));
const digest=[];
for(const [dir,base,id]of [
 ["qa","Series","2c01a462272d66acaf034f73beaecf3c6abcbb6252b1accfb0c9658dd4b1f01b"],
 ["dist","Annual","3db876da530c6e1e2a0ab1634614e94e7784f1f7268af187df9b156204b54f39"]
]){
 let html=get(dir+"/PageFerry-"+base+".html");
 assert.equal(sha(html),id);
 const one=(a,b)=>{
    assert(html.includes(a)&&html.indexOf(a)===html.lastIndexOf(a),a.slice(0,90));
    html=html.replace(a,()=>b);
 };
 one('"serial":"','"continuity":"'+gzipSync(cond,{level:9}).toString("base64")+'","serial":"');
 one('async function typeChecks(){',script+'\nasync function typeChecks(){');
 // If both the running section AND its opening changed, sameness of
 // the first 240 characters is no longer a useful prerequisite to ask.
 one('if(m.tag!==n.tag&&sameReading(3,3))return ["节号变化",m.tag,n.tag];',
     'if(m.tag!==n.tag&&(m.id===n.id||sameReading(3,3)))return ["节号变化",m.tag,n.tag];');
 one('        if(check){row.serialWarning=check;row.reason=fact.reason="serial_warning";',
   '        if(check)row.continuedSection=await carryDecision(a,row,b,target,check,signal);\n'+
   '        if(check&&!row.continuedSection){row.serialWarning=check;row.reason=fact.reason="serial_warning";');
 if(dir==="qa"){
   one("window.testing={serialQuestion,","window.testing={carryDecision,carryEdge,carryTest,carryNumber,carryTitle,continuityApi,serialQuestion,");
 }else{
   one('  if(row.serialWarning&&row.reason==="serial_warning"&&row.chosen<=0&&!row.manual&&!row.byRule&&!row.action){\n    const [title,left,right]=row.serialWarning;',
       '  if((row.serialWarning&&row.reason==="serial_warning"&&row.chosen<=0&&!row.manual&&!row.byRule&&!row.action)||\n'+
       '     (row.continuedSection&&row.chosen===0&&!row.manual)){\n'+
       '    const [title,left,right]=row.continuedSection||row.serialWarning;');
   one('<h3>核对连续出版物</h3>','<h3>核对连续出版物</h3><p>有些页眉预告下一节。若前一页的节号与标题、本节延续的文字和划线一栏的位置都能核实，点「抽查」可看到页眉差异与实际所属节号。仍请核实笔记是否适用。</p>');
   assert(!html.includes("window.testing"));
 }
 const stage=process.argv.includes("--lab");
 const dest=stage?path.join(root,"local/round05","Pages-"+dir+".html"):path.join(root,dir,"PageFerry-Pages.html");
 assert(fs.realpathSync(path.dirname(dest))===path.dirname(dest));
 if(fs.existsSync(dest)){
   assert(!fs.lstatSync(dest).isSymbolicLink()&&fs.statSync(dest).isFile());
   if(!stage)assert.equal(sha(fs.readFileSync(dest)),sha(html));
 }
 if(stage||!fs.existsSync(dest))fs.writeFileSync(dest,html,{flag:stage?"w":"wx"});
 const h=sha(html);
 digest.push(h);
 console.log(dir,h);
}
