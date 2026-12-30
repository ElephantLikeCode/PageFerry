// The review UI must never edit the matching function or the ordered
// choices. Derive it from the marked QA reader's production companion.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import {fileURLToPath} from "node:url";

const file=p=>new URL("../"+p,import.meta.url);
const read=p=>fs.readFileSync(file(p),"utf8").replace(/\r\n/g,"\n");
const sha=v=>createHash("sha256").update(v).digest("hex");
const base=read("dist/PageFerry-Marks.html");
assert.equal(sha(base),"2b4a4075e5315d42068627c5864063c3fbbdd06a9de30fed1c9495740f2bc099");
const expected="f3b5580ee1a6505a3f6065a29b0e05d2bd5253d6a23b152c496a6dd38ad55c9a";
function verify(text){
  const start=text.indexOf("const DATA = {"),end=text.indexOf("  return {a,b,rows,names};",start);
  assert(start>0&&end>start&&!text.includes("window.testing"));
  assert.equal(sha(text.slice(start,end)),expected);
}
verify(base);
const lib=read("_build/js/release/build/bridge/places/places.js").trimEnd();
const alias=lib.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+comparePlaces\s*;?\s*};?$/);
assert(alias&&!/^(?:import|export)\b/m.test(lib.slice(0,alias.index)));
const logic="const placeEngine=(()=>{\n"+lib.slice(0,alias.index)+"\nreturn "+alias[1]+";\n})();";
const anchor="function openOverview() {",hook="  editionChoices(container,row);";
const flag='totals.wrap=(totals.wrap||0)+1;';
const select='current==="wrap"&&v.words.length===2';
const entries='wrap:"断词换行",pagination:"页首数字"';
const style="</style></head>";
// All four text markup styles can use the comparison desk. A line
// may be an editorial instruction, so keep its decision on the page.
const finder=read("_build/js/release/build/bridge/locate/locate.js").trimEnd();
const locate=finder.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+locatePrinted\s*;?\s*};?$/);
assert(locate&&!/^(?:import|export)\b/m.test(finder.slice(0,locate.index)));
const engine="const locateEngine=(()=>{\n"+finder.slice(0,locate.index)+"\nreturn "+locate[1]+";\n})();";
const find="async function findTarget(){",manual='  listen("runSearch",search);';
const band=read("_build/js/release/build/bridge/strip/strip.js").trimEnd();
const strip=band.match(/export\s*{\s*([A-Za-z0-9_$]+)\s+as\s+printedLine\s*;?\s*};?$/);
assert(strip&&!/^(?:import|export)\b/m.test(band.slice(0,strip.index)));
const baseline="const stripEngine=(()=>{\n"+band.slice(0,strip.index)+"\nreturn "+strip[1]+";\n})();";
const parts=[
  [find,[engine,baseline,read("web/folio-locate.js"),read("web/folio-strip.js"),find].join("\n")],
  [manual,manual+'\n  bindPrintedSearch(row,book,()=>head||boxesMode,async(s,flags)=>{\n'+
    '    await draw(s.page,s);\n'+
    '    if(token!==modalToken||proposed!==s||!flags)return;\n'+
    '    $("positionText").append((flags&2?" 旧版有一处缺字，请对照原页。":"")+(flags&1?" 请核实行末连字符。":""));\n'+
    '  },()=>{first=null;void draw(page)});\n'+
    '  bindLineCheck(row,book,()=>head||boxesMode,s=>draw(s.page,s),()=>{first=null;void draw(page)});'],
  ['if(r.paintGap)return "文字层未收录左侧笔画。两版该处的画面一致，保留原高亮框。";',
   'if(r.ligatureEdge)return "行末两个字母共用一个字形。按整行及邻字的位移保留原标记范围。";\n    if(r.paintGap)return "文字层未收录左侧笔画。两版该处的画面一致，保留原标记范围。";'],
  ['!r.anchored||r.type!=="Highlight"||r.patch||x.parts||y.parts',
   '!r.anchored||(r.type!=="Highlight"&&!lineKind(r))||r.patch||x.parts||y.parts'],
  ['originalCandidate(r)&&r.type==="Highlight"&&r.anchored&&',
   'originalCandidate(r)&&(r.type==="Highlight"||lineKind(r))&&r.anchored&&'],
  ['if(r.type!=="Highlight"||!chosen(r)||r.action==="drop")continue;',
   'if(!SUPPORTED.includes(r.type)||!chosen(r)||r.action==="drop")continue;'],
  ['memo.label!=="same"?mismatchHint(memo.label):',
   'memo.label!=="same"?mismatchHint(memo.label):lineKind(r)?"请对照原页核实标记意图":'],
  ['请留意高亮附近的变化。','请留意标记附近的变化。'],
  ['<small>第 \'+(r.from.page+1)+\' → \'+(chosen(r).page+1)+\' 页</small>',
   '<small>\'+({Underline:"下划线 · ",Squiggly:"波浪线 · ",StrikeOut:"删除线 · "}[r.type]||"")+\'第 \'+(r.from.page+1)+\' → \'+(chosen(r).page+1)+\' 页</small>'],
  [anchor,[logic,read("web/folio-places.js"),anchor].join("\n")],
  [hook,hook+"\n  compareLink(container,row);"],
  [flag,flag+'\n    if(canSeePlaces(r))totals.places=(totals.places||0)+1;'],
  [select,select+'||current==="places"&&canSeePlaces(v.r)'],
  [entries,'places:"多处匹配",'+entries],
  [style,read("web/folio-places.css")+read("web/folio-locate.css")+style]
];
function transform(text,reverse=false){
  for(const [a,b]of parts){
    const x=reverse?b:a;
    const i=text.indexOf(x);
    assert(i>0&&i===text.lastIndexOf(x),a);
    text=text.slice(0,i)+(reverse?a:b)+text.slice(i+x.length);
  }
  return text;
}
const result=transform(base);
assert.equal(sha(transform(result,true)),sha(base));
verify(result);
const preview=process.argv.includes("--preview");
const out=file(preview?"qa/PageFerry-Review.html":"dist/PageFerry-Folio.html");
if(fs.existsSync(out))assert.equal(fs.realpathSync(out),fileURLToPath(out));
if(process.argv.includes("--check")){
  assert.equal(sha(fs.readFileSync(out)),sha(result));
}else{
  if(!preview)assert(["c8199c4b97239c27eb4257418c98760dc7e15309de1f4eea84b7c9e506d1eafa",sha(result)].includes(sha(fs.readFileSync(out))));
  fs.writeFileSync(out,result);
}
console.log(JSON.stringify({build:sha(base),dist:sha(result),logic:sha(lib),alignment:expected}));
