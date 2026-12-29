import fs from "node:fs";
import assert from "node:assert/strict";
const edgeShape=new Function("finiteInk",fs.readFileSync("web/edges.js","utf8")+"\nreturn edgeShape")(Number.isFinite);
const shape="48 611 m\n45.87861 613.1214 45.87861 617.8786 48 620 c\n195 620 l\n197.12139 617.8786 197.12139 613.1214 195 611 c\nf\n";
const text="q\n/H gs\n/H gs\n1 1 0 rg\n"+shape+"\nQ\n";
const q=[48,620,195,620,48,611,195,611],r=[45.87861,610.4375,197.12139,620.5625];
const run=(s=text,quad=q,tint=[1,1,0],rect=r)=>edgeShape(new TextEncoder().encode(s),quad,tint,rect);
assert(run().startsWith("q\n/Paint gs\n1.0000000"));
assert(run(text.replace("/H gs\n","")));
assert(run(text.replace(shape,shape+shape),q.concat(q)));
for(const wrong of ["q","x","Q","/Sell gs","/Image Do","1 0 0 rg","d","W n","0 0 2 1 re f","% comment","(data)","/H gs","1 1 0 rg","1",".","-.","0.9","-0.5","-123","123.1 99.3 m","Z","零"]){
  assert(!run(text.replace("620 l","620 l "+wrong)));
  assert(!run(text+wrong));
}
for(const bad of ["-0.9","617.1","0/0","NaN","000000000000000000000000000","198.123456","613.128",". .","601 12"]){
  assert(!run(text.replace("613.1214",bad)));
}
assert(!run(text,q,[0,1,0]));
assert(!run(text,q,[1,1,0],[0,0,1,1]));
assert(!run(text,q.slice(0,6)));
assert(!run(text,[47,...q.slice(1)]));
console.log("Validated canonical rounded path, multiple lines, colour and geometry vetoes");
