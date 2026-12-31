// Compare the published UI and the measured bridge on public papers.
// These browser contexts cannot make network requests. Only the input
// PDF bytes are passed to the reader, never the target locations or roles.
import {chromium} from "playwright";
import {fileURLToPath,pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import {readList} from "./folio-open-list.mjs";

const base=fileURLToPath(new URL("../../",import.meta.url));
const root=path.resolve(process.env.PF_LAB);
const site=path.join(base,"qa/PageFerry-Voices.html");
const lab=path.join(base,"qa/PageFerry-Margins.html");
const hash=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const plan=path.join(root,"plan.json");
const pilot=process.argv.includes("--pilot");
const known=pilot?"ccf77cda6d94d510323c38095dafea1ae58de7a54d11a3ad70c362005fa2f736":"2d4f087b55753a6ece9cd459451d90326e3b1e225ddfc6a1db90fc80bfc59c64";
const ready=path.join(root,"ready.json");
const reader="33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe";
const engine="24caf5b7e903950a34ad94a075a654efb808643299e2991c0d654c966c63c1c3";
const table=read(ready);
assert.equal(table.plan,known);
if(!pilot){
  assert.equal(hash(plan),known);
  assert.equal(read(plan).app,reader);
  assert.equal(read(plan).matcher,engine);
}
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});

async function exportsFor(pdf,n,out){
  const page=await browser.newPage({offline:true,locale:"zh-CN"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.name));
  page.on("request",req=>{if(/^https?:/i.test(req.url()))errors.push("unexpected request")});
  try{
    await page.goto(pathToFileURL(lab).href);
    await page.waitForFunction(()=>!!window.testing);
    const inputs=pdf.map(p=>fs.readFileSync(p).toString("base64"));
    const data=await page.evaluate(arg=>window.testing.align(arg),[...inputs,true,true]);
    assert.deepEqual(errors,[]);
    assert.equal(data.out.length,n);
    assert(!data.signed&&!data.xfdf&&!data.xfdfAll);
    const outputs={};
    for(const [key,file] of [["pdf","raw.pdf"],["pdfAll","suggested.pdf"]]){
      if(!data[key])continue;
      const dest=path.join(out,file);
      fs.writeFileSync(dest,Buffer.from(data[key],"base64"),{flag:"wx"});
      outputs[file]=hash(dest);
    }
    return outputs;
  }finally{await page.close()}
}
try{
  const keys=Object.keys(table.records).sort();
  assert.equal(keys.length,72);
  for(const key of keys){
    assert(pilot?/^gu\d\d$/.test(key):/^hr\d\d$/.test(key));
    const row=table.records[key];
    if(row.status!=="ok")continue;
    const folder=path.join(root,"pairs",key),out=path.join(root,"outputs","pf",key);
    const lock=path.join(folder,"lock.json");
    assert.equal(hash(lock),row.lock);
    const cfg=read(lock);
    assert.equal(cfg.personal,false);
    assert.equal(cfg.n,row.n);
    const pdf=["old.pdf","new.pdf"].map(s=>path.join(folder,s));
    assert.deepEqual(pdf.map(hash),[cfg.outputs["old.pdf"],cfg.outputs["new.pdf"]]);
    const stamp=path.join(out,"run.json");
    if(!fs.existsSync(stamp)){
      assert.equal(hash(site),reader);
      assert.equal(hash(lab),engine);
      const attempt=path.join(root,"attempts",key+"-"+Date.now());
      fs.mkdirSync(attempt,{recursive:true});
      const destination=path.join(attempt,"site.pdf");
      console.log(key,"open",row.n);
      try{
        const result=await readList(browser,site,pdf,cfg.n,destination);
        const outputs=await exportsFor(pdf,cfg.n,attempt);
        if(result.kept)outputs["site.pdf"]=hash(destination);
        const record={key,lock:row.lock,result,outputs,reader,engine};
        fs.writeFileSync(path.join(attempt,"run.json"),JSON.stringify(record),{flag:"wx"});
        fs.mkdirSync(path.dirname(out),{recursive:true});
        assert(!fs.existsSync(out));
        fs.renameSync(attempt,out);
      }catch(error){
        fs.writeFileSync(path.join(attempt,"error.txt"),error.name+" "+String(error.message).slice(0,300),{flag:"wx"});
        throw error;
      }
    }
    const saved=read(stamp);
    assert.equal(saved.reader,reader);
    assert.equal(saved.engine,engine);
    assert.equal(saved.lock,row.lock);
    for(const [file,h] of Object.entries(saved.outputs)){
      assert(["raw.pdf","site.pdf","suggested.pdf"].includes(file));
      assert.equal(hash(path.join(out,file)),h);
    }
    console.log(key,row.n,saved.result.kept,saved.result.codes);
  }
}finally{await browser.close()}
