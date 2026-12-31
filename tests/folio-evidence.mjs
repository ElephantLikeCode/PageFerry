import fs from "node:fs";
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";
import {audit,digest,groups} from "../tools/folio-latest.mjs";
import {createHash} from "node:crypto";

// Independent count from the six raw columns and the initial warning flags, without using the
// web grouping function or the compiled scorer.
const test=JSON.parse(fs.readFileSync(new URL("../docs/folio/counters.json",import.meta.url))).cohorts.test;
const filter={ordinary:null,single:"SDRAMK",inline:"D",wrapped:"K",changedBreak:"RAM",sameBreak:"S"};
const press=JSON.parse(fs.readFileSync(new URL("../docs/folio/print.json",import.meta.url))).cohorts;
const leaves=JSON.parse(fs.readFileSync(new URL("../docs/folio/leaves.json",import.meta.url))).cohorts.fresh;
const headings=JSON.parse(fs.readFileSync(new URL("../docs/folio/sections.json",import.meta.url))).roles;
const regions={leaf:["leaf"],leafWords:["leaf","single"],leafInline:["leaf","inline"],leafWrapped:["leaf","wrapped"],
  leafSame:["leaf","sameBreak"],leafChanges:["leaf","changedBreak"],
  shelf:["shelf"],shelfWords:["shelf","single"],shelfInline:["shelf","inline"],shelfWrapped:["shelf","wrapped"],
  shelfSame:["shelf","sameBreak"],shelfChanges:["shelf","changedBreak"],
  sky:["sky"],skyWords:["sky","single"],venues:["meetings"],venueWords:["meetings","single"],
  volume:["journal"],volumeWords:["journal","single"]};
const arms={plain:["trial","gammaPlain"],gamma:["trial","gamma"],forced:["trialAll","gammaAll"],within:["trial","trialAll"],
  renew:["trial","base"],renewAll:["trialAll","baseAll"]};
function testCounts(group,m){
  const [book,name]=regions[group]||[null,group];
  const rows=book==="leaf"?leaves:book?press[book]:test;
  const tag=filter[name||"ordinary"];
  let total=0,aligned=0,errors=0,held=0,unknown=0,edits=0;
  for(const row of Object.values(tag?rows.words:rows.ordinary)){
    if(row.empty||row.unavailable)continue;
    for(const [i,k] of Array.from(row.kind).entries()){
      if(tag&&!tag.includes(row.flags[i]))continue;
      const char=m==="gammaPlain"?(row.gammaFlags[i]==="P"?row.gamma[i]:"."):row[m][i];
      if(k==="E"||k==="U"){
        if(char==="+"){if(k==="U")unknown++;else edits++}
        else assert.equal(char,".");
        continue;
      }
      total++;
      if(char==="=")aligned++;else if(char===".")held++;else errors++;
    }
  }
  return {total,aligned,errors,held,unknown,edits};
}
const commas=n=>n.toLocaleString("en-US");
const report=audit();
const file=new URL("../dist/evidence.html",import.meta.url).href;
const dir=fileURLToPath(new URL("../qa/evidence/",import.meta.url));
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const errors=[],http=[];
try{
  for(const width of [1360,375,320,768]){
    const context=await browser.newContext({offline:true,locale:"zh-CN",viewport:{width,height:width>767?920:812}});
    const page=await context.newPage();
    page.setDefaultTimeout(14000);
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,112))});
    context.on("request",req=>{if(/^https?:/.test(req.url()))http.push(req.url().slice(0,80))});
    const $=id=>page.locator("#"+id);
    const rendered=async()=>{
      if(errors.length)throw Error(errors.join("\n").slice(0,330));
      await $("results").waitFor();
      assert(await $("error").isHidden());
      assert(await page.locator("nav a").evaluateAll(items=>items.every(link=>
        link.clientHeight-parseFloat(getComputedStyle(link).paddingTop)-
        parseFloat(getComputedStyle(link).paddingBottom)<1.4*parseFloat(getComputedStyle(link).lineHeight)
      )),"navigation wraps at "+width);
      const wide=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
        ...[...document.querySelectorAll("td,th,.word,button,.bar,select")].map(e=>e.scrollWidth-e.clientWidth)]);
      assert(Math.max(...wide)<=1,"overflow at "+width+" "+page.url().split("#").at(-1)+" "+Math.max(...wide));
    };
    const checkedStudy=async(group,m)=>{
      assert.equal(await $("set").inputValue(),group);
      assert.equal(await $("mode").inputValue(),m);
      const printed=Object.hasOwn(regions,group);
      const ordinary=printed?!regions[group][1]:group==="ordinary";
      assert.equal(await $("logbook").isVisible(),!printed);
      assert.equal(await $("replyProof").isVisible(),printed&&ordinary);
      assert.equal(await $("reviewProof").isVisible(),printed&&!ordinary);
      assert.equal(await $("sheetLinks").isVisible(),printed);
      assert.equal(await $("written").isVisible(),printed);
      assert.equal(await $("directions").isVisible(),printed&&/^(shelf|leaf)/.test(group)&&!ordinary);
      assert.equal(await $("route").isVisible(),group.startsWith("leaf"));
      assert.equal(await $("colourProof").isVisible(),group==="leafWords");
      if(group==="leafWords"){
        assert.deepEqual(await $("paintRows").locator("td").allTextContents(),
          m==="forced"?["0 / 486","46 / 486","0 / 486","0 / 486"]:["0 / 340","30 / 340","0 / 340","0 / 340"]);
      }
      assert.match(await $("reviewProof").locator("a").getAttribute("href"),/PageFerry-Folio\.html#proofs$/);
      assert.match(await $("replyProof").locator("a").getAttribute("href"),/PageFerry-Folio\.html#letters$/);
      assert.match(await $("logbook").locator("a").getAttribute("href"),/PageFerry-Folio\.html#logbook$/);
      assert.equal(await $("mode").locator("option:enabled").count(),6);
      for(const [i,field] of arms[m].entries()){
        const {total,aligned,errors,held,edits,unknown}=testCounts(group,field);
        assert.equal(await page.locator(".ratio").nth(i).innerText(),commas(aligned)+" / "+commas(total)+" 条");
        const actual=await page.locator(".counts").nth(i).locator("b").allTextContents();
        assert.deepEqual(actual,[aligned,errors,held].map(commas));
        if(printed){
          const wording=await $("written").innerText();
          const n=aligned+errors;
          assert(wording.includes(n?"写入 "+commas(n)+" 条，其中 "+commas(errors)+" 条有偏差（"+(100*errors/n).toFixed(2)+"%）":"没有写入"));
        }
        if(ordinary){
          const p=await $("extras").locator("p").nth(i+1).innerText();
          assert(p.includes("改写处写入 "+commas(edits)+" / "));
          assert(p.includes("目标未知处写入 "+commas(unknown)+" / "));
        }
      }
    };
    await page.goto(file);
    await rendered();
    assert.deepEqual(JSON.parse(await $("imprints").textContent()),test);
    const printJson=await $("printData").textContent();
    assert.deepEqual(JSON.parse(printJson),Object.fromEntries(["meetings","journal","sky","shelf"].map(k=>[k,press[k]])));
    assert.equal(createHash("sha256").update(printJson).digest("hex"),await page.locator("footer small").filter({hasText:"上一轮数据 SHA-256"}).locator("code").innerText());
    const leafJSON=await $("leafData").textContent(),payload=JSON.parse(leafJSON);
    assert.equal(createHash("sha256").update(leafJSON).digest("hex"),await page.locator("footer small").filter({hasText:"新一轮数据 SHA-256"}).locator("code").innerText());
    assert.deepEqual(payload.fresh,leaves);assert.deepEqual(payload.roles,headings);
    await checkedStudy("leaf","gamma");
    assert.match(await $("crossings").innerText(),/有 54 条会.*自动迁移时有 0 条.*首选时有 54 条/);
    await page.screenshot({path:dir+"journal-"+width+".png"});
    await page.locator("nav a[href='#leafWords']").click();
    await $("colourProof").waitFor();
    await checkedStudy("leafWords","renew");
    const tabs=await $("byDirection").locator("td").allTextContents();
    assert.deepEqual(tabs,["leafInline","leafWrapped","leafChanges","leafSame"].flatMap(name=>
      ["trial","gamma"].map(tool=>{
        const {aligned,errors,held}=testCounts(name,tool);
        return [aligned,errors,held].map(commas).join(" / ");
      })));
    assert.match(await $("crossings").innerText(),/有 17 条会.*自动迁移时有 0 条.*首选时有 16 条/);
    assert.equal(await $("takeWords").getAttribute("href"),"#leafWords/forced");
    await $("colourProof").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"colour-"+width+".png"});
    await $("otherPaint").click();
    await page.waitForFunction(()=>document.querySelector("#mode").value==="forced");
    await checkedStudy("leafWords","forced");
    const fetchCopy=page.waitForEvent("download");
    await $("save").click();
    const copyPath=dir+"leaves-"+width+".csv";
    await(await fetchCopy).saveAs(copyPath);
    const dataset=fs.readFileSync(copyPath,"utf8").trim().split(/\r?\n/);
    assert.equal(dataset.length,670);
    assert.match(dataset[0],/旧稿所在区,对照目标区/);
    assert.equal(dataset.filter(s=>s.endsWith(",2")).length,2);
    assert.equal(dataset.filter(s=>s.includes(",审稿意见,作者回复,")).length,17);
    await $("set").selectOption("shelf");
    await page.waitForFunction(()=>document.querySelector("#mode").value==="gamma"&&
      document.getElementById("route").hidden);
    await checkedStudy("shelf","gamma");
    await page.screenshot({path:dir+"shelf-"+width+".png"});
    await $("set").selectOption("shelfWords");
    await page.waitForFunction(()=>!document.getElementById("directions").hidden);
    await checkedStudy("shelfWords","renew");
    const table=await $("byDirection").locator("td").allTextContents();
    assert.deepEqual(table,["shelfInline","shelfWrapped","shelfChanges","shelfSame"].flatMap(name=>
      ["trial","gamma"].map(tool=>{
        const {aligned,errors,held}=testCounts(name,tool);
        return [aligned,errors,held].map(commas).join(" / ");
      })));
    await rendered();
    await $("directions").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"directions-"+width+".png"});
    await $("byDirection").locator("a").first().click();
    await page.waitForFunction(()=>document.getElementById("set").value==="shelfInline");
    await checkedStudy("shelfInline","gamma");
    await $("quickCompare").locator("a[href='#shelfInline/forced']").click();
    await page.waitForFunction(()=>document.getElementById("mode").value==="forced");
    await checkedStudy("shelfInline","forced");
    await $("set").selectOption("skyWords");
    await page.waitForFunction(()=>!document.getElementById("ffProof").hidden);
    await checkedStudy("skyWords","renew");
    assert(await $("ffProof").locator("img").evaluateAll(els=>els.length===2&&els.every(e=>e.complete&&e.naturalWidth>20)));
    await $("ffProof").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"ligature-"+width+".png"});
    await page.goto(file+"#ordinary");
    await page.waitForFunction(()=>document.getElementById("set").value==="ordinary"&&document.getElementById("mode").value==="gamma");
    await rendered();
    await checkedStudy("ordinary","gamma");
    await page.screenshot({path:dir+"ordinary-"+width+".png"});
    await $("set").selectOption("single");
    await page.waitForFunction(()=>document.querySelector("#mode").value==="renew");
    await checkedStudy("single","renew");
    await rendered();
    await page.screenshot({path:dir+"single-"+width+".png"});
    assert.equal(await $("diff").isChecked(),true);
    const expected=Object.entries(test.words).filter(([,r])=>!r.empty&&r.base!==r.trial).map(([k])=>k);
    const names=await $("paper").locator("option").evaluateAll(items=>items.map(i=>i.value));
    assert.deepEqual(names,expected);
    const take=page.waitForEvent("download");
    await $("save").click();
    const rows=dir+"single-"+width+".csv";
    await(await take).saveAs(rows);
    const saved=fs.readFileSync(rows,"utf8").trim().split(/\r?\n/).slice(1);
    assert.equal(saved.length,800);
    assert(saved.some(s=>s.includes("横线移到行内")));
    assert(saved.some(s=>s.includes("横线移到行末")));
    await $("set").selectOption("inline");
    await page.waitForFunction(()=>location.hash==="#inline"&&document.querySelector("#set").value==="inline");
    await $("mode").selectOption("gamma");
    await page.waitForFunction(()=>location.hash==="#inline/gamma"&&document.querySelector("#mode").value==="gamma");
    await rendered();
    await checkedStudy("inline","gamma");
    await $("set").selectOption("distance");
    await page.waitForFunction(()=>location.hash==="#distance"&&!document.getElementById("humanReview").hidden);
    await rendered();
    assert(await $("logbook").isHidden());
    assert.equal(await $("set").inputValue(),"distance");
    assert.match(await $("humanScope").innerText(),/1 条改选第二处/);
    assert.match(await $("humanReview").locator("a").getAttribute("href"),/PageFerry-Folio\.html#reply$/);
    for(const field of ["column","gamma"]){
      const score=report.distance[field].right.primary;
      assert((await $("numbers").innerText()).includes(score.exact+" / "+score.count));
    }
    await page.screenshot({path:dir+"distance-"+width+".png"});
    await $("set").selectOption("repair");
    await page.waitForFunction(()=>document.getElementById("humanScope").textContent.includes("核对同页范围"));
    await rendered();
    await $("paper").selectOption("fu65");
    assert.match(await $("notes").innerText(),/共用字形已补齐/);
    await $("set").selectOption("extension");
    await page.waitForFunction(()=>document.getElementById("humanReview").hidden);
    const initial=await $("numbers").innerText();
    assert.equal(createHash("sha256").update(await $("records").textContent()).digest("hex"),digest);
    assert.equal(groups.external.length,48);
    assert.equal(groups.late.length,81);
    assert.equal(groups.blind.length,129);
    assert.equal(groups.retest.length,550);
    assert.equal(groups.referees.length,72);
    assert.equal(groups.follow.length,72+groups.findings.length);
    assert.equal(groups.prior.length,550+groups.follow.length);
    assert.equal(groups.proceedings.length,97);
    assert.equal(groups.exposed.length,groups.prior.length+groups.proceedings.length);
    assert.equal(groups.exposed.length,809);
    assert.equal(groups.extension.length,groups.reports.length+groups.editions.length);
    assert.equal(groups.overall.length,groups.exposed.length+groups.extension.length);
    for(const field of ["column","gamma"]){
      const value=report.extension[field].right.primary;
      assert(initial.includes(value.exact.toLocaleString("en-US")+" / "+value.count.toLocaleString("en-US")),field);
    }
    assert.equal(await $("set").inputValue(),"extension");
    assert.equal(await $("mode").inputValue(),"gamma");
    assert.match(await $("papersCount").innerText(),/按论文看/);
    assert(await $("otherPlace").isVisible());
    assert.match(await $("otherCases").innerText(),/ft08\/0052/);
    assert(await $("slipExample").isHidden());
    await page.screenshot({path:dir+width+".png"});
    const coverage=await $("proximity").innerText();
    for(const side of ["column","gamma"]){
      const p=report.extension[side].right.primary;
      assert(coverage.includes((p.exact+p.near_only).toLocaleString("en-US")+" 条"));
    }
    const off=$("numbers").locator("button.off[data-method='gamma']");
    assert.equal(await off.count(),1);
    await off.click();
    await rendered();
    assert(await $("limited").isVisible());
    assert(await $("diff").isHidden());
    const errorsShown=groups.extension.filter(p=>Array.from(p.kinds).some((t,i)=>
      "PJ".includes(t)&&!"=#.".includes(p.gamma[i]))).length;
    assert.equal(await $("paper").locator("option").count(),errorsShown);
    assert((await $("notes").locator("tbody tr").count())>0);
    await $("resetRows").click();
    assert.equal(await $("paper").locator("option").count(),groups.extension.length);
    assert(await $("limited").isHidden());
    await $("numbers").locator("button.held[data-method='column']").click();
    assert.match(await $("showing").textContent(),/未写入/);
    assert.match(await $("notes").textContent(),/未写入/);
    await $("set").selectOption("extensionWords");
    await page.waitForFunction(()=>document.getElementById("limited").hidden);
    assert.equal(await $("mode").inputValue(),"gamma");
    await $("mode").selectOption("placement");
    await page.waitForFunction(()=>document.getElementById("boundary").textContent.includes("栏宽"));
    await rendered();
    await page.evaluate(()=>{location.hash="proceedings/selection"});
    await page.waitForFunction(()=>document.getElementById("mode").value==="selection");
    await rendered();
    for(const [key,id] of [["fs38","0039"],["fs63","0062"],["fs91","0039"]]){
      await $("paper").selectOption(key);
      const note=await $("notes").innerText();
      assert(note.includes(id)&&note.includes("逐字对齐"),key);
    }
    await $("set").selectOption("conferenceWords");
    await page.waitForFunction(()=>document.getElementById("mode").value==="within");
    await rendered();
    for(const field of ["column","columnAll"]){
      const t=report.conferenceWords[field].right.primary;
      assert((await $("numbers").innerText()).includes(t.exact+" / "+t.count));
    }
    await page.evaluate(()=>{location.hash="prior/paragraph"});
    await page.waitForFunction(()=>document.getElementById("mode").value==="paragraph");
    await rendered();
    await $("paper").selectOption("fr02");
    assert.match(await $("notes").innerText(),/0019.*逐字对齐（选区下沿）/);
    await page.locator("nav a[href='#current']").click();
    const headline=report.current.column.right.primary;
    await page.waitForFunction(n=>document.getElementById("set").value==="current"&&
      document.getElementById("scope").innerText.includes(n+" 条"),headline.count.toLocaleString("en-US"));
    assert.equal(groups.current.length,groups.overall.length+groups.distance.length+
      groups.workshops.length+groups.annual.length+groups.later.length);
    assert.equal(groups.currentWords.reduce((n,p)=>n+p.kinds.length,0),report.current.column.right.joined.count);
    assert.equal(report.currentWords.column.right.primary.exact,report.current.column.right.joined.exact);
    assert.match(await $("warning").innerText(),/含开发用例/);
    await rendered();
    await page.screenshot({path:dir+"current-"+width+".png"});
    for(const id of ["workshops","annual","later","currentWords","insideWords","contextWords"]){
      await $("set").selectOption(id);
      const fmt=v=>v.toLocaleString("en-US");
      await page.waitForFunction(([g,n])=>location.hash==="#"+g&&
        document.getElementById("scope").innerText.includes(n+" 条"),
        [id,fmt(report[id].column.right.primary.count)]);
      for(const field of ["column","gamma"]){
        const stat=report[id][field].right.primary;
        assert((await $("numbers").innerText()).includes(fmt(stat.exact)+" / "+fmt(stat.count)),id+" "+field);
      }
      await rendered();
      if(id==="insideWords"){
        assert(await $("otherPlace").isHidden());
        assert(await $("slipExample").isVisible());
        assert.match(await $("slipExample").locator("a").getAttribute("href"),/PageFerry-Folio\.html#slips$/);
      }
    }
    assert(await $("otherPlace").isVisible());
    assert.match(await $("otherCases").innerText(),/ft08\/0052、fx01\/0010/);
    assert.match(await $("otherPlace").locator("a").getAttribute("href"),/PageFerry-Folio\.html#panels$/);
    const detailFile=dir+"context-"+width+".csv";
    const batch=page.waitForEvent("download");await $("save").click();
    await(await batch).saveAs(detailFile);
    const contextRows=fs.readFileSync(detailFile,"utf8").trim().split(/\r?\n/).slice(1).map(line=>line.split(","));
    assert.equal(contextRows.length,report.contextWords.column.right.primary.count);
    assert(contextRows.every(a=>a.length===18&&a[16]==="选文相同"&&a[17]));
    assert.deepEqual(contextRows.filter(a=>a[17]==="另有落点").map(a=>a.slice(0,2).join("/")),
      ["ft08/0052","fx01/0010"]);
    await $("paper").selectOption("fx01");
    assert.match(await $("notes").innerText(),/参照有分歧/);
    assert.equal(await $("notes").locator("tbody tr").count(),1);
    await $("set").selectOption("overall");
    await page.waitForFunction(()=>document.getElementById("about").innerText.includes("对 ACL 论文"));
    assert.equal(await $("set").inputValue(),"overall");
    await rendered();
    assert(await $("jointReview").isVisible());
    assert.match(await $("example").locator("a").getAttribute("href"),/PageFerry-Folio\.html#reply$/);
    const t=report.overall.notes.together;
    assert((await $("jointIntro").innerText()).includes(t.marks+" 条"));
    assert.match(await $("jointReview").locator("a").getAttribute("href"),/PageFerry-Folio\.html#together$/);
    // In these historical comparisons only the review order changed.
    for(const [key,n,prev]of [["retestWords",418,414],["findingWords",38,37],["followWords",54,53]]){
      await page.evaluate(k=>{location.hash=k+"/choices"},key);
      await page.waitForFunction(([k,total])=>document.getElementById("set").value===k&&
        document.getElementById("mode").value==="choices"&&
        document.getElementById("numbers").innerText.includes(total+" / "+total),[key,n]);
      assert((await $("numbers").innerText()).includes(prev+" / "+n));
      assert.equal(report[key].pagesAll.right.primary.exact,n);
      if(key==="findingWords"){
        await $("paper").selectOption("fr13");
        assert.match(await $("notes").innerText(),/0002/);
      }
      await rendered();
    }
    await $("set").selectOption("freshWords");
    await page.waitForFunction(()=>document.getElementById("mode").value==="accepted");
    assert.match(await $("warning").innerText(),/全收/);
    await rendered();
    assert.match(await $("numbers").innerText(),/82 \/ 82/);
    assert.match(await $("numbers").innerText(),/78 \/ 82/);
    await $("paper").selectOption("fp72");
    assert.match(await $("notes").innerText(),/0037.*逐字对齐（找回整段引文）.*未写入/);
    await $("paper").selectOption("fo29");
    assert.match(await $("notes").innerText(),/0044.*逐字对齐（按原换行重排）.*不同页/);
    await $("set").selectOption("journal");
    await page.waitForFunction(()=>document.getElementById("mode").value==="edition");
    assert(await $("diff").isChecked());
    await $("paper").selectOption("fn23");
    assert.match(await $("notes").innerText(),/0048.*未写入（重复引文）.*不同页/);
    await rendered();
    const review=page.waitForEvent("download");await $("save").click();
    const temp=dir+"journal-"+width+".csv";await(await review).saveAs(temp);
    const entries=fs.readFileSync(temp,"utf8").trim().split(/\r?\n/);
    assert.equal(entries.length,1259);
    assert.equal(entries[0].split(",")[15],"断词与落点调整");
    assert.deepEqual(entries[0].split(",").slice(16),["断词细分","保留连字符的独立复查"]);
    assert(entries.every(x=>x.split(",").length===18));
    assert(entries.some(x=>x.startsWith("fn23,0048,")&&x.split(",")[10]==="重复引文"));
    await $("set").selectOption("combined");
    await page.waitForFunction(()=>document.getElementById("scope").innerText.includes("12,181"));
    assert.match(await $("paired").innerText(),/与申报时相比/);
    await $("set").selectOption("next");
    await page.waitForFunction(()=>document.getElementById("scope").innerText.includes("1,667"));
    await rendered();
    assert.equal(await $("mode").inputValue(),"edition");
    assert.match(await $("numbers").innerText(),/1,438 \/ 1,667/);
    assert.match(await $("numbers").innerText(),/1,432 \/ 1,667/);
    await $("mode").selectOption("gamma");
    await page.waitForFunction(()=>document.getElementById("numbers").innerText.includes("1,606"));
    assert.equal(await $("mode").inputValue(),"gamma");
    assert.match(await $("numbers").innerText(),/1,606 \/ 1,667/);
    assert.match(await $("boundary").innerText(),/50 条只少了/);
    await page.locator("nav a[href='#ink']").click();
    await page.waitForFunction(()=>document.getElementById("mode").value==="published");
    await rendered();
    assert((await $("numbers").innerText()).includes(report.ink.column.right.primary.exact+" / 252"));
    assert.match(await $("numbers").innerText(),/108 \/ 252/);
    await $("mode").selectOption("amendment");
    await page.waitForFunction(()=>document.getElementById("numbers").innerText.includes("123 / 252"));
    await $("paper").selectOption("pm333");
    assert.match(await $("notes").innerText(),/0001.*逐字对齐.*少覆盖/);
    await rendered();
    await page.screenshot({path:dir+"operators-"+width+".png"});
    await $("set").selectOption("independent");
    await page.waitForFunction(()=>document.getElementById("scope").innerText.includes("2,385"));
    await $("mode").selectOption("archive");
    await page.waitForFunction(()=>document.getElementById("numbers").innerText.includes("1,977 / 2,385"));
    assert.match(await $("paired").innerText(),/多写准 16 条/);
    await $("set").selectOption("complete");
    await page.waitForFunction(()=>document.getElementById("scope").innerText.includes("9,084"));
    await rendered();
    assert((await $("boundary").innerText()).includes(report.complete.notes.dashes+" 条只少了"));
    await $("mode").selectOption("order");
    await page.waitForFunction(()=>document.getElementById("boundary").textContent.includes("换了首选位置"));
    assert(await $("diff").isChecked());
    await $("paper").selectOption("fi08");
    assert.match(await $("notes").innerText(),/原第 2 处/);
    assert.match(await $("notes").innerText(),/逐字对齐/);
    await rendered();
    const full=page.waitForEvent("download");await $("save").click();
    const all=await full,save=dir+"order-"+width+".csv";await all.saveAs(save);
    const data=fs.readFileSync(save,"utf8").trim().split(/\r?\n/);
    assert.equal(data.length,13586);
    assert.equal(data.filter(x=>x.split(",")[5]==="是").length,report.complete.notes.dashes);
    assert.equal(data.slice(1).filter(x=>x.split(",")[6]).length,report.complete.notes.moves.length);
    assert(data.some(x=>x.startsWith("fi08,0002,")&&x.split(",")[6]==="2"));
    assert.equal(data.slice(1).filter(x=>x.split(",")[7]==="是").length,report.complete.notes.points.length);
    await $("mode").selectOption("geometry");
    await page.waitForFunction(()=>document.getElementById("boundary").textContent.includes("沿用了原框"));
    assert(await $("diff").isChecked());
    assert.equal(await $("paper").inputValue(),"fk42");
    assert.equal(await $("notes").locator("tbody tr").count(),1);
    assert.match(await $("notes").innerText(),/0016.*逐字对齐（沿用原框）.*少覆盖/);
    await rendered();
    await $("set").selectOption("transfer");
    const total=report.transfer.lift.right.primary.count.toLocaleString("en-US");
    await page.waitForFunction(n=>document.getElementById("scope").innerText.includes(n+" 条"),total);
    assert.equal(await $("mode").inputValue(),"geometry");
    assert.match(await $("boundary").innerText(),/沿用了原框/);
    await rendered();
    await page.screenshot({path:dir+"transfer-"+width+".png"});
    await $("set").selectOption("relocated");
    await page.waitForFunction(()=>document.getElementById("scope").textContent.startsWith("13 条"));
    assert.equal(await $("paper").locator("option").count(),13);
    await $("paper").selectOption("ff28");
    assert.match(await $("notes").innerText(),/0036/);
    await rendered();
    await $("set").selectOption("joined");
    await page.waitForFunction(()=>document.getElementById("scope").textContent.startsWith("276 条"));
    assert((await $("numbers").innerText()).includes(report.joined.column.right.primary.exact+" / 276"));
    await rendered();
    await $("set").selectOption("older");
    await page.waitForFunction(()=>document.getElementById("scope").innerText.includes("2,553"));
    assert.equal(await $("mode").inputValue(),"gamma");
    await rendered();
    await page.locator("nav a[href='#breaks']").click();
    await page.waitForFunction(()=>document.querySelectorAll(".word").length===9);
    await rendered();
    assert.equal(await page.locator(".word b.warn").count(),3);
    assert.equal(await page.locator(".word b").filter({hasText:"选区断词"}).count(),4);
    assert.equal(await page.locator(".word b.warn").filter({hasText:"选文相同"}).count(),1);
    assert.equal(await page.locator(".word b:not(.warn)").count(),6);
    assert(await $("reviewProof").isVisible());
    assert.match(await $("numbers").innerText(),/6 \/ 9/);
    await $("diff").check();
    assert.equal(await $("paper").locator("option").count(),5);
    await $("paper").selectOption("fd28");
    assert.equal(await $("notes").locator("tbody tr").count(),2);
    await $("wordList").scrollIntoViewIfNeeded();
    await page.screenshot({path:dir+"breaks-"+width+".png"});
    const download=page.waitForEvent("download");
    await $("save").click();
    const csv=await download;
    assert.equal(csv.suggestedFilename(),"PageFerry-breaks-base.csv");
    const name=dir+"marks-"+width+".csv";await csv.saveAs(name);
    const lines=fs.readFileSync(name,"utf8").trim().split(/\r?\n/);
    assert.equal(lines.length,10);
    assert.equal(lines.filter(s=>s.split(",")[16]==="选区断词").length,4);
    assert.equal(lines.filter(s=>s.split(",")[16]==="选文相同").length,5);
    assert(lines.some(r=>r.startsWith("fd04,0021,换行断词,未写入,未写入")));
    await $("set").selectOption("new");
    await page.waitForFunction(()=>document.querySelector("#scope").innerText.includes("5,334"));
    await $("mode").selectOption("forced");
    await page.waitForFunction(n=>document.querySelector("#numbers").innerText.includes(n+" / 5,334"),report.new.columnAll.right.primary.exact.toLocaleString("en-US"));
    await rendered();
    assert.match(await $("warning").innerText(),/全收/);
    await $("set").selectOption("checks");
    await page.waitForFunction(()=>document.querySelector("#otherTitle").innerText.includes("应当暂停"));
    assert.equal(await $("mode").inputValue(),"base");
    assert.match(await $("extras").innerText(),/暂停 57 例/);
    await rendered();
    if(width===1360||width===320){
      const states=await $("set").locator("option").evaluateAll(nodes=>nodes.map(n=>n.value));
      for(const group of states){
        if(await $("set").inputValue()!==group){
          await $("set").selectOption(group);
          await page.waitForFunction(g=>location.hash==="#"+g,group);
          await page.waitForFunction(g=>document.getElementById("set").value===g,group);
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        }
        const modes=await $("mode").locator("option:enabled").evaluateAll(el=>el.map(n=>n.value));
        for(const m of modes){
          await page.evaluate(hash=>{location.hash=hash},group+"/"+m);
          await page.waitForFunction(m=>document.getElementById("mode").value===m,m);
          await rendered();
          if(await $("paper").isEnabled()){
            assert((await $("notes").locator("tbody tr").count())>0,group+" "+m);
          }else{
            assert.equal(await $("notes").locator("tbody tr").count(),0);
            assert(await $("empty").isVisible());
          }
          if(Object.hasOwn(filter,group)||Object.hasOwn(regions,group)){
            await checkedStudy(group,m);
          }else if(group!=="breaks"){
            const n=report[group].column.right.primary.count.toLocaleString("en-US");
            assert((await $("scope").innerText()).includes(n+" 条"),group+" "+m);
          }
        }
      }
      await page.goto(file+"#replication/priorAll");
      await page.waitForFunction(()=>document.getElementById("mode").value==="priorAll");
      await rendered();
      assert.match(await $("warning").innerText(),/35 条/);
      await $("paper").selectOption("fi43");
      assert.equal(await $("notes").locator("tbody tr").count(),57);
      assert.equal(await $("notes").locator("tbody tr td:last-child").filter({hasText:"导出失败"}).count(),57);
    }
    await context.close();
    console.log("Evidence",width,"checked local classifications, interactions and CSV.");
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(http,[]);
}finally{await browser.close()}
