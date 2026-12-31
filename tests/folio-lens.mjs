// The pictures in the spread must be the actual visible ink. The synthetic
// catalogue splits its first selection across two lines in just one edition.
import {chromium} from "playwright";
import {PDFDocument,PDFName} from "pdf-lib";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";

const root=new URL("../",import.meta.url);
const folder=fileURLToPath(new URL("qa/folio-lens/",root));
fs.mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});

function bands(canvas){
  const {width:w,height:h}=canvas;
  const data=canvas.getContext("2d").getImageData(0,0,w,h).data;
  let last=-10,lines=0;
  for(let y=0;y<h;y++){
    let warm=0;
    for(let x=0,i=y*w*4;x<w;x++,i+=4){
      if(data[i]>228&&data[i+1]>160&&data[i+1]-data[i+2]>66)warm++;
    }
    // Ignore isolated warm edge pixels on antialiased type. Even the
    // shortest highlighted fragment in this example spans > 10% of a row.
    if(warm<w*.06)continue;
    if(y>last+3)lines++;
    last=y;
  }
  return lines;
}
async function run(width){
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width>800?824:747}});
  const errors=[];
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,48))});
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(28000);
  const $=id=>page.locator("#"+id);
  const click=async id=>$(id).click();
  const wait=async()=>{
    for(const side of ["Old","New"])await $("lens"+side).locator("canvas[data-ready=yes]").waitFor();
    assert.deepEqual(errors,[]);
  };
  const frame=async tag=>{
    await page.evaluate(()=>document.fonts.ready);
    const outside=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#modal,#modalContent,#modalActions,.lensNav,.lensRuler,.lensMeta,.lensPair,.lensSwatches,.proofTools,.proofPager"
    )].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className));
    assert.deepEqual(outside,[],tag+" "+width);
    await page.screenshot({path:folder+tag+"-"+width+".png"});
  };
  const start=async()=>{
    await click("exportBtn");await click("proof");
    await page.locator("#fullCanvas[data-ready=yes]").waitFor();
    await frame("page");
    await click("showLens");await wait();
  };
  await page.goto(new URL("dist/index.html#proofs",root).href);
  for(const button of ["proofChoose","proofChoose","proofChoose","proofApply"])await click(button);
  await start();
  assert.equal(await $("lensMark").locator("option").count(),3);
  assert.equal(await $("lensPrev").isDisabled(),true);
  assert.equal(await $("lensOld").locator("canvas").evaluate(bands),2);
  assert.equal(await $("lensNew").locator("canvas").evaluate(bands),1);
  assert.match(await $("lensNote").innerText(),/水印/);
  await frame("open");
  const variant=async mode=>{
    await page.locator('[data-proof-shade="'+mode+'"]').click();
    await page.locator('#lensNew canvas[data-view="'+mode+'"]').waitFor();
    assert.equal(await page.locator('[data-proof-shade="'+mode+'"]').getAttribute('aria-pressed'),"true");
  };
  const keep=type=>page.evaluate(name=>{
    const c=document.querySelector("#lensNew canvas");
    window[name]=c.getContext("2d").getImageData(0,0,c.width,c.height);
  },type);
  await keep("savedView");
  await variant("before");
  assert.equal(await $("lensNew").locator("canvas").evaluate(bands),0);
  assert.equal(await $("lensOld").locator("canvas").evaluate(bands),2);
  assert.match(await $("lensNewTitle").innerText(),/原件/);
  await keep("plainView");
  await variant("contrast");
  const verify=await page.evaluate(()=>{
    const canvas=document.querySelector("#lensNew canvas");
    const dest=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
    const a=window.plainView,b=window.savedView;
    if([a,b].some(v=>v.width!==canvas.width||v.height!==canvas.height))throw Error("misaligned crop");
    let n=0,bad=0,dark=0,pale=0;
    for(let i=0;i<dest.length;i+=4){
      const expected=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),
        Math.abs(a.data[i+2]-b.data[i+2]))>=32;
      const l=Math.floor((77*a.data[i]+150*a.data[i+1]+29*a.data[i+2]+128)/256);
      const blue=dest[i]===234-Math.floor((218*l+127)/255)&&
        dest[i+1]===244-Math.floor((179*l+127)/255)&&dest[i+2]===255-Math.floor((143*l+127)/255);
      if(expected&&l>220)dark++;
      if(expected&&l<100)pale++;
      const grey=dest[i]===dest[i+1]&&dest[i]===dest[i+2]&&dest[i]>=164;
      if(expected)n++;
      if((expected?!blue:!grey)||dest[i+3]!==255)bad++;
    }
    return {n,bad,dark,pale};
  });
  assert.equal(verify.bad,0);
  assert(verify.n>120&&verify.dark>80&&verify.pale>32,JSON.stringify(verify));
  assert.match(await $("lensDescription").innerText(),/相邻批注/);
  await frame("contrast");
  await variant("after");
  assert.equal(await page.evaluate(()=>{
    const c=document.querySelector("#lensNew canvas");
    const data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
    return data.every((v,i)=>v===window.savedView.data[i]);
  }),true);
  await variant("contrast");
  await click("lensNext");await wait();
  assert.equal(await $("lensNew").locator("canvas").getAttribute("data-view"),"after");
  assert.equal(await $("lensDescription").isVisible(),false);
  assert.match(await $("lensNote").innerText(),/照片/);
  for(const i of [2,3,1,0]){
    const region=page.locator('#lensBook [data-end="'+i+'"]');
    await region.click();await wait();
    assert.equal(await region.getAttribute("aria-pressed"),"true");
    if(i===2)await frame("edge");
  }
  await $("lensMark").selectOption("2");await wait();
  assert.equal(await $("lensNext").isDisabled(),true);
  assert.match(await $("lensNote").innerText(),/举例/);
  await click("lensPrev");await wait();
  await click("lensPage");
  await page.locator("#fullCanvas[data-ready]").waitFor();
  await click("proofFlip");
  await page.waitForFunction(()=>document.getElementById("proofLabel").innerText.includes("写入前"));
  await click("showLens");await wait();
  assert.equal(await $("lensMark").inputValue(),"1");
  await click("lensEdit");
  assert.equal(await $("modal").isVisible(),false);
  assert.match(await $("counter").innerText(),/^2\s*\/\s*3$/);
  assert.equal(await $("trackN").innerText(),"3");
  await start();
  // Leave in the middle of a render. A stale frame must not replace a
  // later selection or change the approved set.
  await page.evaluate(()=>{
    const move=id=>document.getElementById(id).click();
    document.querySelector('[data-proof-shade="contrast"]').click();
    for(const key of ["lensNext","lensNext","lensPrev","lensPage","showLens"])move(key);
  });
  await wait();
  assert.match(await $("lensNote").innerText(),/照片/);
  await page.keyboard.press("Escape");
  await $("modal").waitFor({state:"hidden"});
  await start();
  const download=page.waitForEvent("download");
  await click("proofSave");
  const dest=folder+"copy-"+width+".pdf";
  await(await download).saveAs(dest);
  const pdf=await PDFDocument.load(fs.readFileSync(dest));
  const notes=pdf.getPages()[0].node.Annots().asArray().map(r=>pdf.context.lookup(r));
  assert.equal(notes.length,3);
  for(const m of notes){
    assert.equal(String(m.get(PDFName.of("Subtype"))),"/Highlight");
    assert.equal(m.get(PDFName.of("QuadPoints")).size(),8);
  }
  assert.deepEqual(notes.map(m=>m.get(PDFName.of("Contents")).decodeText()).sort(),
    ["把水印和馆藏目录里的图样对照。","核对照片顺序，保留封套上的编号。","这组数据只是举例吗？"].sort());
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,"marks on two lines and one, both ends, rapid clicks, edit, escape, save and reread");
}
try{
  for(const width of [1360,375,768,320])await run(width);
}finally{await browser.close()}
