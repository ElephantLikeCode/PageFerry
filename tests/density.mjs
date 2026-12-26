// Compare the same decision at matching desktop and narrow viewport sizes.
// Counts visible non-whitespace DOM characters in the reading column.
// The queue, toolbar, canvas pixels and dialog are deliberately not counted.
import {chromium} from 'playwright';
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
const before=process.argv[2], after=process.argv[3]||"dist/PageFerry.html";
assert.ok(before&&fs.statSync(before).isFile(),"Give the path to the archived 0.2 HTML");
const dest="qa/folio";fs.mkdirSync(dest,{recursive:true});
const results={};
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
try{
 for(const [version,file] of [["0.2",before],["0.3",after]]){
  const p=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1280,height:720}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(file)).href);
  await p.locator("#deskDemo").click();
  await p.locator('[data-row="7"].active').waitFor();
  if(version==="0.2")await p.locator("#canvasnew[data-ready]").waitFor();
  results[version]=[];
  for(const [width,height] of [[1280,720],[390,844]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(400);
   const m=await p.locator("#focus").evaluate(root=>{
     const panel=root.getBoundingClientRect();
     const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
     const inBox=(box,x,y)=>x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
     let visible=0,all=0;
     const r=document.createRange();
     for(let node=walker.nextNode();node;node=walker.nextNode()){
       const parent=node.parentElement;
       if(parent.closest("svg")||getComputedStyle(parent).visibility!=="visible")continue;
       let start=0;
       for(const c of node.textContent){
         r.setStart(node,start);start+=c.length;r.setEnd(node,start);if(!c.trim())continue;
         const rect=r.getBoundingClientRect();if(!rect.width||!rect.height)continue;
         all++;
         const x=(rect.left+rect.right)*.5, y=(rect.top+rect.bottom)*.5;
         if(inBox(panel,x,y)&&root.contains(document.elementFromPoint(x,y)))visible++;
       }
     }
     return {visible,all,canvases:root.querySelectorAll("canvas[data-ready]").length,
       overflow:Math.max(0,root.scrollHeight-root.clientHeight)};
   });
   assert.ok(m.visible>40);
   results[version].push({width,height,...m});
  }
  await p.close();
  assert.deepEqual(errors,[]);
 }
 for(const i of [0,1])assert.ok(results["0.3"][i].all<results["0.2"][i].all);
 fs.writeFileSync(dest+"/density.json",JSON.stringify(results,null,2));console.log(JSON.stringify(results));
}finally{await browser.close()}
