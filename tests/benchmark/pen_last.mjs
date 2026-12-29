// Follow-up on a frozen public corpus. Only use the original PDF pair.
// Fixtures and scoring keys stay in the host process. No supplied page map.
import {chromium} from "playwright";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
const data=path.resolve(process.env.PF_LAB||"local/round05/digits");
const check=(ok,label)=>{if(!ok)throw Error(label)};
const hash=blob=>createHash("sha256").update(blob).digest("hex");
const qa=fs.readFileSync(path.join(data,"..","test66.html"),"utf8");
const pin=JSON.parse(fs.readFileSync(path.join(data,"extension66.json"),"utf8"));
const sha=hash(qa);
check(sha===pin.test,"unknown build");
const i=qa.lastIndexOf("</script>");
check(i>=0,"QA");
const runner=path.join(data,"order-trial.html");
const probe=`
window.testing.sheetReport=async()=>({
  kept:project.rows.filter(r=>r.action==="keep").length,
  automatic:project.rows.filter(r=>r.action==="keep"&&r.byRule).length,
  confirmed:project.rows.filter(r=>r.action==="keep"&&r.manual).length,
  groups:project.rows.length,
  pending:project.rows.filter(r=>!r.action).map(r=>[r.status,r.reason,r.strokes.length]),
  pdf:project.rows.some(r=>r.action==="keep")?await to64(await writeCopy(project)):null
});`;
fs.writeFileSync(runner,qa.slice(0,i)+"\n"+probe+qa.slice(i));
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const prefix=process.argv[2];
check(["mzPF","mzPS"].includes(prefix),"group");
try{
  for(const key of Array.from({length:14},(_,i)=>prefix+String(i+1).padStart(2,"0"))){
    const folder=method=>path.join(data,"outputs",method,key);
    if(["pf066","pf066_order"].every(method=>fs.existsSync(path.join(folder(method),"run.json"))))continue;
    const args=["old","new"].map(k=>path.join(data,"pairs",key,k+".pdf"));
    const input_sha256=args.map(k=>hash(fs.readFileSync(k)));
    check(JSON.stringify(pin.inputs[key])===JSON.stringify(input_sha256),"unknown pair");
    const ctx=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width:1366,height:880}});
    try{
      const p=await ctx.newPage();
      const t=Date.now(),attempts=[];
      ctx.on("request",r=>{if(/^https?:/i.test(r.url()))attempts.push(1)});
      p.on("pageerror",()=>attempts.push(1));
      p.setDefaultTimeout(150000);
      await p.goto(pathToFileURL(runner).href);
      await p.waitForFunction(()=>!!window.testing?.sheetReport);
      await p.locator("#pairInput").setInputFiles(args);
      await p.locator("#autoSafe").check();await p.locator("#start").click();
      await p.locator("#work").waitFor();
      await p.locator("#trackN").waitFor();
      const save=(method,s,actions)=>{
        const out=folder(method),f=path.join(out,"run.json");
        if(fs.existsSync(f))return;
        fs.mkdirSync(out,{recursive:true});
        const {pdf,...stats}=s;
        const record={tool:method,input_sha256,key,ok:true,actions,stats,qa:sha,sec:(Date.now()-t)/1000,out:{}};
        if(pdf){
          const raw=Buffer.from(pdf,"base64");
          fs.writeFileSync(path.join(out,"raw.pdf"),raw);
          record.out["raw.pdf"]=hash(raw);
        }
        check(!attempts.length,"page error or attempted web request");
        fs.writeFileSync(f,JSON.stringify(record));
      };
      const a=await p.evaluate(()=>window.testing.sheetReport());
      check(a.kept===a.automatic&&!a.confirmed,"unexpected choice");
      save("pf066",a,0);
      // The first unresolved group is already selected. In the negative
      // control do not assert that order was preserved; measure availability.
      let offered=await p.locator("#inspectOrder").isVisible(),steps=0;
      if(prefix==="mzPF"&&offered){
        await p.locator("#inspectOrder").click();
        await p.locator("#acceptSheetOrder").click();steps=1;
      }
      const b=steps?await p.evaluate(()=>window.testing.sheetReport()):a;
      check(b.kept===a.automatic+b.confirmed&&a.automatic===b.automatic,"class");
      save("pf066_order",{...b,offered},steps);
      console.log(key,a.kept,b.kept,b.confirmed,offered,steps);
    }finally{await ctx.close()}
  }
}finally{await browser.close()}
