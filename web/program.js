// A second way to verify a page if the browser's font rasterizer
// disagrees with itself. Walk both resource graphs, including nested
// fonts, patterns, image streams, color profiles and their parameters.
// Compare original encoded bytes. Never transfer objects between files,
// or derive document identity from a render tolerance or a page number.
// With a candidate image from regularPhoto, this step checks structure only.
// The caller must then reconstruct its full pixels before accepting.
function samePageProgram(lib,src,i,dst,j,recode=null,photos=null,mounted=null,turnOnly=false,drawing=false,paperOnly=false,boxes=null){
  const {PDFName:Name,PDFRef:Ref,PDFArray:Arr,PDFDict:Dict,PDFRawStream:Stream,
    PDFNumber:Num,PDFBool:Bool,PDFString:Str,PDFHexString:Hex,PDFNull:Nil}=lib;
  // PDF writers can print two decimal representations of one binary32
  // number. Only the sheet's upper-right corner and a diagonal font
  // matrix may differ this way, and only in a fully re-rendered drawing.
  // No fuzzy comparison of a stream, colour, crop origin or object graph.
  const rounded=(a,b,font)=>{
    if(!drawing)return false;
    const n=font?6:4;
    const numbers=(doc,key)=>{
      const obj=doc.context.lookup(key);
      if(!(obj instanceof Arr)||obj.size()!==n)return [];
      return Array.from({length:n},(_,j)=>obj.lookup(j,Num).asNumber());
    };
    const l=numbers(src,a),r=numbers(dst,b);
    const matches=l.length===n&&r.length===n&&l.every((v,i)=>{
      if(font?i!==0&&i!==3:i<2)return v===0&&r[i]===0;
      const min=font?0.0001:90,max=font?0.01:4800;
      return v>=min&&v<=max&&r[i]>=min&&r[i]<=max&&Math.fround(v)===Math.fround(r[i])&&
        Math.abs(v-r[i])<=(font?1e-9:.00015);
    });
    if(matches&&font){
      const obj=src.context.lookup(a);
      if(drawing.has(obj)&&!identicalArray(drawing.get(obj),r))return false;
      if(drawing.size>160)return false;
      drawing.set(obj,r);
    }
    return matches;
  };
  const first=src.getPage(i).node,second=dst.getPage(j).node;
  // Only the paper fallback enables this comparison. A PDF writer may
  // save a Form XObject's width and height with fewer decimal digits.
  // Require the same float32 value, decimal rounding of the more precise
  // input, zero origin and no local transform. No other number, stream,
  // colour, font or clipping command gets this exception.
  const boxForms=new WeakSet();
  const printedForm=(p,q)=>{
    if(!boxes||!paperOnly||drawing||recode||mounted||photos||turnOnly||
       !boxForms.has(p)||!boxForms.has(q))return false;
    const name=Name.of("BBox"),u=p.lookup(name),v=q.lookup(name);
    if(!(u instanceof Arr)||!(v instanceof Arr)||u.size()!==4||v.size()!==4)return false;
    for(let k=0;k<4;k++){
      const x=u.lookup(k),y=v.lookup(k);
      if(!(x instanceof Num)||!(y instanceof Num))return false;
      const a=x.asNumber(),b=y.asNumber();
      if(k<2){if(a!==0||b!==0)return false;continue}
      if(!(a>=24&&b>=24&&a<=2048&&b<=2048))return false;
      if(a===b)continue;
      if(Math.fround(a)!==Math.fround(b)||Math.abs(a-b)>.00005)return false;
      const quantized=(u,v)=>{
        for(let power=100;power<=1e6;power*=10){
          const n=Math.round(v*power);
          if(n/power===v&&Math.abs(u*power-n)<=.50000001)return true;
        }
        return false;
      };
      if(!quantized(a,b)&&!quantized(b,a))return false;
    }
    boxes.add(p);
    return boxes.size<=32;
  };
  function formBox(d){
    if(!boxes||!paperOnly)return;
    const attr=k=>d.lookup(Name.of(k));
    if(attr("Type")!==Name.of("XObject")||attr("Subtype")!==Name.of("Form")||
       d.has(Name.of("Matrix"))||d.has(Name.of("OC"))||d.has(Name.of("Ref"))||
       d.has(Name.of("Group"))||d.has(Name.of("OPI"))||d.has(Name.of("PS")))return;
    boxForms.add(d);
  }
  const equalBytes=(l,r)=>{
    if(!(l instanceof Uint8Array&&r instanceof Uint8Array)||l.length!==r.length)return false;
    budget-=l.length;
    if(budget<0)return false;
    for(let k=0;k<l.length;k++)if(l[k]!==r[k])return false;
    return true;
  };
  // A PDF string can change spelling in a save-as (literal, backslash
  // escapes, or a hex string). Compare its bytes, never decoded text.
  // Restrict this to the sheet fallback with three extra exact renders.
  // No whitespace stripping in literal strings, invalid octal, odd hex
  // length or interpretation of unknown escapes. Backslash + EOL
  // continues a literal string without emitting a character.
  function sheetString(obj){
    const s=obj.asString();
    if(s.length>262144||s.length>budget*2+2)return null;
    if(obj instanceof Hex)return s.length%2===0&&/^[a-fA-F0-9]*$/.test(s)?obj.asBytes():null;
    const escape={n:10,r:13,t:9,b:8,f:12,"(":40,")":41,"\\":92};
    const raw=new Uint8Array(s.length);
    let n=0;
    for(let a=0;a<s.length;a++){
      const c=s.charCodeAt(a);
      if(c>255||c===10||c===13)return null;
      if(c!==92){raw[n++]=c;continue;}
      if(++a>=s.length)return null;
      if(s[a]==="\r"){if(s[a+1]==="\n")a++;continue;}
      if(s[a]==="\n")continue;
      if(s[a] in escape){raw[n++]=escape[s[a]];continue;}
      if(!/[0-7]/.test(s[a]))return null;
      let x=Number(s[a]);
      for(let j=1;j<3&&a+1<s.length&&/[0-7]/.test(s[a+1]);j++)x=8*x+Number(s[++a]);
      if(x>255)return null;
      raw[n++]=x;
    }
    return raw.subarray(0,n);
  }
  let budget=32*1024*1024,count=0;
  const seen=new WeakMap();
  const eq=(left,right,depth=0)=>{
    if(++count>100000||depth>32)return false;
    const p=left instanceof Ref?src.context.lookup(left):left;
    const q=right instanceof Ref?dst.context.lookup(right):right;
    if(!p||!q)return false;
    if(p===Nil||q===Nil)return p===q;
    if(p instanceof Name||p instanceof Num||p instanceof Bool||p instanceof Str||p instanceof Hex){
      if(paperOnly&&(p instanceof Str||p instanceof Hex)&&(q instanceof Str||q instanceof Hex)&&
         (p.constructor!==q.constructor||p.toString()!==q.toString()))return equalBytes(sheetString(p),sheetString(q));
      if(p.constructor!==q.constructor)return false;
      if(p instanceof Num&&(!Number.isFinite(p.asNumber())||p.asNumber()!==q.asNumber()))return false;
      return p.toString()===q.toString();
    }
    if(seen.get(p)?.has(q))return seen.get(p).get(q);
    if(!seen.has(p))seen.set(p,new WeakMap());
    seen.get(p).set(q,false);
    const check=(x,y)=>eq(x,y,depth+1);
    if(p instanceof Stream&&q instanceof Stream){
      formBox(p.dict);formBox(q.dict);
      if(recode&&(p===recode.l||q===recode.r)){
        if(p!==recode.l||q!==recode.r)return false;
        // The only caller has already checked both exact codec profiles.
        // Sample counts may only change for a pre-validated reduction.
        // The PDF drawing matrices and color spaces must match exactly.
        const keys=d=>d.keys().filter(k=>k!==Name.of("Length")&&
          !(recode.resize&&(k===Name.of("Width")||k===Name.of("Height")))&&
          !(recode.codecs&&(k===Name.of("Filter")||k===Name.of("DecodeParms"))));
        const names=keys(p.dict);
        if(names.length!==keys(q.dict).length)return false;
        for(const key of names){
          if(!q.dict.has(key)||!check(p.dict.get(key,true),q.dict.get(key,true)))return false;
        }
        recode.seen=true;
      }else if(!check(p.dict,q.dict)||!equalBytes(p.contents,q.contents))return false;
    }else if(p instanceof Arr&&q instanceof Arr){
      if(p.size()!==q.size())return false;
      for(let v=0;v<p.size();v++)if(!check(p.get(v),q.get(v)))return false;
    }else if(p instanceof Dict&&q instanceof Dict){
      const keys=p.keys();
      if(keys.length!==q.keys().length)return false;
      for(const k of keys){
        if(!q.has(k)||!check(p.get(k,true),q.get(k,true))&&
           !(k===Name.of("FontMatrix")&&rounded(p.get(k,true),q.get(k,true),true))&&
           !(k===Name.of("BBox")&&printedForm(p,q)))return false;
      }
    }else return false;
    seen.get(p).set(q,true);return true;
  };
  const compare=(p,q)=>!p&&!q||!!p&&!!q&&eq(p,q);
  // These documents need render-only verification. A nested reference
  // back to the page, a malformed graph or a missing object fails closed.
  const forbidden=["AcroForm","OCProperties","OutputIntents","NeedsRendering","Collection"];
  // A saved copy can contain an unused form dictionary with no widgets.
  // This exception is limited to a print cross-check with the same
  // content bytes and a verified sheet owner. A live form always vetoes.
  function hidden(doc,k){
    const key=Name.of(k);
    if(!doc.catalog.has(key))return false;
    if(!paperOnly||k!=="AcroForm")return true;
    const f=doc.catalog.lookup(key);
    if(!(f instanceof Dict)||f.keys().some(n=>!["Fields","DA","DR"].includes(n.decodeText())))return true;
    const fields=f.lookup(Name.of("Fields"));
    return f.has(Name.of("Fields"))&&(!(fields instanceof Arr)||fields.size()!==0);
  }
  if(forbidden.some(k=>hidden(src,k)||hidden(dst,k)))return false;
  function neutral(doc,entry){
    if(!entry)return true;
    const d=doc.context.lookup(entry);
    const attr=k=>d.lookup(Name.of(k));
    return d instanceof Dict&&d.keys().every(k=>["Type","S","CS","I"].includes(k.decodeText()))&&
      (!d.has(Name.of("Type"))||attr("Type")===Name.of("Group"))&&
      attr("S")===Name.of("Transparency")&&attr("CS")===Name.of("DeviceRGB")&&
      (!d.has(Name.of("I"))||attr("I")===Bool.True);
  }
  // A page inside one validated form chain can have new margins and
  // a new media box. This mode compares resources only. Its caller
  // separately proves every operator, clip, transform, glyph and pixel.
  if(mounted)return !photos&&!recode&&eq(first.Resources(),mounted);
  for(const k of ["MediaBox","CropBox","Rotate","Resources"]){
    if(photos&&k==="Resources"||turnOnly&&k==="Rotate")continue;
    const key=Name.of(k);
    const p=first.getInheritableAttribute(key),q=second.getInheritableAttribute(key);
    if(!compare(p,q)&&!((k==="MediaBox"||k==="CropBox")&&p&&q&&rounded(p,q,false)))return false;
  }
  for(const k of ["UserUnit","Group","BoxColorInfo","BleedBox","TrimBox","ArtBox","Contents"]){
    if(photos&&k==="Contents")continue;
    const key=Name.of(k);
    const p=first.get(key,true),q=second.get(key,true);
    if(k==="Contents"&&(!p||!q))return false;
    if(paperOnly&&k==="Group"&&neutral(src,p)&&neutral(dst,q))continue;
    if(!compare(p,q))return false;
  }
  return !photos||eq(photos[0],photos[1]);
}

// Some editors replace a one-element array by one stream and rename
// the local image resource. Parse only a complete one-image page:
// save, apply a diagonal matrix, paint that one object, restore.
// This is deliberately NOT normalization of arbitrary PDF content.
async function singlePhotoCommand(lib,doc,index){
  const {PDFName:Name,PDFNumber:Num,PDFDict:Dict,PDFArray:Arr,PDFRawStream:Stream}=lib;
  const key=k=>Name.of(k),pg=doc.getPage(index).node;
  const resources=pg.Resources();
  if(!(resources instanceof Dict)||resources.keys().length!==1)return null;
  const images=resources.lookup(key("XObject"));
  if(!(images instanceof Dict)||images.keys().length!==1)return null;
  const [alias]=images.keys();
  if(!/^\/[A-Za-z0-9_.-]{1,48}$/.test(alias.toString()))return null;
  const image=images.lookup(alias);
  if(!(image instanceof Stream))return null;
  if(image.dict.lookup(key("Subtype"))!==key("Image")||image.dict.lookup(key("Type"))!==key("XObject"))return null;
  const permitted=["Type","Subtype","Width","Height","Filter","ColorSpace","BitsPerComponent","DecodeParms","Length"];
  if(image.dict.keys().some(t=>!permitted.includes(t.toString().slice(1))))return null;
  let stream=pg.lookup(key("Contents"));
  if(stream instanceof Arr){
    if(stream.size()!==1)return null;
    stream=stream.lookup(0);
  }
  if(!(stream instanceof Stream)||stream.contents.length>512)return null;
  const props=stream.dict;
  if(props.keys().some(k=>k!==key("Length")&&k!==key("Filter"))||
     props.lookup(key("Length"),Num).asNumber()!==stream.contents.length)return null;
  let data=stream.contents;
  if(props.has(key("Filter"))){
    if(props.lookup(key("Filter"))!==key("FlateDecode")||typeof DecompressionStream==="undefined")return null;
    const flow=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const decoded=new Uint8Array(512);
    let n=0;
    try{
      while(true){
        const packet=await flow.read();
        if(packet.done)break;
        if(n+packet.value.length>decoded.length)return null;
        decoded.set(packet.value,n);n+=packet.value.length;
      }
    }finally{await flow.cancel().catch(()=>{});flow.releaseLock()}
    data=decoded.subarray(0,n);
  }
  const text=String.fromCharCode(...data);
  if(/[^\x20-\x7e\t\n\r]/.test(text))return null;
  const t=text.trim().split(/\s+/);
  if(t.length!==11||t[0]!=="q"||t[7]!=="cm"||t[8]!==alias.toString()||
     t[9]!=="Do"||t[10]!=="Q")return null;
  const matrix=t.slice(1,7);
  if(matrix.some((w,i)=>i===0||i===3?
     !/^[0-9]{1,5}(?:\.[0-9]{1,10})?$/.test(w)||Number(w)<=0:w!=="0"))return null;
  return {matrix:matrix.join(" "),image};
}
async function sameSinglePhoto(lib,src,i,dst,j,recode=null){
  const old=await singlePhotoCommand(lib,src,i);
  if(!old)return false;
  const next=await singlePhotoCommand(lib,dst,j);
  if(!next||old.matrix!==next.matrix)return false;
  return samePageProgram(lib,src,i,dst,j,recode,[old.image,next.image]);
}

// Graphs are retained only until the current alignment completes. There
// is no cross-document cache, persisted signature or page-number fallback.
async function pageProgram(a,i,b,j,signal){
  if(a.pages[i].dynamic||b.pages[j].dynamic||a.inkStamps.has(i)||b.inkStamps.has(j)||a.failed.length||b.failed.length||
     a.bytes.length+b.bytes.length>72*1024*1024||a.count+b.count>2400||
     !identicalArray(a.pages[i].view,b.pages[j].view))return false;
  const loadDoc=async book=>{
    const {lib}=await engine();
    const doc=await lib.PDFDocument.load(book.bytes,{updateMetadata:false,throwOnInvalidObject:true});
    if(doc.getPageCount()!==book.count)throw Error("无法复核页面对象");
    return doc;
  };
  try{
    a.programChecks??=new Map();
    const k=i+"/"+j;
    if(a.programChecks.has(k))return a.programChecks.get(k);
    const {lib}=await engine();
    a.programSource??=loadDoc(a);
    const src=await a.programSource;
    signal?.throwIfAborted();
    b.programSource??=loadDoc(b);
    const dst=await b.programSource;
    signal?.throwIfAborted();
    const equal=samePageProgram(lib,src,i,dst,j)||
      (!a.pages[i].text&&!b.pages[j].text&&
        !a.pages[i].raw&&!b.pages[j].raw&&await sameSinglePhoto(lib,src,i,dst,j));
    a.programChecks.set(k,equal);
    return equal;
  }catch{signal?.throwIfAborted();return false}
}
// After an unstable render, equality of the page program is mandatory.
// Require at least one exact second-size pixel match as well. Neither
// a close-looking image nor a changed stamp can use this path.
async function recheckPrint(a,i,b,j,signal){
  if(!await pageProgram(a,i,b,j,signal))return false;
  for(const width of [1117,1443,927]){
    const at=async(book,k)=>{
      signal?.throwIfAborted();
      return fingerprintPrint(book,k,width,false);
    };
    // Fonts can settle at different frames in the two workers. Require
    // an identical frame from each file at this independent resolution.
    const l=await at(a,i),r=await at(b,j);
    if(l===r)return true;
    await nextPaint();
    const right=await at(b,j);
    if(right===l)return true;
    const left=await at(a,i);
    if(left===r||left===right)return true;
  }
  return false;
}
// Markup over a scanned page or disconnected lines. No text is guessed.
// Require an independently identified page, identical drawing program,
// matching visible page, and the original valid markup coordinates.
function inBounds(page,quad){
  const [l,b,r,t]=page.view;
  for(let k=0;k<quad.length;k+=8){
    const [x0,y0,x1,y1]=viewportBounds(quad.slice(k,k+8));
    if(x0<l-.01||x1>r+.01||y0<b-.01||y1>t+.01||x1-x0<.15||y1-y0<.15)return false;
  }
  return true;
}
async function printOnly(a,b,rows,plans,progress,signal,margin){
  if(b.signed||b.outputUnavailable||a.failed.length||b.failed.length)return;
  const list=rows.filter(r=>!plans.has(r)&&!r.brokenEdit&&!r.strokes&&
    !r.replyTo&&SUPPORTED.includes(r.type)&&r.anchored&&r.paper&&!r.paper.blocked&&
    !r.paper.role&&!(r.paper.flags&~28)&&Number.isFinite(r.opacity)&&r.opacity>0&&safeQuad(r.quad)&&
    ["fragment","no_text","unmapped"].includes(r.issue));
  if(!list.length)return;
  try{
    const typed=p=>p.text.length>=80&&new Set(p.text.slice(0,2048)).size>=13?p.text:"";
    const source=a.pages.map(typed),dest=b.pages.map(typed);
    const paired=pairPages(a.core,source,dest);
    let left,images,proposals;
    const proofs=new Map();
    for(const r of list){
      signal?.throwIfAborted();
      const i=r.page;
      let j=paired[i],rebuild=false;
      if(!source[i]){
        if(!images){
          const v=await sheetMap(a,b,progress,signal);
          left=v.left;images=pairPages(a.core,v.left,v.right);
          proposals=await detailScans(a,b,progress,signal);
        }
        if(!left[i]?.startsWith("full/"))continue;
        j=images[i];
        if(!a.pages[i].text&&proposals.length){
          // An exact match and a second compressed copy are ambiguous.
          const target=proposals[i];
          if(j===-2)continue;
          if(j>=0&&j!==target&&!await checkedPermutation(a,b,left,images,signal))continue;
          if(j<0&&target>=0){j=target;rebuild=true}
        }
      }
      if(!(j>=0)||b.existing.some(o=>o.page===j)||
         !checkQuads(a,{page:i},r.quad)||!checkQuads(b,{page:j},r.quad))continue;
      if(!inBounds(a.pages[i],r.quad))continue;
      if(!proofs.has(i)){
        let proof=false;
        if(!rebuild&&await pageProgram(a,i,b,j,signal)&&await proveSheet(a,i,b,j,signal)){
          proof="page_markup";
        }else if(!source[i]&&proposals?.[i]===j){
          // Color values can be identical even if a JPEG was unpacked
          // and rewritten as raw pixels. Verify that case independently.
          proof=await reproducedScan(a,i,b,j,signal);
        }
        proofs.set(i,proof);
      }
      let reason=proofs.get(i);
      if(!reason&&source[i]&&await margin?.(r,i,j)){
        r.marginSource=true;
        reason="page_markup";
      }
      if(!reason)continue;
      const label=r.labelText="原页第 "+(i+1)+" 页 · 保留原标记位置";
      plans.set(r,confirmedPlacement(a,b,r,j,reason,label,r.quad));
    }
  }catch{signal?.throwIfAborted()}
}
// The first small paint is a candidate index, not a proof of
// uniqueness. A font that becomes ready between adjacent copies can
// make just one thumbnail differ. Join competing keys within EACH
// book, without ever inventing an isolated match across books.
// Every new agreement made here is necessarily many-to-one, one-to-
// many or many-to-many. It can only request review or block a move.
async function guardPaperTwins(a,b,left,right,signal){
  const parent=new Map();
  const root=key=>{
    let r=key;
    while(parent.has(r))r=parent.get(r);
    while(key!==r){
      const next=parent.get(key);
      parent.set(key,r);key=next;
    }
    return r;
  };
  function link(l,r){
    const u=root(l),v=root(r);
    if(u!==v)parent.set(v,u);
  }
  async function check(book,ids){
    const groups=new Map();
    for(const [index,p]of book.pages.entries()){
      const text=p.text||p.raw||"";
      if(!groups.has(text))groups.set(text,[]);
      groups.get(text).push(index);
    }
    for(const [text,group]of groups){
      if(group.length<2||group.every(i=>ids[i]===ids[group[0]]))continue;
      const seen=new Map();
      for(let at=group.length-1;at>=0;at--){
        signal?.throwIfAborted();
        const i=group[at],p=book.pages[i];
        let signature;
        if(text){
          // Same text with identical glyph positions remains ambiguous
          // even when page graphics appear to distinguish the sheets.
          const grid=await book.grid(i);
          signature=await fingerprint(grid);
        }else{
          // A separate pass in reverse order and at a new resolution.
          // Do not mutate the scan proposal grid or use an image tolerance.
          signature=await fingerprintPrint(book,i,283,false);
        }
        const key=[p.rotation,p.unit,...p.view.map(v=>Math.round(v*100)),signature].join("/");
        if(seen.has(key))link(ids[seen.get(key)],ids[i]);
        else seen.set(key,i);
      }
    }
  }
  await check(a,left);
  await check(b,right);
  return {left:left.map(root),right:right.map(root)};
}
async function sheetMap(a,b,progress,signal){
  if(b.sheetIDs)return b.sheetIDs;
  const left=await inkIndex(a,(i,n)=>progress?.(i,a.count+b.count,"sheets"),signal);
  const right=await inkIndex(b,(j,n)=>progress?.(a.count+j,a.count+b.count,"sheets"),signal);
  return b.sheetIDs=await guardPaperTwins(a,b,left,right,signal);
}

// Two visually close forms may co-exist only under a proven bijection.
// Comparing page programs as well as the full inventory is important
// when one of the targets is an additional compressed copy.
async function checkedPermutation(a,b,left,images,signal){
  if(b.provenInventory!==undefined)return b.provenInventory;
  b.provenInventory=false;
  if(a.count!==b.count||images.length!==a.count||images.length>128||
     images.some(k=>k<0)||new Set(images).size!==images.length)return false;
  for(const [i,j]of images.entries()){
    if(!left[i]?.startsWith("full/")||!await pageProgram(a,i,b,j,signal))return false;
  }
  return b.provenInventory=true;
}
