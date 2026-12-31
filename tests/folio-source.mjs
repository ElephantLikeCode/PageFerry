// Read all four cuts and every exported row independently of the display.
// Only the browser loads the MoonBit module. No PDF or network is needed.
import fs from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";

const source=new URL("../dist/evidence.html",import.meta.url);
const dataset=JSON.parse(fs.readFileSync(new URL("../docs/folio/chapters.json",import.meta.url)));
const folder=new URL("../qa/folio-source/",import.meta.url);
fs.mkdirSync(folder,{recursive:true});
const place={"=":"写对","X":"跨栏","!":"偏差","+":"重复",".":"未写"};
const cuts={
  both:["Q-QR","R-QR"],
  same:["Q-Q","R-R"],
  other:["R-Q","Q-R"],
  surviving:["R-QR","Q-QR","Q-Q","R-R"]
};
function rows(kinds){
  const expected=new Map();
  for(const [key,p] of Object.entries(dataset.jc)){
    const g=dataset.gamma[key];
    for(const [i,s] of (p.classes||[]).entries()){
      if(!kinds.includes(s))continue;
      expected.set(key+"/"+(i+1),{
        key,i,s,clicks:p.clicks,choice:p.eligible[i],
        values:[p.auto,p.group,g.auto,g.all].map(t=>place[t.raw[i]])
      });
    }
  }
  return expected;
}
const browser=await chromium.launch({channel:process.env.PAGEFERRY_BROWSER||"chrome",headless:true});
const errors=[];
try{
  for(const width of [1360,375,320,768]){
    const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width,height:width>767?944:840}});
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>errors.push(String(e)));
    page.on("request",request=>{if(/^https?:/.test(request.url()))errors.push(request.url())});
    const $=name=>page.locator("#"+name);
    await page.goto(source.href+"#source");
    await $("sourceStudy").waitFor();
    assert.equal(await $("sourceTry").getAttribute("href"),"PageFerry-Folio.html#chapters");
    const digest=createHash("sha256").update(await $("sourceData").textContent()).digest("hex");
    const hash=page.locator("footer small").filter({hasText:"出处实验数据 SHA-256"}).locator("code");
    assert.equal(await hash.innerText(),digest);
    const link=page.locator('nav a[href="#source"]');
    for(const [mode,roles] of Object.entries(cuts)){
      if(mode!=="both")await $("sourceMode").selectOption(mode);
      const expected=rows(roles);
      const keys=[...new Set([...expected.values()].map(t=>t.key))];
      const title=keys.length+" 篇论文中的 "+expected.size+" 条高亮";
      await page.getByRole("heading",{name:title,exact:true}).waitFor();
      assert.equal(await link.getAttribute("aria-current"),"page");
      assert(await $("generalControls").isHidden()&&await $("results").isHidden());
      const summary=await $("sourceBody").locator("tr").evaluateAll(lines=>lines.map(row=>
        Array.from(row.querySelectorAll("td"),x=>Number(x.textContent))));
      const count=(i,...names)=>[...expected.values()].filter(r=>names.includes(r.values[i])).length;
      assert.deepEqual(summary,[0,1,2,3].map(i=>[
        count(i,"写对"),count(i,"跨栏"),count(i,"偏差","重复"),count(i,"未写")
      ]));
      assert.deepEqual(await $("sourcePaper").locator("option").evaluateAll(all=>all.map(o=>o.value)),keys);
      await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(()=>scrollTo(0,0));
      if(mode==="both"||mode==="other"){
        await page.screenshot({path:fileURLToPath(new URL(mode+"-"+width+".png",folder)),animations:"disabled"});
      }
      const bad=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
        "#sourceStudy,nav a,#sourceStudy th,#sourceStudy td,#sourceStudy select,#sourceStudy button"
      )].filter(n=>n.clientWidth&&(n.scrollWidth>n.clientWidth+1||
        (n.matches("nav a")&&n.clientHeight-parseFloat(getComputedStyle(n).paddingTop)-
        parseFloat(getComputedStyle(n).paddingBottom)>1.4*parseFloat(getComputedStyle(n).lineHeight))))
        .map(t=>[t.localName,t.textContent.slice(0,18),t.scrollWidth,t.clientWidth]));
      assert.deepEqual(bad,[],mode+" "+width+" "+JSON.stringify(bad));
      for(const key of width===1360?keys:[keys[0],keys.at(-1)]){
        await $("sourcePaper").selectOption(key);
        const visible=await $("sourceItems").locator("tr").evaluateAll(list=>list.map(row=>[
          row.querySelector("th").textContent,...Array.from(row.querySelectorAll("td"),el=>el.textContent)
        ]));
        assert.deepEqual(visible,[...expected.values()].filter(t=>t.key===key).map(t=>[
          "第 "+(t.i+1)+" 条"+(t.s[0]==="R"?"审稿意见":"回复引文"),...t.values
        ]));
      }
      const download=page.waitForEvent("download");
      await $("sourceCsv").click();
      const file=await download;
      assert.equal(file.suggestedFilename(),"PageFerry-source-"+mode+".csv");
      const content=fs.readFileSync(await file.path(),"utf8");
      assert(content.startsWith("\ufeff"));
      const [header,...lines]=content.trim().split(/\r?\n/);
      assert.equal(header.split(",").length,13);
      assert.equal(lines.length,expected.size);
      for(const row of lines){
        const cells=row.split(",");
        assert.equal(cells.length,13);
        const key=cells[0]+"/"+cells[4];
        assert(expected.has(key));
        const item=expected.get(key);
        assert.deepEqual(cells.slice(7,11),item.values);
        assert.equal(cells[5],item.s[0]==="Q"?"回复引文":"审稿意见");
        assert.equal(cells[6],{Q:"回复引文",R:"审稿意见",QR:"两边都有"}[item.s.slice(2)]);
        assert.equal(cells[11],{g:"可勾选",r:"仅对读",".":"未列入"}[item.choice]);
        assert.equal(cells[12],String(item.clicks));
        assert(!cells.some(v=>/^[=+@-]/.test(v)));
        expected.delete(key);
      }
      assert.equal(expected.size,0);
    }
    await page.locator('nav a[href="#breaks"]').click();
    await $("breakSection").waitFor();
    assert(await $("sourceStudy").isHidden());
    await link.click();
    await $("sourceStudy").waitFor();
    assert.equal(await $("sourceMode").inputValue(),"both");
    assert(await $("error").isHidden());assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,"paired rows, stratum counts, navigation and CSV verified");
  }
}finally{await browser.close()}
