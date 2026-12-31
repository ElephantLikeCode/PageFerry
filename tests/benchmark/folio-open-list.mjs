// Use only the shipped controls. An optional export comes directly from the
// reader after following all links without accepting any of the candidates.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";

export async function readList(browser,site,pdf,total,output,visit=null){
  const errors=[];
  const page=await browser.newPage({offline:true,locale:"zh-CN",viewport:{width:1360,height:865}});
  page.on("pageerror",e=>errors.push(String(e)));
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push("unexpected network request")});
  page.setDefaultTimeout(20000);
  const $=name=>page.locator("#"+name);
  try{
    await page.goto(pathToFileURL(site).href);
    await $("fileA").setInputFiles(pdf[0]);
    await $("fileB").setInputFiles(pdf[1]);
    await $("autoSafe").setChecked(true);
    await $("start").click();
    await $("work").waitFor({timeout:150000});
    assert.equal(Number(await $("total").textContent()),total);
    const kept=Number(await $("trackN").textContent());
    await $("overview").click();
    await $("indexRows").waitFor();
    const control=page.locator("[data-slice=origins]");
    const codes=Array(total).fill(".");
    if(await control.count()){
      const count=Number((await control.innerText()).match(/(\d+)$/)[1]);
      await control.click();
      const rows=[];
      for(let pageNumber=0;pageNumber<=Math.ceil(total/20);pageNumber++){
        const batch=await $("indexRows").locator("[data-jump]").evaluateAll(buttons=>buttons.map(el=>{
          const t=el.querySelector(".indexOrigin").textContent;
          const q=t.includes("里也有。")?"T":t.includes("多处相同的段落")?"P":t.includes("（候选 ")?"C":"H";
          return [Number(el.dataset.jump),q];
        }));
        assert(batch.length>0&&batch.length<=20);
        for(const [i,q]of batch){
          assert(Number.isInteger(i)&&i>=0&&i<total&&codes[i]===".");
          rows.push(i);codes[i]=q;
        }
        if(rows.length===count)break;
        await $("nextSet").click();
      }
      assert.equal(rows.length,count);
      // Follow every link, including items that need a second list page.
      for(const i of rows){
        const row=page.locator('#indexRows [data-jump="'+i+'"]');
        if(!await row.count())await $("nextSet").click();
        await row.click();
        const back=page.getByRole("button",{name:"回到出处清单",exact:true});
        await back.waitFor();
        if(codes[i]==="C"){
          await $("focus").getByRole("button",{name:"核对候选标题",exact:true}).click();
          await page.locator(".letterSheets canvas[data-ready=yes]").nth(1).waitFor();
          await page.keyboard.press("Escape");
          await $("modal").waitFor({state:"hidden"});
        }
        const quote=$("focus").getByRole("button",{name:"三处对读",exact:true});
        if(await quote.count()){
          assert.equal(codes[i],"T");
          await quote.click();
          await page.locator(".originTexts section").nth(2).waitFor();
          assert.equal(await page.locator(".originTexts mark").count(),3);
          codes[i]="Q";
          await page.keyboard.press("Escape");
          await $("modal").waitFor({state:"hidden"});
        }
        await back.click();
        await row.waitFor();
        assert(await row.evaluate(v=>document.activeElement===v));
        assert.equal(Number(await $("trackN").textContent()),kept);
      }
    }
    await page.keyboard.press("Escape");
    await $("modal").waitFor({state:"hidden"});
    assert.equal(Number(await $("trackN").textContent()),kept);
    if(output&&kept){
      await $("exportBtn").click();
      const save=page.waitForEvent("download",{timeout:90000});
      await $("savePDF").click();
      await (await save).saveAs(output);
    }
    const extra=visit?await visit(page,kept):null;
    assert.deepEqual(errors,[]);
    return visit?{codes:codes.join(""),kept,extra}:{codes:codes.join(""),kept};
  }finally{await page.close()}
}
