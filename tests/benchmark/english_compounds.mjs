import {chromium} from "playwright";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import {pathToFileURL} from "node:url";
const {PDFDocument:Doc,PDFName:Name,PDFHexString:Hex,StandardFonts}=createRequire(path.resolve("package.json"))("./node_modules/pdf-lib/dist/pdf-lib.min.js");
const [base,candidate,dest]=process.argv.slice(2);

function note(doc,p,q) {
  const xx=q.filter((v,i)=>!(i%2)),yy=q.filter((v,i)=>i%2);
  p.node.addAnnot(doc.context.register(doc.context.obj({Type:"Annot",Subtype:"Highlight",
   Rect:[Math.min(...xx)-1,Math.min(...yy)-1,Math.max(...xx)+1,Math.max(...yy)+1],QuadPoints:q,C:[1,.9,.1],
   NM:Hex.fromText("page-test"),Contents:Hex.fromText("review"),F:4,P:p.ref})));
}

async function open(browser,f){
 const ctx=await browser.newContext({offline:true,locale:"zh-CN"});
 ctx.on("request",q=>{assert(!/^https?:/i.test(q.url()))});
 const p=await ctx.newPage();
 p.on("pageerror",e=>console.error(e.message.slice(0,120)));
 await p.goto(pathToFileURL(path.resolve(f)).href);
 await p.waitForFunction(()=>!!window.testing);
 return p;
}

const words=["obser-vation","gen-eration","recog-nition","rehabil-itation","docu-mentation","cali-bration",
 "recon-struction","set-tlement","conven-tional","consti-tution","applica-tion","interpre-tation","infor-mation",
 "measure-ments","illumina-tion","connec-tion","con-tinuation","represen-tation","col-lected","synchro-nization"];
const riskWords=["re-cov-ered","re-form-ation","co-author","inter-action","pre-sent","cross-reference","de-crease","back-ground",
  "re-building","co-operation","over-sight","un-ion","multi-modal","re-signing","de-light","post-office","well-known","self-supporting",
  "inform-ation","inforM-ation","infor-321","docu-mentation"];
const trials=[];
for(const w of ["cash-flow","key-board","book-keeper","book-keeping","bean-stalk","news-paper","school-house","under-standing","play-ground","play-back","cover-age","paper-work","black-bird","flower-pot","green-house","night-time","pass-word","pass-port","every-day","break-through","break-down","snow-flake","copy-right","hand-book","fire-wall","fire-fly","floor-plan","class-room","green-field","care-giver","land-mark","home-work","ground-water","life-time","head-ache","blue-bird","light-house","walk-way","electro-magnetic","cross-check","over-night","over-flow","after-noon","check-out","water-fall","air-craft","word-press","loud-speaker","earth-quake","gold-fish","play-room","brain-storm","space-ship","foot-print","time-table","table-spoon","market-place","trade-mark","sun-light","road-map","time-out","court-yard","guard-rail","watch-dog","bed-room","sales-man","mis-take","man-kind","ball-room","hot-house","house-hold"])for(const rev of [false,true])trials.push({w,rev,type:'compound',id:'word'+trials.length});
async function make(old,job){
 const {type,w,rev}=job;
 const doc=await Doc.create(),font=await doc.embedFont(StandardFonts.Courier);
 const [l,r]=w.split("-");
 const base="The editors of the scientific review checked the latest ";
 let suffix=" in the incoming reports before recording their final decision.";
 const whole=l+r;
 let selected,raw;
 const add=(mark)=>{
   const p=doc.addPage([724,820]);
   const draw=(s,y,x=46,size=12)=>{
     p.drawText(s,{x,y,font,size});
     const q=x+font.widthOfTextAtSize(s,size);
     return [x,y+size*.84,q,y+size*.84,x,y-size*.18,q,y-size*.18];
   };
   draw(!old&&type==="scope"?"Visitors to the station":"Editors at the station",785,46,15);
   draw("Field reports must be submitted to the editorial board before the end of June.",752);
   draw(!old&&type==="role"?"For external readers:":"For staff members:",727);
   draw("The weekly publication needs a separate check for every correction.",701);
   draw(!old&&type==="context"?"This action is prohibited until a senior member signs the form.":
       "The following instructions apply to everyone on the editorial team.",686);
   const split=old!==!!rev;
   const text=!old&&type==="replaced"?base.replace("checked","ignored"):
        !old&&type==="prefix"?base.replace("checked","never checked"):
        !old&&type==="number"?base.replace("latest","latest 3"):
        !old&&type==="multiply"?base.replace("review","review and online edition"):base;
   const end=!old&&type==="punct"?suffix.replace("decision.","decision?"):suffix;
   let f=split?text+l+(type==="dash"?"--":"-"):text+whole;
   let g=split?r+end:end.slice(1);
   if(!split&&type==="space")f=text+l+" "+r;
   if(!old&&type==="letter")g=g.replace("final","first");
   if(!old&&type==="gone")f="The original details disappeared in the revised document.";
   let annot;
   if(!old&&type==="delete"){
     draw("Only the title and publication date remain on file.",665);
   }else{
     const y=659;
     annot=draw(f,y).concat(draw(g,y-(split&&type==="lineGap"?32:15),split&&type==="shift"?261:46,split&&type==="font"?9:12));
     raw=f+"\n"+g;
     selected=f+(!split?" ":"")+g;
     if(mark)note(doc,p,annot);
     if(!old&&type==="repeat"){
       draw(f,477);draw(g,462);
     }
   }
   draw("The manuscripts were then collected for a final reading on the last working day.",606);
   draw(type==="hyphen-used"?"See the docu-mentation that we mentioned in the introduction.":
      "All proposed amendments must be listed, together with the page number and author.",591);
   draw("The next section describes the preparation of the university newsletter.",576);
 };
 add(old);
 if(!old&&type==="double")add(false);
 return {data:Buffer.from(await doc.save({useObjectStreams:false})).toString("base64"),raw};
}
const browser=await chromium.launch({headless:true,channel:process.env.PAGEFERRY_BROWSER||"chrome"});
const result=[];
try{
 const first=await open(browser,base),second=await open(browser,candidate);
 for(const job of trials){
   const a=await make(true,job),b=await make(false,job);
   const answer=[];
   for(const pg of [first,second]){
     const row=await pg.evaluate(async arr=>{
        const {out,pdf}=await testing.align(arr);
        if(out.length!==1)throw Error("incorrect item count");
        const {status,opts,reason,risks}=out[0];
        return {status,reason,risks,written:!!pdf,quote:opts[0]?.quote,n:opts.length};
     },[a.data,b.data,true,false]);
     row.right=!!row.quote&&row.quote.trim().replace(/\s+/g," ")===b.raw?.replace(/\s+/g," ");
     delete row.quote;
     answer.push(row);
   }
   const [old,now]=answer;
   result.push({id:job.id,mode:job.type,old,now});
 }
}finally{await browser.close()}
if(dest)fs.writeFileSync(dest,JSON.stringify(result,null,2));
for(const test of [true,false]){
 const taken=result.filter(z=>(z.mode==="positive")===test);
 for(const m of ["old","now"]){
    const counts={};
    for(const r of taken){
      const k=r[m].reason+":"+Number(r[m].written);
      counts[k]=(counts[k]||0)+1;
    }
    console.log(test?"wanted":"avoid",m,taken.length,JSON.stringify(counts));
 }
}
const added=result.filter(t=>t.now.written&&!t.old.written),loss=result.filter(t=>t.old.written&&!t.now.written);
const wrong=added.filter(t=>t.mode!=="positive"||!t.now.right);
console.log("new",added.length,"lost",loss.length,"unexpected",wrong.length,wrong.slice(0,4).map(v=>v.id));
