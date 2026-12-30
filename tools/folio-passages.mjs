// Add a review surface to the registered reader. Keep both byte streams
// so the study and the user-facing package can be checked independently.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {panels} from "./folio-panels.mjs";

const file=s=>new URL("../"+s,import.meta.url);
const raw=s=>fs.readFileSync(file(s));
const read=s=>raw(s).toString("utf8").replace(/\r\n/g,"\n");
const sha=b=>createHash("sha256").update(b).digest("hex");
const stamp="tests/benchmark/folio-reader-lock.json";
assert.equal(sha(raw(stamp)),"1381030c410dea32347df2d75d29ac828f5d6e915d899c6d0181697a19e5c050");
const locked=JSON.parse(raw(stamp));
const base=raw("dist/PageFerry-Folio.html").toString("utf8");
assert.equal(sha(base),locked.dist);
const lib=read("_build/js/release/build/bridge/passages/passages.js").trimEnd();
const alias=lib.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+repeatedPassages\s*;?\s*};?$/);
assert(alias&&!/^(?:import|export)\b/m.test(lib.slice(0,alias.index)));
const script="const passageEngine=(()=>{\n"+lib.slice(0,alias.index)+"\nreturn "+alias[1]+
  ";\n})();\n"+read("web/folio-passages.js");
const fixtures=await Promise.all([false,true].map(panels));
const enc=JSON.stringify(fixtures.map(b=>b.toString("base64")));
const demo=[
  'async function openPanels(){',
  '  if(location.hash!=="#panels"||readingOnly||abort||project||files.A||files.B||$("demo").disabled)return;',
  '  $("demo").disabled=$("replyDemo").disabled=true;',
  '  try{',
  '    const [a,b]='+enc+'.map((v,i)=>new File([from64(v)],i?"港湾 · 两幅图.pdf":"港湾 · 单幅图.pdf",{type:"application/pdf"}));',
  '    await begin(a,b,true);',
  '  }catch(error){formError(reportError(error))}',
  '  finally{$("demo").disabled=$("replyDemo").disabled=false}',
  '}',
  'if(location.hash==="#panels")window.addEventListener("load",openPanels,{once:true});',
  'window.addEventListener("hashchange",openPanels);'
].join("\n");

const inject=(key,extra)=>[key,extra+key];
const parts=[
  inject('const placeCache=new WeakMap();',script+"\n"),
  inject('listen("replyDemo",openCorrespondence);',demo+"\n"),
  inject('  const {cues,text,spans}=info;','  const repeated=repeatedProse(row);\n'),
  ['placeParagraph(t,cues,i)+jump', 'passageLine(repeated,i,title)+placeParagraph(t,cues,i)+jump'],
  ['legend+print(text[0],0)','(repeated?passageLegend(repeated,hasClue):legend)+print(text[0],0)'],
  ['if(!project||row.action||row.readerLocked||row.readerHold||row.byRule||',
    'if(!project||((row.action||row.byRule)&&!automaticPlace(row))||row.readerLocked||row.readerHold||'],
  ['  compareLink(container,row);','  if(row.byRule)automaticCompare(container,row);\n  else compareLink(container,row);'],
  ['  const chosenAt=row.chosen;\n  const print=(t,i)=>{',
    '  const automatic=automaticPlace(row),chosenAt=row.chosen;\n  const print=(t,i)=>{'],
  ['    const jump=i?\'<button type="button" data-visit="',
    '    const jump=i&&!automatic?\'<button type="button" data-visit="'],
  ['(i?\'位置 \'+i:\'旧版\')','(i?(automatic&&chosenAt===i-1?"已迁移 · ":"")+"位置 "+i:"旧版")'],
  ['(i?\'\':\' placeOld\')','(i&&!automatic?\'\':\' placeOld\')'],
  ['(repeated?passageLegend(repeated,hasClue):legend)+print(text[0],0)',
    '(automatic?\'<p class="placeLegend">已自动迁移。退回后，这一条会移出副本清单，可重新选择或撤销。</p>\':"")+'+
    '(repeated?passageLegend(repeated,hasClue):automatic?"":legend)+print(text[0],0)'],
  ['[["返回核对",closeModal,"soft","backPlaces"]],"placesView"',
    'placeActions(row,chosenAt,info,automatic),"placesView"'],
  ['if(canSeePlaces(r))totals.places=(totals.places||0)+1;',
    'if(canSeePlaces(r))totals.places=(totals.places||0)+1;\n    if(repeatedProse(r))totals.repeats=(totals.repeats||0)+1;'],
  ['current==="places"&&canSeePlaces(v.r)','current==="places"&&canSeePlaces(v.r)||current==="repeats"&&repeatedProse(v.r)'],
  ['places:"多处匹配",wrap:"断词换行"','repeats:"段落重复",places:"多处匹配",wrap:"断词换行"'],
  inject('</style></head>',read("web/folio-passages.css"))
];
function apply(text,back=false){
  for(const pair of back?[...parts].reverse():parts){
    const [from,to]=back?[pair[1],pair[0]]:pair;
    const i=text.indexOf(from);
    assert(i>0&&i===text.lastIndexOf(from),from.slice(0,72));
    text=text.slice(0,i)+to+text.slice(i+from.length);
  }
  return text;
}
const result=apply(base);
assert.equal(sha(apply(result,true)),locked.dist);
const start=result.indexOf("const DATA = {");
const stop=result.indexOf("  return {a,b,rows,names};",start);
assert(start>0&&stop>start&&!result.includes("window.testing"));
assert.equal(sha(result.slice(start,stop)),locked.alignment);
const target=file("dist/current/PageFerry-Folio.html"),dir=file("dist/current");
fs.mkdirSync(dir,{recursive:true});
assert.equal(fs.realpathSync(dir),fileURLToPath(dir));
if(fs.existsSync(target))assert(fs.lstatSync(target).isFile());
if(process.argv.includes("--check")){
  assert.equal(sha(fs.readFileSync(target)),sha(result));
}else{
  fs.writeFileSync(target,result,{encoding:"utf8"});
}
console.log(JSON.stringify({reader:sha(result),base:locked.dist,alignment:locked.alignment,
  logic:sha(lib),samples:fixtures.map(sha)}));
