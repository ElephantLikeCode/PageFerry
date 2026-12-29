// A second copy can be a differently framed PDF Form even when the
// source has selectable text, vector strokes or a mix of both. Treat
// recognition here as a veto only. No raw operators are emitted.
const reprintSets=new WeakMap();
async function frameIndex(book,signal){
  const prior=reprintSets.get(book);
  if(prior)return prior;
  const inspect=async()=>{
    const {lib}=await engine();
    const {PDFDict:Dict,PDFArray:Arr,PDFName:Name,PDFRawStream:Stream}=lib;
    const get=(obj,key)=>obj?.lookup(Name.of(key));
    const doc=await(book.programSource??=lib.PDFDocument.load(book.bytes,
      {updateMetadata:false,throwOnInvalidObject:true}));
    if(doc.getPageCount()!==book.count)throw Error("page count");
    let room=36*1024*1024,objects=0;
    const signed=new WeakMap(),postings=new Map(),leaf=new Map();
    const isSpace=a=>a===0||a===9||a===10||a===12||a===13||a===32;
    const read=async st=>{
      if(!(st instanceof Stream)||room<=0)throw Error("stream budget");
      const raw=await overlayInflate(st,lib,Math.min(room,2*1024*1024));
      room-=raw.length;
      return raw;
    };
    const anchors=new WeakMap();
    const signature=async(pages,resources)=>{
      const buffers=[];
      let size=0;
      for(const st of pages){
        const buf=await read(st);
        size+=buf.length;
        buffers.push(buf);
      }
      const dense=new Uint8Array(size);
      let n=0;
      for(const buf of buffers)for(const ch of buf)if(!isSpace(ch))dense[n++]=ch;
      if(n<7)return "";
      const id=await fingerprint(dense.subarray(0,n));
      // Short names like /Im0 Do are reused on unrelated sheets.
      // Bind those commands to the single referenced paint object.
      if(n<128){
        const obj=get(resources,"XObject");
        if(!(obj instanceof Dict)||obj.keys().length!==1)return "";
        const st=obj.lookup(obj.keys()[0]);
        if(!(st instanceof Stream))return "";
        if(!anchors.has(st)){
          if(st.contents.length>24*1024*1024||room<st.contents.length)return "";
          room-=st.contents.length;
          anchors.set(st,await fingerprint(st.contents));
        }
        return id+"/"+anchors.get(st);
      }
      return id;
    };
    const add=(key,i)=>{
      if(!key)return;
      if(!postings.has(key))postings.set(key,new Set());
      postings.get(key).add(i);
    };
    for(let i=0;i<book.count;i++){
      signal?.throwIfAborted();
      const node=doc.getPage(i).node,body=get(node,"Contents");
      if(body instanceof Stream||body instanceof Arr){
        const parts=[];
        if(body instanceof Stream)parts.push(body);
        else if(body.size()<=128)for(let k=0;k<body.size();k++)parts.push(body.lookup(k));
        if(parts.length)try{
          const key=await signature(parts,node.Resources());
          if(key){add(key,i);leaf.set(i,key)}
        }catch{signal?.throwIfAborted()}
      }
      const visited=new WeakSet();
      const follow=async(res,depth)=>{
        if(depth>8||!res||visited.has(res))return;
        visited.add(res);
        const nodes=get(res,"XObject");
        if(!(nodes instanceof Dict)||nodes.keys().length>256)return;
        for(const tag of nodes.keys()){
          signal?.throwIfAborted();
          if(++objects>5000||room<=0)return;
          const st=nodes.lookup(tag);
          if(!(st instanceof Stream)||get(st.dict,"Subtype")!==Name.of("Form"))continue;
          const box=get(st.dict,"BBox");
          if(box instanceof Arr&&box.size()===4){
            const f=box.asArray().map(k=>doc.context.lookup(k)?.asNumber?.());
            const area=Math.abs((f[2]-f[0])*(f[3]-f[1]));
            if(area>4000){
              if(!signed.has(st))try{signed.set(st,await signature([st],get(st.dict,"Resources")))}
              catch{signal?.throwIfAborted();signed.set(st,"")}
              add(signed.get(st),i);
            }
          }
          await follow(get(st.dict,"Resources"),depth+1);
        }
      };
      try{await follow(node.Resources(),0)}catch{signal?.throwIfAborted()}
    }
    return {postings,leaf};
  };
  const task=inspect().catch(()=>{signal?.throwIfAborted();return null});
  reprintSets.set(book,task);
  return task;
}
async function reprintRival(a,i,b,j,signal){
  if(j<0||b.count<2||a.failed.length||b.failed.length||a.count+b.count>320||
     a.bytes.length+b.bytes.length>88*1024*1024)return false;
  const p=a.pages[i],seen=b.pages[j],w=p.text||p.raw||"";
  if(w.length>=15&&w.length<=50000&&new Set(w).size>=7){
    // A second full, identical, non-trivial text layer at a different
    // size. Equal headings on unrelated forms are not sufficient.
    for(const [at,q]of b.pages.entries()){
      if(at===j)continue;
      const t=q.text||q.raw||"";
      if(t===w&&(!equalView(q,seen)||!identicalArray(seen.offsets,q.offsets)))return true;
    }
  }
  const u=await frameIndex(a,signal);
  const key=u?.leaf.get(i);
  if(!key)return false;
  const v=await frameIndex(b,signal);
  const links=v?.postings.get(key);
  if(!links?.has(j))return false;
  return links.size>1;
}

// Extended precision is local to the six values of a page transformation.
// Numbers with exponent syntax or implementation-specific tokens remain out.
function reprintNumber(x){
  mountAssert(/^-?(?:\d{1,6}(?:\.\d{0,18})?|\.\d{1,18})$/.test(x));
  const n=Number(x);
  mountAssert(Number.isFinite(n)&&Math.abs(n)<=30000);
  return n;
}
