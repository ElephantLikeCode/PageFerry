// Offline workbook, both views and the ability to undo/restore after filters.
import {run} from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const sizes=[[320,568],[340,730],[360,800],[375,812],[390,844],[412,915],[430,932],[520,821],[640,790],[650,720],[651,825],[744,980],[768,1024],[810,880],[820,1080],[830,780],[831,820],[900,780],[960,721],[1024,768],[1130,750],[1280,720],[1366,768],[1440,900],[1680,986],[1920,1080]];
await run(async page=>{
  const loc=s=>page.locator(s),id=name=>loc("#"+name),tap=name=>id(name).click();
  const row=i=>loc('[data-row="'+i+'"]');
  const on=(name,value)=>id(name).fill(value);
  const resize=async([width,height])=>page.setViewportSize({width,height});
  const errors=[];
  const check=async label=>{
    const findings=await page.evaluate(()=>{
      const bad=[];
      const w=innerWidth;
      if(document.documentElement.scrollWidth>w+1)bad.push("body");
      for(const q of [".topline","#home",".opening",".selection",".navi","#workspace","#focus",".deskPage",".papers",".paper",".witness",".readerNotes","#decision","#modalContent","#modalActions","#sidebar","#filters",".sampleIndex","#fileShelf"]){
        for(const el of document.querySelectorAll(q)){
          if(!el.clientWidth||getComputedStyle(el).visibility==="hidden")continue;
          if(el.scrollWidth>el.clientWidth+2)bad.push(q+"+("+(el.scrollWidth-el.clientWidth)+")");
        }
      }
      for(const el of document.querySelectorAll(".toptools button,.navi button,#decision button,.homeTabs button,#modalActions button,.pickAlt")){
        if(!el.clientWidth||getComputedStyle(el).visibility==="hidden")continue;
        const rect=el.getBoundingClientRect();
        if(rect.right>w+1||rect.left<-1)bad.push((el.id||el.className)+" bounds");
        if(el.closest("#decision")&&rect.bottom>innerHeight+1)bad.push(el.id+" hidden");
      }
      return bad.length?[w,...bad]:null;
    });
    if(findings)errors.push([label,findings]);
  };
  async function confirmControls(){
    assert.equal(await id("trackN").textContent(),"0");
    assert.equal(await loc("details,summary").count(),0);
  }
  const filename="海岸联合调查与环境观察组（年终修订版）—"+"Research_".repeat(11)+".pdf";
  const pdf=(name,file="before.pdf")=>({name,mimeType:"application/pdf",buffer:fs.readFileSync("examples/"+file)});
  const pair=[pdf(filename),pdf("修订 "+filename,"after.pdf")];
  await id("pairInput").setInputFiles(pair);
  assert.equal(await id("nameA").textContent(),filename);
  await tap("swap");assert.equal(await id("nameB").textContent(),filename);await tap("swap");
  for(const size of sizes){await resize(size);await check("paired")}
  await tap("readingMode");assert.ok(await id("wellB").isHidden());
  await tap("start");await id("scanQuery").waitFor();
  await on("scanQuery","阿乔");assert.equal(await loc(".scanItem").count(),3);
  for(const size of [[320,568],[390,840],[1280,740]]){await resize(size);await check("notes")}
  await tap("modalX");await tap("transferMode");await tap("start");
  await id("work").waitFor();await confirmControls();
  await page.keyboard.press("/");
  assert.equal(await page.evaluate(()=>document.activeElement.id),"listSearch");
  await on("listSearch","现场有时钟");
  assert.equal(await loc(".listItem").count(),1);
  await tap("batch");await tap("applyBatch");
  assert.equal(await id("trackN").textContent(),"1");
  await tap("undo");await confirmControls();
  await on("listSearch","找不到这个署名");
  assert.equal(await loc(".listItem").count(),0);assert.equal(await id("keep").count(),0);
  assert.ok(await id("batch").isHidden());await tap("allAgain");
  await on("listSearch","林曦");
  assert.equal(await loc(".listItem").count(),2);
  await tap("clearSearch");assert.equal(await loc(".listItem").count(),6);
  await row(1).click();await tap("textView");
  assert.ok(await id("cropnew").isHidden());
  assert.equal(await loc(".active .revision del").textContent(),"两天");
  assert.equal(await loc(".active .revision ins").textContent(),"五天");
  for(const size of sizes){await resize(size);await check("text")}
  await tap("passageView");await loc("#canvasnew[data-ready]").waitFor();
  for(const size of sizes){await resize(size);await check("passage")}
  await tap("exportBtn");
  for(const size of [[320,568],[390,844],[1280,720]]){await resize(size);await check("export")}
  await tap("modalX");await tap("restart");
  if(await loc("#modal[open]").count())await loc("#modalActions .danger").click();
  await tap("deskDemo");await id("work").waitFor();
  await loc('[data-row="7"].active').waitFor();await confirmControls();
  assert.equal(await loc(".pickAlt").count(),2);
  await tap("contextInfo");assert.ok(await loc(".witness").isVisible());await tap("modalX");
  assert.equal(await loc(".active .revision del").textContent(),"需要");
  assert.equal(await loc(".active .revision ins").textContent(),"无需");
  await tap("spreadView");
  await loc("#canvasold[data-ready]").waitFor();await loc("#canvasnew[data-ready]").waitFor();
  for(const size of sizes){await resize(size);await check("spread")}
  await resize([390,844]);await tap("textView");await check("narrow");
  await tap("openSide");await on("listSearch","取件时");
  await id("listSearch").press("Enter");
  assert.ok(!await id("sidebar").isVisible());
  assert.equal(await loc(".pickAlt").count(),2);
  await tap("zoomnew");await id("fullCanvas").waitFor();await tap("modalX");
  await tap("openSide");await tap("clearSearch");await tap("closeSide");
  await tap("skip");await tap("undo");await confirmControls();
  assert.deepEqual(errors,[],"Overflow "+JSON.stringify(errors));
  console.log("Verified "+sizes.length+" sizes, scoped batch, no-match, mobile search, both views and direct examples. No horizontal overflow.");
},{qa:false,width:1280,height:720});
