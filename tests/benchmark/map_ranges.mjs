// This is an external adapter to the unmodified range transfer functions.
// Neither the plugin nor the adapter has access to the target rectangles.
import {prepareAnnotationTransfer} from "./extras/mapped.ts";
import fs from "node:fs";
import assert from "node:assert/strict";
const [src,out]=process.argv.slice(2),plan=JSON.parse(fs.readFileSync(src,"utf8")),results={};
for(const [group,inputs]of Object.entries(plan)){
  const outputs=results[group]={};
  for(const [file,task]of Object.entries(inputs)){
    const panel=outputs[file]={ranges:{},per_record:{}};
    for(const j of task.jobs){
      const start=j.page,end=j.destination;
      const x=j.boxes;
      const rect=[Math.min(...x.map(r=>r[0])),Math.min(...x.map(r=>r[1])),
        Math.max(...x.map(r=>r[2])),Math.max(...x.map(r=>r[3]))];
      const old={id:j.id,page:start,anchor:rect,anchorRects:x,markOnly:true,text:j.id,
        pinned:true,collapsed:true,side:"right",createdAt:1,updatedAt:1};
      for(const mode of ["ranges","per_record"]){
        const rules=mode==="ranges"?task.manual:[{sourceFrom:start,sourceTo:start,targetFrom:end}];
        try{
          const result=prepareAnnotationTransfer([old],rules,task.a,task.b,2);
          const [row]=result.annotations;
          assert.equal(result.annotations.length,1);
          assert.equal(row.text,j.id);
          assert.equal(result.sourceIds[0],j.id);
          panel[mode][j.id]={page:row.page,boxes:row.anchorRects};
        }catch(e){
          if(!String(e.message).includes("旋转方向不同"))throw e;
          panel[mode][j.id]=null;
        }
      }
    }
  }
}
fs.writeFileSync(out,JSON.stringify(results)+"\n");
