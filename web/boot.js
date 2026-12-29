// Everything, including fonts, CMaps and the parser worker, is embedded.
// Dependencies start only when needed. No server or local persistent storage.
const from64 = text => Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) :
  Uint8Array.from(atob(text), c=>c.charCodeAt(0));
async function resource(name) {
  if(!globalThis.DecompressionStream) throw Error("请用新版 Chrome 或 Edge 打开页渡。");
  const compressed = new Blob([from64(DATA[name])]).stream();
  const stream = compressed.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const stringOf=bytes=>new TextDecoder().decode(bytes);
const jsURL=bytes=>URL.createObjectURL(new Blob([bytes],{type:"text/javascript"}));
let runtime;
function engine() {
  return runtime ||= (async()=>{
    const [coreURL,pdfURL,workerURL,libURL,bin] = await Promise.all(
      ["module","reader","worker","writer","files"].map(async name=>{
        const bytes=await resource(name);
        return name==="files"?JSON.parse(stringOf(bytes)):jsURL(bytes);
      }));
    const [core,pdf,lib]=await Promise.all([import(coreURL),import(pdfURL),import(libURL)]);
    pdf.GlobalWorkerOptions.workerSrc=workerURL;
    class LocalData {
      async fetch({filename}) {
        if(!Object.hasOwn(bin,filename)) throw Error("文件所需的字体或编码表不可用");
        return from64(bin[filename]);
      }
    }
    const load=(bytes,paths=false)=>pdf.getDocument({
      data:bytes.slice(),isEvalSupported:false,enableXfa:false,useWorkerFetch:false,
      BinaryDataFactory:LocalData,useSystemFonts:!paths,disableFontFace:paths,stopAtErrors:false,
      maxImageSize:67108864,enableHWA:false,verbosity:0
    });
    return {core,pdf,lib,load,coreURL};
  })();
}
const nextPaint = ()=>new Promise(r=>setTimeout(r,0));
const tidy = t=>String(t??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,"");
