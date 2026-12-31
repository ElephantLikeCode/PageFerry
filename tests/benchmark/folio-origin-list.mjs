// Post-hoc usability audit. Exercise a shipped reader without injecting
// evaluation labels into the page. Save only item numbers and UI actions.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {readList} from "./folio-open-list.mjs";
import {chromium} from "playwright";

const root=fileURLToPath(new URL("../../",import.meta.url));
const hash=p=>createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const json=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const args=process.argv.slice(2);
const previous=args[3]==="--previous";
if(args.length!==3&&!(args.length===4&&previous))throw new Error("Expected WORDS ORDINARY OUTPUT_DIR [--previous]");
const target=path.resolve(args[2]);
fs.mkdirSync(target,{recursive:true});
const registry=path.join(root,"docs/folio/sections.json");
assert.equal(hash(registry),"fd4e1fd2ea2601f2b9eb31e94372180ec66de7f8003cbadb6c899f7a42c71d7c");
const inputs=json(registry).tasks;
const site=path.join(root,previous?"qa/PageFerry-Origins.html":"qa/PageFerry-Voices.html");
const stamp=hash(site);
assert.equal(stamp,previous?"e918592cea71053222336c3205940a6faf0ab231852f70fb37e774c88a26524e":"33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe");
const report={format:"pageferry-origin-list-1",reader:stamp,tasks:inputs,cases:{}};
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});

try{
  for(const [task,folder] of [["words",args[0]],["ordinary",args[1]]]){
    const ready=path.join(folder,"ready.json");
    assert.equal(hash(ready),inputs[task]);
    const records=json(ready).records;
    const keys=Object.keys(records).sort();
    assert.equal(keys.length,72);
    const bucket=report.cases[task]={};
    for(const id of keys){
      assert(/^gu\d\d$/.test(id));
      assert.equal(hash(site),stamp);
      const pair=path.join(folder,"pairs",id);
      const lock=path.join(pair,"lock.json");
      assert.equal(hash(lock),records[id].lock);
      const cfg=json(lock);
      assert.equal(cfg.personal,false);
      const pdf=["old.pdf","new.pdf"].map(s=>path.join(pair,s));
      assert.deepEqual(pdf.map(hash),cfg.input_sha256);
      const file=path.join(target,task+"-"+id+".json");
      if(!fs.existsSync(file)){
        console.log(task,id,"open");
        const item=await readList(browser,site,pdf,cfg.n);
        fs.writeFileSync(file,JSON.stringify({stamp,lock:records[id].lock,item}),{flag:"wx"});
      }
      const saved=json(file);
      assert.equal(saved.stamp,stamp);
      assert.equal(saved.lock,records[id].lock);
      assert.equal(saved.item.codes.length,cfg.n);
      bucket[id]=saved.item;
      console.log(task,id,saved.item.kept,saved.item.codes.replaceAll(".","")||"-");
    }
  }
  const output=path.join(target,"list.json"),bytes=JSON.stringify(report,null,2)+"\n";
  if(fs.existsSync(output))assert.equal(fs.readFileSync(output,"utf8"),bytes);
  else fs.writeFileSync(output,bytes,{flag:"wx"});
  console.log("verified",hash(output),stamp);
}finally{await browser.close()}
