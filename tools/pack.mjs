// One deterministic artifact, including character maps and the PDF worker.
// Modified build of pdf.js (Apache-2.0). See THIRD_PARTY_NOTICES below.
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const root = fileURLToPath(new URL("../",import.meta.url));
const read = p=>fs.readFileSync(path.join(root,p));
const source = p=>read(p).toString("utf8").replace(/\r\n/g,"\n");
const has = p=>fs.existsSync(path.join(root,p));
const packed = data=>gzipSync(data,{level:7}).toString("base64");
const pdf = "node_modules/pdfjs-dist/";
const lib = "node_modules/pdf-lib/";
const manifest=JSON.parse(source("package.json"));
for(const [name,p] of [["pdfjs-dist",pdf],["pdf-lib",lib]]) {
  const got=JSON.parse(source(p+"package.json")).version;
  if(got!==manifest.dependencies[name]) throw Error("Verify PDF API before upgrading "+name+" ("+got+")");
}
let worker = source(pdf+"build/pdf.worker.mjs");
function extend(needle,replacement){
  if(worker.split(needle).length!==2)throw Error("PDF.js glyph hook mismatch: "+needle);
  worker=worker.replace(needle,()=>replacement);
}
// Retain glyph origin and advance from the actual PDF text matrix. The
// transformation belongs inside the existing glyph loop: character spacing,
// embedded widths, subset fonts and TJ displacements are already resolved.
const init="const trm = textContentItem.transform = getCurrentTextTransform();";
extend(init,init+"\n      textContentItem.pf = [];");
const begin="const textChunk = ensureTextContentItem();";
extend(begin,begin+"\n        const pfStart = getCurrentTextTransform();");
const end="const glyphUnicode = glyph.unicode;";
extend(end+"\n        if (saveLastChar",end+
  "\n        const pfEnd = getCurrentTextTransform();"+
  "\n        textChunk.pf.push([glyphUnicode,pfStart[4],pfStart[5],pfEnd[4],pfEnd[5],pfStart[2],pfStart[3]]);"+
  "\n        if (saveLastChar");
extend("str: bidiResult.str,","str: bidiResult.str,\n        pf: textChunk.pf,");
// PDF.js normalizes markup to axis-aligned boxes for display and does not
// expose /NM. Preserve the actual eight coordinates and persistent annotation
// name separately. This also avoids assuming the order of annotations.
const tag="annotationType: AnnotationType[subtype?.toUpperCase()],";
extend(tag,tag+"\n      pfName: typeof dict.get('NM')==='string'?stringToPDFString(dict.get('NM')):null,"+
  "\n      pfSubject: typeof dict.get('Subj')==='string'?stringToPDFString(dict.get('Subj')):'',"+
  "\n      pfOpacity: typeof dict.get('CA')==='number'?dict.get('CA'):null,"+
  "\n      pfQuad: (()=>{ const q=dict.getArray('QuadPoints'); return Array.isArray(q)&&q.length%8===0&&q.every(Number.isFinite)?q:null })(),");
worker="// PageFerry: modified to carry glyph advances alongside text items.\n"+worker;
const files={}, licenses=[];
for(const dir of ["standard_fonts","cmaps","wasm"]) {
  for(const name of fs.readdirSync(path.join(root,pdf,dir)).sort()){
    const rel=pdf+dir+"/"+name;
    if(name.startsWith("LICENSE")) licenses.push(rel);
    else if(/\.(bcmap|ttf|pfb|wasm)$/.test(name)) files[name]=read(rel).toString("base64");
  }
}
const terms=["PageFerry • "+manifest.version,"PDF.js worker has been modified for glyph positions.",
  ...["LICENSE","THIRD_PARTY_NOTICES.md",pdf+"LICENSE",lib+"LICENSE.md",...licenses].filter(has).map(p=>p+"\n"+source(p))].join("\n\n");
const assets={
  module:packed(source("_build/js/release/build/bridge/bridge.js")),
  reader:packed(source(pdf+"build/pdf.min.mjs")),
  worker:packed(worker),
  writer:packed(source(lib+"dist/pdf-lib.esm.min.js")),
  files:packed(JSON.stringify(files)),
  terms:packed(terms),
};
if(has("examples/before.pdf") && has("examples/after.pdf")){
  assets.demoA=packed(read("examples/before.pdf"));
  assets.demoB=packed(read("examples/after.pdf"));
  assets.deskA=packed(read("examples/desk-old.pdf"));
  assets.deskB=packed(read("examples/desk-new.pdf"));
}
const testing=process.argv.includes("--qa");
if(!testing&&!assets.demoA)throw Error("Build the example PDFs first.");
const modules=["boot","reader","writer","review","automatic","overview","position","session","inventory","app"];
const code=modules.filter(p=>!testing||has("web/"+p+".js")).map(p=>source("web/"+p+".js")).join("\n");
const html=has("web/index.html")?source("web/index.html").replace("<!--FRONTIS-->",()=>source("web/frontis.svg")):'<!doctype html><html><meta charset="utf-8"><body><!--PAGEFERRY--></body></html>';
const css=["style","desk","panels","overview"].map(n=>source("web/"+n+".css")).join("\n");
const scripts='<style>'+css+'</style>\n<script type="module">\nconst DATA = '+JSON.stringify(assets)+';\n'+
 code+(testing?"\n"+source("tests/api.js"):"")+"\n</script>";
if(!html.includes("<!--PAGEFERRY-->")||/<\/script/i.test(code)) throw Error("Invalid app template.");
const out=html.replace("<!--PAGEFERRY-->",()=>scripts);
const fn=testing?"qa/test.html":process.argv.includes("--preview")?"qa/folio/PageFerry.html":"dist/PageFerry.html";
fs.mkdirSync(path.dirname(path.join(root,fn)),{recursive:true});
fs.writeFileSync(path.join(root,fn),out);
console.log(fn, (Buffer.byteLength(out)/1048576).toFixed(2)+" MiB",createHash("sha256").update(out).digest("hex").slice(0,16));
