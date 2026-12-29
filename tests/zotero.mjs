// Public or generated PDFs only. Test the delivered HTML, not its QA sibling.
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {createRequire}from"node:module";
const {PDFDocument,PDFName}=createRequire(path.resolve("package.json"))("./node_modules/pdf-lib/dist/pdf-lib.min.js");
const root=path.resolve(process.argv[2]||"local/round05/zotero-study/inputs");
const out=path.resolve(process.argv[3]||"qa/zotero-app");
const app=path.resolve(process.argv[4]||"dist/PageFerry-Zotero.html");
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[];
fs.mkdirSync(out,{recursive:true});
try{
  for(const width of [1420,375]){
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",acceptDownloads:true,viewport:{width,height:width===375?812:1000}});
    ctx.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("http")});
    for(const [a,b,flag]of [["dual","cover",true],["old","cover",false],["old","cover",true]]){
      const p=await ctx.newPage();
      const name=[a,width,flag?"on":"off"].join("-");
      const el=k=>p.locator("#"+k);
      p.on("pageerror",error=>errors.push([name,error.name]));
      p.on("dialog",dialog=>{errors.push([name,"unexpected modal"]);void dialog.dismiss()});
      p.setDefaultTimeout(88000);
      const capture=async label=>{
         assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
         await p.screenshot({path:path.join(out,name+"-"+label+".png")});
      };
      try{
        await p.goto(pathToFileURL(app).href);
        await el("home").waitFor();assert.equal(await p.evaluate(()=>typeof window.testing),"undefined");
        await el("fileA").setInputFiles(path.join(root,a+".pdf"));
        await el("fileB").setInputFiles(path.join(root,b+".pdf"));
        await el("autoSafe").check();await el("start").click();await el("work").waitFor();
        await el("exportBtn").click();
        await el("savePDF").waitFor();
        await el("useZotero").waitFor();
        assert.equal(await el("useZotero").isChecked(),false);
        const msg=await el("useZotero").locator("..").innerText();
        assert.ok(!msg.includes("Public alias")&&!msg.includes("<svg")&&!msg.includes("onload="));
        if(a==="dual")assert.ok(msg.includes("专用署名与 PDF 显示不同"));
        if(flag)await el("useZotero").check();
        await capture("confirm");
        const proof=flag&&a==="old";
        if(proof){
          await el("proof").click();
          await el("proofSave").waitFor();
          await capture("view");
        }
        const event=p.waitForEvent("download");
        await el(proof?"proofSave":"savePDF").click();
        const dest=path.join(out,name+".pdf");
        await (await event).saveAs(dest);
        const pdf=await PDFDocument.load(fs.readFileSync(dest));
        let n=0,tags=0,author=0;
        for(const pg of pdf.getPages()){
          const ls=pg.node.Annots();
          if(!ls)continue;
          for(let i=0;i<ls.size();i++){
            const a=ls.lookup(i);
            const read=k=>a.lookup(PDFName.of(k));
            if(!["Highlight","Underline","Text","Square","Ink","FreeText"].includes(read("Subtype")?.decodeText()))continue;
            n++;tags+=Number(!!read("Zotero:Tags"));author+=Number(!!read("Zotero:AuthorName"));
          }
        }
        console.log(name,n,author,tags);
        assert.ok(n>0);if(flag)assert.ok(author>0&&tags>0);else assert.ok(author===0&&tags===0);
      }catch(e){
        errors.push([name,String(e).slice(0,157)]);
        await p.screenshot({path:path.join(out,name+"-failed.png")});
      }finally{await p.close()}
    }
    await ctx.close();
  }
}finally{await browser.close()}
console.log("validation",errors);assert.deepEqual(errors,[]);
