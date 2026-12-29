
// Geometry audit implemented independently of the alignment engine.
// Unchanged reconstructed glyph sets are only a positional check. They
// provide no evidence about the meaning of a modified paragraph.
function nearPath(a,b,epsilon=.10){
 if(a.length!==b.length)return false;
 for(let i=0;i<a.length;i++){
   if(a[i].length!==b[i].length)return false;
   for(let k=0;k<a[i].length;k++)if(Math.abs(a[i][k]-b[i][k])>epsilon)return false;
 }
 return true;
}
function rawEqual(a,b){
 if(a.type!==b.type)return false;
 if(a.type==="Text")return Math.max(Math.abs(a.box[0]-b.box[0]),Math.abs(a.box[3]-b.box[3]))<=.1;
 return nearPath(a.data,b.data);
}
function glyphCentres(meta){
 const out=[];
 let seen=0;
 for(const item of meta.items){
   if(!item.str?.trim())continue;
   if(!item.pf?.length||item.dir==="ttb"||item.dir==="rtl")return [];
   for(const [c,x,y,u,v,j,h]of item.pf){
     if(!String(c).trim())continue;
     if(![x,y,u,v,j,h].every(Number.isFinite)||Math.abs(j)>.15||h<=0||Math.abs(y-v)>.15||u<=x)return [];
     out.push([(x+u)*.5+j*.27,(y+v)*.5+h*.27]);seen+=1;
     if(seen>100000)return [];
   }
 }
 return out;
}
function rectangles(points){
 if(points.length>8*512)return null;
 const boxes=[];
 for(let j=0;j<points.length;j+=8){
   const p=points.slice(j,j+8),box=boxOf(p);
   // Rotated and non-rectangular selections need the actual saved path.
   if(box[2]-box[0]<.2||box[3]-box[1]<.2)return null;
   const corners=new Set();
   for(let i=0;i<8;i+=2){
     const h=Math.abs(box[0]-p[i])<.15?0:Math.abs(box[2]-p[i])<.15?1:-1;
     const v=Math.abs(box[1]-p[i+1])<.15?0:Math.abs(box[3]-p[i+1])<.15?1:-1;
     if(h<0||v<0)return null;
     corners.add(h+2*v);
   }
   if(corners.size!==4)return null;
   boxes.push(box);
 }
 return boxes;
}
function sameGlyphs(a,b,centres){
 const source=rectangles(a.data[0]),candidate=rectangles(b.data[0]);
 if(!source||!candidate||!centres?.length||centres.length*(source.length+candidate.length)>6000000)return false;
 const contains=(x,y,box)=>x>=box[0]&&y>=box[1]&&x<box[2]&&y<box[3];
 const u=new Set(),v=new Set();
 for(const [x,y]of centres){
    let m=false,n=false;
    for(let j=0;j<source.length;j++)if(contains(x,y,source[j])){m=true;u.add(j)}
    for(let j=0;j<candidate.length;j++)if(contains(x,y,candidate[j])){n=true;v.add(j)}
    if(m!==n)return false;
 }
 return u.size===source.length&&v.size===candidate.length;
}
async function checkPage(pg){
 const v=pg.getViewport({scale:1}),z=Math.min(1,380/Math.max(v.width,v.height));
 if(!Number.isFinite(z)||z<=0)fail("页面比例无法核实。");
 const port=pg.getViewport({scale:z});
 const {pdf}=await engine();
 const c=canvasFor(port.width,port.height);
 try{
   const ctx=c.getContext("2d",{alpha:false,willReadFrequently:true});
   await pg.render({canvasContext:ctx,viewport:port,annotationMode:pdf.AnnotationMode.DISABLE}).promise;
   const img=ctx.getImageData(0,0,c.width,c.height);
   const digest=await crypto.subtle.digest("SHA-256",img.data);
   return pg.rotate+"."+pg.userUnit+"."+squared(pg.view,1000).join(".")+"."+Array.from(new Uint8Array(digest)).join(".");
 }finally{c.width=1;c.height=1;pg.cleanup()}
}
async function pageChecks(bytes,note,signal){
 return documentJob(bytes,async doc=>{
   const pages=[];
   for(let i=0;i<doc.numPages;i++){
     note("核对底图和页序",i,doc.numPages);
     signal.throwIfAborted();
     pages.push(await checkPage(await doc.getPage(i+1)));
   }
   return pages;
 });
}
async function auditOther(work,file,note,signal){
 if(file.size>250*1024*1024||!file.size)fail("对照副本需要在 250 MB 内。");
 const bytes=new Uint8Array(await file.arrayBuffer());
 let data;
 try{data=await rawCheck(bytes,signal)}
 catch(err){if(signal.aborted)throw err;fail("读不到对照文件的独立批注。请选未加密的 PDF 副本。")}
 if(data.n!==work.layout.length)fail("页数与这份练习的新版不同。请确认选择了相同的模拟情形。");
 if(!work.fingerprints)work.fingerprints=await pageChecks(work.bytes,note,signal);
 const proof=await pageChecks(bytes,note,signal);
 const different=proof.findIndex((v,i)=>v!==work.fingerprints[i]);
 if(different!==-1)fail("对照 PDF 第 "+(different+1)+" 页的底图或页序不一致。请选这次练习导出的未扁平化副本。");
 return data;
}
const phrasing={
 failed:"未完成",ok:"位置吻合",off:"位置有偏差",held:"没有带走",open:"未能认领",
 hazard:"删页或重页仍放置",safe:"删页或重页未放置"
};
function counterpart(mark,result,centres){
 if(mark.type!==result.type)return "";
 if(rawEqual(mark,result))return mark.type==="Text"?"便签锚点":"原坐标";
 if(markup.has(mark.type)&&sameGlyphs(mark,result,centres))return "划到的字";
 return "";
}
async function score(study,work,found,mode,note,signal,excluded=0){
 const tagSet=new Set(study.rows.map(m=>m.id));
 const ids=new Map(),unlabelled=[];
 for(const x of found){
   if(!x.id){unlabelled.push(x);continue}
   if(!ids.has(x.id))ids.set(x.id,[]);
   ids.get(x.id).push(x);
 }
 const ambiguousNotes=new Set(),unclaimed=new Set(unlabelled);
 const results=new Array(study.rows.length);
 const oldIndex=new Map();
 for(const m of study.rows){
   if(!oldIndex.has(m.page))oldIndex.set(m.page,[]);
   oldIndex.get(m.page).push(m);
 }
 // If a product drops case IDs, allow an unambiguous, location-only
 // match at the expected leaf. Don't call unidentified leftovers holds.
 const assigned=new Map();
 const needs=(m,x)=>x&&x.page>=0&&markup.has(m.type)&&x.type===m.type&&!rawEqual(m,x);
 const byPage=new Map();
 for(const row of unlabelled){
   if(!byPage.has(row.page))byPage.set(row.page,[]);
   byPage.get(row.page).push(row);
 }
 let workLeft=0;
 await documentJob(study.old,async doc=>{
   for(const [p,marks]of oldIndex){
     signal.throwIfAborted();
     note("回读标记，核对位置",workLeft,study.rows.length);
     const indexes=work.indices.get(p)||[],single=indexes.length===1,expected=indexes[0];
     const pool=single?(byPage.get(expected)||[]):[];
     const check=single&&marks.some(m=>needs(m,ids.get(m.id)?.[0])||
          (!ids.has(m.id)&&pool.length&&markup.has(m.type)));
     let centres=[];
     if(check){
       const pg=await doc.getPage(p+1);
       try{centres=glyphCentres(await pg.getTextContent({disableNormalization:true}))}
       finally{pg.cleanup()}
     }
     // One-to-one recovery only. No nearest-neighbour tie breaking.
     if(pool.length&&marks.length*pool.length<=250000){
       const owner=new Map(),only=new Map();
       // Include marks already carrying an ID when checking ties.
       // An anonymous copy may be a duplicate of a labelled annotation.
       for(const m of marks){
         let count=0;
         for(const x of pool){
           if(!counterpart(m,x,centres))continue;
           count++;
           owner.set(x,owner.has(x)?null:m);
           only.set(m,x);
         }
         if(count!==1)only.delete(m);
       }
       for(const [m,x]of only)if(!ids.has(m.id)&&owner.get(x)===m&&unclaimed.delete(x))assigned.set(m,x);
     }
     for(const m of marks){
       const choices=ids.get(m.id)??(assigned.has(m)?[assigned.get(m)]:[]);
       const x=choices[0];
       const proof=single&&choices.length===1&&x.page===expected?counterpart(m,x,centres):"";
       let status=!single?(x?"hazard":"safe"):!x?"held":proof?"ok":"off";
       results[m.index]={m,targets:indexes,actual:x,multi:choices.length,proof,status,identified:ids.has(m.id)};
       if(!x)ambiguousNotes.add(m.index);
       if(++workLeft%125===0){await nextPaint();signal.throwIfAborted()}
     }
   }
 });
 let anonymous=unclaimed.size;
 for(const [id,group]of ids)if(!tagSet.has(id))anonymous+=group.length;
 if(anonymous||excluded)for(const i of ambiguousNotes)results[i].status="open";
 const totals={ok:0,off:0,held:0,hazard:0,safe:0,open:0,eligible:0,danger:0,extra:anonymous+excluded,geometryOnly:assigned.size,deleted:0,repeated:0,putDeleted:0,putRepeated:0};
 for(const t of results){
   totals[t.status]++;
   if(t.targets.length===1)totals.eligible++;
   else{
     totals.danger++;
     if(!t.targets.length){totals.deleted++;if(t.actual)totals.putDeleted++}
     else{totals.repeated++;if(t.actual)totals.putRepeated++}
   }
 }
 if(totals.deleted+totals.repeated+totals.eligible!==study.rows.length||
    totals.putDeleted+totals.putRepeated!==totals.hazard||
    totals.held+totals.off+totals.ok+totals.safe+totals.hazard+totals.open!==study.rows.length)
    fail("核对表中有未分类的标记。");
 return {mode,results,totals};
}
async function paintPage(bytes,index,mark,c,token,frameOnly=false){
 if(!Number.isInteger(index)){c.hidden=true;return}
 return documentJob(bytes,async doc=>{
    const pg=await doc.getPage(index+1);
    const {pdf}=await engine();
    let view=pg.getViewport({scale:1});
    const scale=Math.min(2,1400/Math.max(view.width,view.height));
    view=pg.getViewport({scale});
    const temp=canvasFor(view.width,view.height);
    try{
      const g=temp.getContext("2d",{alpha:false});
      await pg.render({canvasContext:g,viewport:view,annotationMode:pdf.AnnotationMode.DISABLE}).promise;
      let area=null;
      if(mark){
        const coords=mark.type==="Ink"?mark.data.flat():mark.data[0];
        const rect=boxOf(coords);
        const z=boxOf(view.convertToViewportRectangle(rect));
        if(z.every(Number.isFinite)&&z[2]>0&&z[3]>0&&z[0]<temp.width&&z[1]<temp.height){
           area=z;
           const paths=!frameOnly&&markup.has(mark.type)?rectangles(coords):null;
           g.fillStyle="rgba(255,205,25,.48)";
           for(const item of paths||[]){
             const u=boxOf(view.convertToViewportRectangle(item));
             g.fillRect(u[0],u[1],u[2]-u[0],u[3]-u[1]);
           }
           g.strokeStyle="#cf3727";g.lineWidth=2.8;
           if(!frameOnly&&mark.type==="Ink"){
             for(const stroke of mark.data){
               g.beginPath();
               for(let k=0;k<stroke.length;k+=2){
                 const v=view.convertToViewportPoint(stroke[k],stroke[k+1]);
                 if(k===0)g.moveTo(...v);else g.lineTo(...v);
               }
               g.stroke();
             }
           }
           g.strokeStyle=frameOnly?"#746d5b":"#154aaa";g.lineWidth=2;if(frameOnly)g.setLineDash([7,6]);g.strokeRect(z[0]-4,z[1]-4,z[2]-z[0]+8,z[3]-z[1]+8);
        }
      }
      if(token!==generation)return;
      const w=temp.width,h=temp.height;
      let cw=w,ch=h,l=0,t=0;
      if(area){
        cw=Math.min(w,Math.ceil(Math.max(area[2]-area[0]+80,w*.59)));
        ch=Math.min(h,Math.ceil(Math.max(area[3]-area[1]+70,cw*.57)));
        l=Math.max(0,Math.min(w-cw,Math.floor((area[0]+area[2]-cw)/2)));
        t=Math.max(0,Math.min(h-ch,Math.floor((area[1]+area[3]-ch)/2)));
      }
      c.width=cw;c.height=ch;
      c.getContext("2d").drawImage(temp,l,t,cw,ch,0,0,cw,ch);c.hidden=false;
    }finally{temp.width=1;temp.height=1;pg.cleanup()}
 });
}
