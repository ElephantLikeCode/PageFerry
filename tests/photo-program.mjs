import {createRequire} from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
const lib=createRequire(import.meta.url)("../node_modules/pdf-lib/dist/pdf-lib.min.js");
const {PDFDocument:Doc,PDFName:Name}=lib;
const {samePageProgram,sameSinglePhoto}=new Function(fs.readFileSync("web/program.js","utf8")+
  "\nreturn {samePageProgram,sameSinglePhoto}")();
async function example(options={}){
  const d=await Doc.create(), c=d.context, p=d.addPage([610,880]);
  const id=options.name||"Im1";
  const info={Type:"XObject",Subtype:"Image",Width:1,Height:1,ColorSpace:"DeviceRGB",BitsPerComponent:8,...options.props};
  const stream=c.stream(new Uint8Array([30,220,options.sample??134]),info);
  const ref=c.register(stream);
  const objs={[id]:ref};
  if(options.extra)objs.Hidden=ref;
  p.node.set(Name.of("Resources"),c.obj({XObject:objs,...options.other}));
  const matrix=options.matrix||"610 0 0 880 0 0";
  const text=options.text??"q "+matrix+" cm /"+id+" Do Q";
  const body=options.flat?c.stream(text):c.flateStream(text);
  const cmd=c.register(body);
  if(options.move)p.setCropBox(.001,0,609,880);
  if(options.over)p.node.set(Name.of("Group"),c.obj({Type:"Group",S:"Transparency"}));
  p.node.set(Name.of("Contents"),options.twice?c.obj([cmd,cmd]):options.flat?c.obj([cmd]):cmd);
  return Doc.load(await d.save({useObjectStreams:false}));
}
const source=await example({name:"fzImg0",flat:true,text:"\nq\n610 0 0 880 0 0 cm\n/fzImg0 Do\nQ\n"});
const expected=await example();
assert.equal(samePageProgram(lib,source,0,expected,0),false);
assert(await sameSinglePhoto(lib,source,0,expected,0));
assert(await sameSinglePhoto(lib,expected,0,source,0));
const strict=[
 {name:"Photo2",text:"q 610 0 0 880 0 0 cm /Im1 Do Q"},
 {props:{ImageMask:true}},{props:{Mask:[0,0,0,0,0,0]}},{props:{Interpolate:true}},
 {props:{Decode:[1,0,1,0,1,0]}},{sample:135},{move:true},{over:true},
 {other:{ExtGState:{}}},{twice:true},{extra:true},
 {matrix:"610 0 0 880 0.00001 0"},{matrix:"610 0 0 -880 0 880"},
 {matrix:"610.00001 0 0 880 0 0"},
 ...["q 610 0 0 880 0 0 cm /Im1 Do Q 1 1 1 1 re f",
 "q 0 0 610 880 re W n 610 0 0 880 0 0 cm /Im1 Do Q",
 "q 610 0 0 880 0 0 cm /Im1 Do Q\u0000",
 "q 610 0 0 880 0 0 cm /Im1 Do /Im1 Do Q",
 " ".repeat(4096)+"q 610 0 0 880 0 0 cm /Im1 Do Q"].map(text=>({text}))
];
for(const [i,opts]of strict.entries()){
  assert.equal(await sameSinglePhoto(lib,source,0,await example(opts),0),false,"failure "+i);
}
console.log("One image command rewrapped in both directions.",strict.length,"negative tests");
