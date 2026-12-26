import {run,read64} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const name=n=>path.join("qa",process.env.PF_STRESS||"shuffle",n);
await run(async page=>{
 const {out,pdf}=await page.evaluate(input=>window.testing.align(input),
    [read64(name("old.pdf")),read64(name("new.pdf")),true]);
 const rows=out.map(r=>({id:r.note,batch:r.status==="same",reason:r.reason,first:r.opts[0]?.to?.page??-1,rect:r.opts[0]?.rect||[]}));
 assert.ok(pdf,"No batch output");
 fs.writeFileSync(name("rows.json"),JSON.stringify(rows));
 fs.writeFileSync(name("written.pdf"),Buffer.from(pdf,"base64"));
 console.log("Read",out.length,"randomized selections; transferred",rows.filter(x=>x.batch).length,"eligible marks.");
});
