import fs from "node:fs";
import {run,read64} from "./browser.mjs";
import assert from "node:assert/strict";
await run(async page=>{
  const bytes=await page.evaluate(async()=>{
    const {lib}=await testing.engine();
    const {PDFName,PDFString,PDFHexString,PDFDocument}=lib;
    const name=k=>PDFName.of(k);
    const make=async(value,settings={})=>{
      const d=await PDFDocument.create({updateMetadata:false});
      const p=d.addPage([216,300]).node,c=d.context;
      p.set(name("Contents"),c.stream(settings.operators||"q Q"));
      p.set(name("Resources"),c.obj({Properties:{Alias:{CharSet:value}}}));
      if(settings.group)p.set(name("Group"),c.obj({S:"Transparency",CS:settings.group}));
      if(settings.form)d.catalog.set(name("AcroForm"),c.obj(settings.form));
      return d;
    };
    const l=s=>PDFString.of(s),h=s=>PDFHexString.of(s);
    const a=await make(l("A\\057B\\012"),{group:"DeviceRGB",form:{Fields:[]}});
    const eq=(x,y,paper=true)=>testing.samePageProgram(lib,x,0,y,0,null,null,null,false,false,paper);
    const good=h("412f420a"),raw=l("A/B\\n");
    const s=await make(raw),t=await make(good);
    const verdict=[eq(a,s),eq(a,t),eq(t,s),eq(s,t,false),eq(s,s,false)];
    for(const eol of ["\r","\r\n","\n"])verdict.push(eq(a,await make(l("A/\\"+eol+"B\\n"))));
    for(const field of [l("A/B"),h("412f420b"),h("412f420"),l("A/B\\412"),l("A/B\\\n"),l("A/\\B\\n"),l("A/B\n")])
      verdict.push(eq(a,await make(field)));
    for(const settings of [{form:{Fields:[{}]}},{form:{XFA:"No"}},{form:{NeedAppearances:true}},
                            {group:"DeviceGray"},{operators:"q Q q Q"}])
      verdict.push(eq(a,await make(raw,settings)));
    return verdict;
  });
  assert.deepEqual(bytes,[true,true,true,false,true,true,true,true,...Array(12).fill(false)]);
  console.log("Six equivalent strings, two strict comparisons, twelve altered or unsupported forms");
  for(const k of ["note","marks"]){
    const pair=["old","clean"].map(t=>read64("qa/reader_styles/"+k+"-"+t+".pdf"));
    const result=await page.evaluate(a=>testing.align([...a,true]),pair);
    const states={};
    for(const row of result.out)states[row.reason]=(states[row.reason]||0)+1;
    console.log(k,states);
    assert(result.pdf,k);
    fs.writeFileSync("qa/reader_styles/"+k+"-out.pdf",Buffer.from(result.pdf,"base64"));
  }
});
