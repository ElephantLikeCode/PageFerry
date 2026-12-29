// Typed notes. Permit the passive, normal appearance of a simple FreeText
// annotation. Never use an object copier or transplant the original Resources,
// rich text, links, actions, streams with file filters, or popup dictionaries.
// Font descriptors are regenerated from a bounded set of typed values. Only
// fonts used by a text operator are included. This path cannot move a note
// to reflowed text, choose a repeated page, or override a document veto.
function noteTextProgram(raw,table,defaults=false){
  inkRequire(raw.length<=(defaults?1024:100000));
  const src=Array.from(raw,v=>String.fromCharCode(v)).join("");
  inkRequire(src.length>0&&src.length<=(defaults?1024:100000));
  const white=/[\x00\x09\x0a\x0c\x0d\x20]/;
  const cut=/[\x00\x09\x0a\x0c\x0d\x20()<>\[\]{}%/]/;
  let pos=0,depth=0,marked=0,run=defaults,drawn=0,haveFont=false;
  let pack=null;
  const args=[],used=new Set(),copied=[];
  const id=v=>/^[A-Za-z0-9_+.:-]{1,110}$/.test(v)&&!(v in Object.prototype);
  // #xx is PDF name syntax, not part of the font family. Accept
  // escaped spaces and high bytes in a DA font token, leaving its
  // spelling intact. Never accept delimiters, NUL or line escapes.
  function defaultName(k){
    if(!/^(?:[a-zA-Z0-9_+.,:-]|#[a-fA-F0-9]{2}){1,125}$/.test(k))return false;
    const value=k.replace(/#([a-fA-F0-9]{2})/g,(_,b)=>String.fromCharCode(parseInt(b,16)));
    return /^[a-zA-Z0-9_+. ,:\x80-\xff-]+$/.test(value)&&!(value in Object.prototype);
  }
  const states=new Set(("q Q cm w J j M d i gs m l c v y h re S s f F f* B B* b b* n W W* "+
     "CS cs SC sc G g RG rg K k").split(" "));
  const text=new Set("Tc Tw Tz TL Tf Tr Ts Td TD Tm T* Tj TJ ' \"".split(" "));
  const appearance=new Set("Tc Tw Tz TL Tf Tr Ts G g RG rg K k".split(" "));
  while(pos<src.length){
    const begin=pos,c=src[pos++];
    if(white.test(c))continue;
    if(c==="%"){while(pos<src.length&&!/[\r\n]/.test(src[pos]))pos++;continue}
    let token="";
    if(c==="("){
      let balance=1;
      while(pos<src.length&&balance){
        const q=src[pos++];
        if(q==="\\")pos++;
        else if(q==="(")inkRequire(++balance<=16);
        else if(q===")")balance--;
      }
      inkRequire(balance===0&&pos<=src.length);
      token="str";
    }else if(c==="<"){
      while(pos<src.length&&src[pos]!==">")inkRequire(/[a-fA-F0-9\s]/.test(src[pos++]));
      inkRequire(src[pos++]===">");
      token="str";
    }else if(c==="["){
      inkRequire(!pack);pack=[];copied.push(c);continue;
    }else if(c==="]"){
      inkRequire(pack&&pack.length<=25000);pack=null;token="array";
    }else{
      inkRequire(c==="/"||!cut.test(c));
      while(pos<src.length&&!cut.test(src[pos]))pos++;
      const t=src.slice(begin,pos);
      if(c==="/"){
        inkRequire(defaults?defaultName(t.slice(1)):id(t.slice(1)));
        token=t;
      }else if(/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t)){
        inkRequire(finiteInk(+t));token="num";
      }else{
        inkRequire(!pack&&args.length<40);
        if(defaults)inkRequire(appearance.has(t));
        if(t==="q")inkRequire(++depth<=24);
        else if(t==="Q")inkRequire(--depth>=0);
        else if(t==="BMC")inkRequire(args.length===1&&args[0]==="/Tx"&&++marked<=5);
        else if(t==="EMC")inkRequire(--marked>=0);
        else if(t==="BT"){inkRequire(!run);run=true}
        else if(t==="ET"){inkRequire(run);run=false}
        else if(t==="Tf"){
          inkRequire(run&&args.length===2&&args[0][0]==="/"&&args[1]==="num");
          const alias=args[0].slice(1);
          if(!defaults){inkRequire(table.fonts.has(alias));used.add(alias)}
          haveFont=true;
        }else if(["Tj","TJ","'",'"'].includes(t)){
          inkRequire(run&&haveFont&&args.length&&args.at(-1)===(t==="TJ"?"array":"str"));
          drawn++;
        }else if(t==="gs"||t==="CS"||t==="cs"){
          inkRequire(args.length===1&&args[0][0]==="/");
          const arg=args[0].slice(1);
          if(t==="gs")inkRequire(Object.hasOwn(table.ExtGState,arg));
          else inkRequire(["DeviceGray","DeviceRGB","DeviceCMYK"].includes(arg)||Object.hasOwn(table.ColorSpace,arg));
        }else{
          inkRequire(states.has(t)||run&&text.has(t));
          inkRequire(args.every(a=>a==="num"||a==="array"&&t==="d"));
        }
        args.length=0;
      }
    }
    copied.push(src.slice(begin,pos));
    if(token){
      if(pack){inkRequire(token==="num"||token==="str");pack.push(token)}
      else args.push(token);
    }
    inkRequire(copied.length<44000);
  }
  inkRequire(!args.length&&!pack&&!depth&&!marked&&run===defaults&&haveFont&&(defaults||drawn));
  return {bytes:Uint8Array.from(copied.join(" "),s=>s.charCodeAt(0)),used};
}

// Structural checks for one compact Type 2 face from a FreeText form.
// CFF 1.0 sections 4–16 (Adobe TN 5176). Only the name-keyed structure
// with one private dictionary is admitted. The PDF descriptor can be
// CIDFontType0C with an Identity-H descendant, as in MuPDF's fallback
// Latin face. Never interpret a CharString, or convert one font format
// to another. Unsupported font programs make the note ineligible.
function compactNoteFace(bytes){
  const need=inkRequire,n=bytes.length;
  need(n>=20&&bytes[0]===1&&bytes[1]===0&&bytes[2]===4&&bytes[3]>0&&bytes[3]<=4);
  function read(p,size){
    need(Number.isSafeInteger(p)&&p>=0&&size>0&&size<=4&&p+size<=n);
    let v=0;
    for(let k=0;k<size;k++)v=v*256+bytes[p+k];
    return v;
  }
  function index(p){
    const count=read(p,2);
    if(!count)return {count,end:p+2};
    const size=read(p+2,1),table=p+3,start=table+(count+1)*size-1;
    need(count<=32768&&size>=1&&size<=4&&start<n);
    let prev=1;
    for(let j=0;j<=count;j++){
      const v=read(table+j*size,size);
      need(v>=prev&&(j!==0||v===1)&&v+start<=n);
      prev=v;
    }
    return {count,begin:start+1,end:start+prev};
  }
  const names=index(4);
  need(names.count===1&&names.end>names.begin&&names.end-names.begin<=127);
  const name=String.fromCharCode(...bytes.subarray(names.begin,names.end));
  need(/^[A-Za-z0-9_+.,:-]+$/.test(name));
  const top=index(names.end),strings=index(top.end),globals=index(strings.end);
  need(top.count===1&&strings.count<=8192);
  function dict(p,end,priv){
    need(Number.isInteger(p)&&Number.isInteger(end)&&p>=0&&end>p&&end-p<=32768&&end<=n);
    const map=new Map();
    let values=[];
    while(p<end){
      const key=bytes[p++];
      if(key<=21){
        const op=key===12?1200+read(p++,1):key;
        if(priv)need((op>=6&&op<=11)||(op>=19&&op<=21)||(op>=1209&&op<=1214)||(op>=1217&&op<=1219));
        else need(op<=5||(op>=13&&op<=18)||(op>=1200&&op<=1208));
        need(!map.has(op)&&values.length>0);
        map.set(op,values);values=[];
        continue;
      }
      let v;
      if(key>=32&&key<=246)v=key-139;
      else if(key>=247&&key<=250)v=108+256*(key-247)+read(p++,1);
      else if(key>=251&&key<=254)v=-108-256*(key-251)-read(p++,1);
      else if(key===28){v=(read(p,2)<<16)>>16;p+=2}
      else if(key===29){v=read(p,4)|0;p+=4}
      else if(key===30){
        let done=false;
        for(let l=0;l<40&&p<end;l++){
          const b=bytes[p++],hi=b>>4,lo=b&15;
          need(hi!==13&&lo!==13&&(hi!==15||lo===15));
          if(lo===15){done=true;break}
        }
        need(done);v=null;
      }else need(false);
      need(values.length<48);values.push(v);
    }
    need(p===end&&!values.length);
    return map;
  }
  const ints=(values,k)=>{
    need(values?.length===k&&values.every(x=>Number.isInteger(x)&&x>=0&&x<=n));
    return values;
  };
  const root=dict(top.begin,top.end,false);
  need(!root.has(1206)||ints(root.get(1206),1)[0]===2);
  const glyphsAt=ints(root.get(17),1)[0];
  need(glyphsAt>=globals.end);
  const glyphs=index(glyphsAt);
  need(glyphs.count>=1&&glyphs.end>glyphs.begin);
  if(root.has(15)){
    let p=ints(root.get(15),1)[0];
    if(p>2){
      need(p>=globals.end);
      const fmt=read(p++,1);
      if(fmt===0)need(p+2*(glyphs.count-1)<=n);
      else{
        need(fmt===1||fmt===2);
        let count=1;
        while(count<glyphs.count){
          const more=read(p+2,fmt);
          need(read(p,2)+more<=65535);
          count+=1+more;p+=2+fmt;
        }
        need(count===glyphs.count);
      }
    }
  }
  if(root.has(16)){
    let p=ints(root.get(16),1)[0];
    if(p>1){
      need(p>=globals.end);
      const fmt=read(p++,1),length=read(p++,1);
      need((fmt&127)<=1);
      p+=length*((fmt&1)+1);
      if(fmt&128)p+=1+read(p,1)*3;
      need(p<=n);
    }
  }
  const [len,off]=ints(root.get(18),2);
  need(off>=globals.end&&off+len<=n);
  const internal=dict(off,off+len,true);
  let last=Math.max(glyphs.end,off+len);
  if(internal.has(19)){
    const delta=ints(internal.get(19),1)[0];
    need(delta>=len);
    last=Math.max(last,index(off+delta).end);
  }
  need(last===n);
}

function typedNoteReader(lib,get,name,number,list,pathData){
  const {PDFArray:Arr,PDFDict:Dict,PDFRawStream:Stream,PDFName:Name,PDFString:Str,PDFHexString:Hex}=lib;
  const cache=new Map();
  let allowance=48*1024*1024;
  const budget=n=>{allowance-=n;inkRequire(allowance>=0)};
  const shape=(d,keys)=>{
    const allow=new Set(keys.split(" "));
    inkRequire(d instanceof Dict&&d.keys().every(k=>allow.has(k.decodeText())));
  };
  const small=v=>{
    const n=name(v);
    inkRequire(n&&/^[A-Za-z0-9_+.,:-]{1,135}$/.test(n)&&!(n in Object.prototype));
    return n;
  };
  // A font family is a PDF Name value, never a resource key, DA token
  // or stream instruction. Some producers put escaped word spaces in
  // these values (for example Droid#20Sans#20Fallback#20Regular).
  // Reconstruct a fresh Name only after a byte-for-byte round trip.
  const family=v=>{
    const n=name(v);
    if(!n.includes(" "))return small(v);
    inkRequire(n.length<=127&&/^[A-Za-z0-9_+.,:-]+(?: [A-Za-z0-9_+.,:-]+)+$/.test(n));
    const encoded=Name.of(n);
    inkRequire(encoded.decodeText()===n&&encoded.asString().length<=128);
    return n;
  };
  const asString=v=>{
    inkRequire(v instanceof Str||v instanceof Hex);
    return v.asBytes();
  };
  const string=v=>{
    const raw=asString(v);
    inkRequire(raw.length>0&&raw.length<70&&raw.every(c=>c>=33&&c<=126));
    return Hex.of(Array.from(raw,c=>c.toString(16).padStart(2,"0")).join(""));
  };
  const stream=async (d,role)=>{
    inkRequire(d instanceof Stream);
    const compact=role==="compact",font=compact||role==="face";
    shape(d.dict,compact?"Length Length1 Filter Subtype":font?"Length Length1 Filter":"Length Filter");
    // Byte lengths use the stream budget, independent of page coordinates.
    const sz=get(d.dict,"Length")?.asNumber?.();
    inkRequire(Number.isSafeInteger(sz)&&sz===d.contents.length);
    if(compact)inkRequire(name(get(d.dict,"Subtype"))==="CIDFontType0C");
    const bytes=await pathData(d,font?6*1024*1024:1024*1024);
    budget(bytes.length);
    const declared=get(d.dict,"Length1");
    if(declared)inkRequire(declared.asNumber?.()===bytes.length);
    if(compact){
      compactNoteFace(bytes);
      return {data:bytes,compact:true};
    }
    if(role==="face"){
      // One sfnt face. Reject collections, SVGs, and broken bounds.
      inkRequire(bytes.length>=28);
      const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      const count=view.getUint16(4);
      inkRequire([0x10000,0x74727565].includes(view.getUint32(0))&&count>0&&count<160&&12+count*16<=bytes.length);
      const tables=new Set();
      for(let i=12;i<12+count*16;i+=16){
        const tag=view.getUint32(i);
        inkRequire(!tables.has(tag)&&tag!==0x53564720&&view.getUint32(i+8)+view.getUint32(i+12)<=bytes.length);
        tables.add(tag);
      }
      inkRequire([0x68656164,0x6d617870,0x676c7966].every(k=>tables.has(k)));
      return {data:bytes,face:true};
    }
    if(role==="glyphs"){
      inkRequire(bytes.length%2===0&&bytes.length<=131072);
      return {data:bytes};
    }
    // Only declarative ToUnicode tables in the normal PDF CMap subset.
    let t=new TextDecoder("ascii").decode(bytes).replace(/%[^\r\n]*/g," ");
    inkRequire(!/[^\x09\x0a\x0c\x0d -~]/.test(t)&&/\bbegincmap\b/.test(t)&&/\bendcmap\b/.test(t));
    // Some writers misspell the resource operator in their boilerplate
    // after endcmap. Regenerate this fixed trailer, never compile or copy
    // unknown operators. Accept only the normal syntax within the map.
    t=t.replace(/\bendcmap\s+CMapName\s+currentdict\s*\/CMap\s+difineresource\s+pop\s+end\s+end\s*$/,
      "endcmap\nCMapName currentdict /CMap defineresource pop\nend end\n");
    const parts=t.replace(/<<|>>|\/[a-zA-Z0-9_.+,-]{1,142}|\([A-Za-z0-9_ .,+:-]{0,120}\)|<[a-fA-F0-9\s]{1,640}>|[\[\]]/g," ").trim().split(/\s+/);
    const ok=new Set("begin end def dict findresource currentdict defineresource pop dup begincmap endcmap beginbfchar endbfchar beginbfrange endbfrange begincodespacerange endcodespacerange CMapName".split(" "));
    inkRequire(parts.every(v=>ok.has(v)||/^\d{1,7}$/.test(v)));
    return {data:new TextEncoder().encode(t)};
  };
  const descriptor=async (d,k,base)=>{
    const fields="Flags ItalicAngle Ascent Descent CapHeight StemV FontWeight AvgWidth MaxWidth MissingWidth StemH XHeight Leading";
    shape(d,"Type FontName FontFamily FontStretch FontBBox FontFile2 FontFile3 "+fields);
    // A producer may include optional descriptive strings even in a
    // fully embedded face. Keep the embedded face, discard this metadata.
    if(get(d,"FontFamily")||get(d,"FontStretch")){
      inkRequire(k==="TrueType"&&get(d,"FontFile2")&&!get(d,"FontFile3"));
      if(get(d,"FontFamily")){
        const bytes=asString(get(d,"FontFamily"));
        inkRequire(bytes.length>0&&bytes.length<=128&&bytes.every(n=>n>=32&&n<=126));
      }
      if(get(d,"FontStretch"))inkRequire(["UltraCondensed","ExtraCondensed","Condensed","SemiCondensed","Normal",
        "SemiExpanded","Expanded","ExtraExpanded","UltraExpanded"].includes(name(get(d,"FontStretch"))));
    }
    inkRequire(name(get(d,"Type"))==="FontDescriptor");
    // A small set of predefined, unembedded CJK faces is sometimes
    // emitted with a string in FontName. Accept that spelling only if
    // every byte matches the already validated descendant's BaseFont.
    let label=get(d,"FontName");
    if(label instanceof Str||label instanceof Hex){
      const bytes=asString(label);
      inkRequire(k==="CIDFontType0"&&!get(d,"FontFile2")&&!get(d,"FontFile3")&&
        ["Mincho","Gothic","Song","Heiti","Ming","Fangti","Batang","Dotum"].includes(base)&&
        base.length===bytes.length&&bytes.every((v,i)=>v===base.charCodeAt(i)));
      label=Name.of(base);
    }
    const obj={Type:"FontDescriptor",FontName:family(label),FontBBox:list(get(d,"FontBBox"),4)};
    inkRequire(obj.FontBBox.length===4);
    for(const key of fields.split(" "))if(get(d,key))obj[key]=number(get(d,key));
    if(get(d,"FontFile3")){
      inkRequire(k==="CIDFontType0"&&!get(d,"FontFile2"));
      obj.FontFile3=await stream(get(d,"FontFile3"),"compact");
    }
    if(get(d,"FontFile2"))obj.FontFile2=await stream(get(d,"FontFile2"),"face");
    return obj;
  };
  function mapping(value){
    if(value instanceof Name){
      const e=name(value);
      inkRequire(["WinAnsiEncoding","MacRomanEncoding","MacExpertEncoding","Identity-H","GBK-EUC-H","GB-EUC-H","UniGB-UTF16-H",
       "UniGB-UCS2-H","GBpc-EUC-H","KSC-EUC-H","UniKS-UCS2-H","UniJIS-UCS2-H","UniJIS-UTF16-H","ETen-B5-H","UniCNS-UCS2-H","90ms-RKSJ-H"].includes(e));
      return e;
    }
    shape(value,"Type BaseEncoding Differences");
    const item={Type:"Encoding"};
    const base=get(value,"BaseEncoding");
    if(base){inkRequire(base instanceof Name);item.BaseEncoding=mapping(base)}
    const delta=get(value,"Differences");
    inkRequire(delta instanceof Arr&&delta.size()<=600);
    item.Differences=Array.from({length:delta.size()},(_,i)=>{
      const x=delta.lookup(i);
      return x instanceof Name?small(x):number(x);
    });
    return item;
  }
  async function readFont(d,child=false){
    if(cache.has(d)){
      const saved=cache.get(d);inkRequire(saved&&saved.child===child);return saved;
    }
    inkRequire(cache.size<280);
    cache.set(d,null);
    shape(d,"Type Subtype Name BaseFont Encoding FirstChar LastChar Widths FontDescriptor ToUnicode DescendantFonts W DW CIDSystemInfo CIDToGIDMap");
    const k=small(get(d,"Subtype"));
    inkRequire(name(get(d,"Type"))==="Font"&&
      (child?["CIDFontType0","CIDFontType2"]:["Type0","TrueType","Type1"]).includes(k));
    const obj={Type:"Font",Subtype:k,BaseFont:family(get(d,"BaseFont"))};
    if(get(d,"Name"))obj.Name=small(get(d,"Name"));
    if(get(d,"FontDescriptor"))obj.FontDescriptor=await descriptor(get(d,"FontDescriptor"),k,obj.BaseFont);
    if(get(d,"ToUnicode"))obj.ToUnicode=await stream(get(d,"ToUnicode"),"unicode");
    if(get(d,"Encoding"))obj.Encoding=mapping(get(d,"Encoding"));
    if(k==="Type0"){
      const ref=get(d,"DescendantFonts");
      inkRequire(ref instanceof Arr&&ref.size()===1&&typeof obj.Encoding==="string");
      const linked=await readFont(ref.lookup(0),true);
      if(linked.font.FontDescriptor?.FontFile3){
        inkRequire(obj.Encoding==="Identity-H"&&!linked.font.CIDToGIDMap);
      }
      obj.DescendantFonts=[linked];
    }else if(child){
      const info=get(d,"CIDSystemInfo");
      shape(info,"Registry Ordering Supplement");
      obj.CIDSystemInfo={Registry:string(get(info,"Registry")),Ordering:string(get(info,"Ordering")),Supplement:number(get(info,"Supplement"))};
      if(get(d,"DW"))obj.DW=number(get(d,"DW"));
      const w=get(d,"W");
      if(w){
        inkRequire(w instanceof Arr&&w.size()<=30000);
        budget(w.size()*12);
        obj.W=Array.from({length:w.size()},(_,i)=>{
          const x=w.lookup(i);
          if(!(x instanceof Arr))return number(x);
          budget(x.size()*12);return list(x,65536);
        });
      }
      const gids=get(d,"CIDToGIDMap");
      if(gids)obj.CIDToGIDMap=name(gids)==="Identity"?"Identity":await stream(gids,"glyphs");
    }else if(get(d,"Widths")){
      const widths=list(get(d,"Widths"),256);
      const lo=number(get(d,"FirstChar")),hi=number(get(d,"LastChar"));
      inkRequire(lo>=0&&hi<=255&&hi>=lo&&hi-lo+1===widths.length);
      Object.assign(obj,{Widths:widths,FirstChar:lo,LastChar:hi});
    }
    const f={font:obj,child};cache.set(d,f);return f;
  }
  // A few typewriters omit /DA, yet provide a complete simple normal
  // appearance. Recover the default only from a single measured run of
  // one standard face. No rich-text CSS, fallback names or substitute
  // characters. An unrecognised token rejects just this note.
  async function recoverTypewriter(bytes,fonts,hint,resources){
    const {d,rect,target}=hint;
    inkRequire(target.IT==="FreeTextTypeWriter"&&!target.DA&&target.Q===0&&fonts.keys().length===1);
    inkRequire(number(get(d,"CA"),1)===1&&
      !["RC","CL","RD","RT","DS2","State","OC","Measure","Border","BS","BE","LE","Rotate","ExData"].some(k=>get(d,k)));
    for(const group of ["ColorSpace","XObject","ExtGState"])inkRequire(!Object.keys(resources[group]).length);
    const key=fonts.keys()[0],token=small(key);
    inkRequire(/^[A-Za-z][A-Za-z0-9_+-]{0,49}$/u.test(token));
    const font=fonts.lookup(key);
    shape(font,"Type Subtype BaseFont Encoding");
    inkRequire(name(get(font,"Type"))==="Font"&&name(get(font,"Subtype"))==="Type1"&&
      name(get(font,"BaseFont"))==="Helvetica"&&["MacRomanEncoding","WinAnsiEncoding"].includes(name(get(font,"Encoding"))));
    const body=get(d,"Contents").decodeText();
    inkRequire(body.length<=16000&&/^[\x20-\x7e\r\n\t–—“”‘’…•]+$/u.test(body));
    const words=t=>t.trim().replace(/[ \t\r\n]+/g," ");
    const line=words(body);
    // Compare a decoded word with the note, but print the original
    // glyph codes. These are the eight unambiguous punctuation entries
    // below in PDF MacRomanEncoding or WinAnsiEncoding, respectively.
    const slots=name(get(font,"Encoding"))==="MacRomanEncoding"?
      [0xd0,0xd1,0xd2,0xd3,0xd4,0xd5,0xc9,0xa5]:[0x96,0x97,0x93,0x94,0x91,0x92,0x85,0x95];
    const letter=x=>(x>=32&&x<=126)||slots.includes(x);
    const decode=word=>Array.from(word,c=>{
      const i=slots.indexOf(c.charCodeAt(0));
      return i<0?c:"–—“”‘’…•"[i];
    }).join("");
    inkRequire(line&&bytes.length<=80000&&bytes.every(x=>letter(x)||[9,10,13].includes(x)));
    const source=Array.from(bytes,v=>String.fromCharCode(v)).join("");
    let i=0,at=0;
    const skip=()=>{while(i<source.length&&/[\t\r\n ]/.test(source[i]))i++};
    const read=()=>{
      skip();const start=i;
      while(i<source.length&&!/[\t\r\n ()<>]/.test(source[i]))i++;
      inkRequire(i>start&&i-start<96);return source.slice(start,i);
    };
    const expect=v=>inkRequire(read()===v);
    const num=()=>{
      const word=read();
      inkRequire(/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/u.test(word)&&word.length<=19&&finiteInk(+word));
      return +word;
    };
    const seq=(n,op)=>{
      const data=Array.from({length:n},num);
      expect(op);return data;
    };
    const string=()=>{
      skip();
      const lhs=source[i++];
      let value="";
      if(lhs==="("){
        while(i<source.length&&source[i]!==")"){
          let v=source[i++];
          if(v==="\\"){
            v=source[i++];
            if(v&&/[0-7]/.test(v)){
              for(let j=0;j<2&&i<source.length&&/[0-7]/.test(source[i]);j++)v+=source[i++];
              v=String.fromCharCode(parseInt(v,8));
            }else inkRequire(["\\","(",")"].includes(v));
          }else inkRequire(v!=="(");
          value+=v;
        }
        inkRequire(source[i++]===")");
      }else{
        inkRequire(lhs==="<");
        while(i<source.length&&source[i]!==">"){
          const two=source.slice(i,i+2);
          inkRequire(/^[0-9A-Fa-f]{2}$/u.test(two));i+=2;
          value+=String.fromCharCode(parseInt(two,16));
        }
        inkRequire(source[i++]===">");
      }
      inkRequire(value.length>0&&value.length<=4096&&Array.from(value).every(v=>letter(v.charCodeAt(0))));
      return value;
    };
    inkRequire(identicalArray(seq(6,"cm"),[1,0,0,1,0,0]));
    expect("q");expect("BT");expect("/DeviceRGB");expect("CS");
    const edge=seq(3,"SCN");expect("/DeviceRGB");expect("cs");
    const rgb=seq(3,"scn");
    inkRequire(identicalArray(edge,rgb)&&rgb.every(x=>x>=0&&x<=1)&&closeShape(rgb,list(get(d,"C"),3)));
    expect("/"+token);
    const size=seq(1,"Tf")[0];
    inkRequire(size>=2&&size<=144);
    const fmt=v=>lib.PDFNumber.of(v).toString();
    const fill=rgb.map(fmt).join(" "),tf="/Helv "+fmt(size)+" Tf";
    const ops=["q","BT",fill+" RG",fill+" rg",tf];
    let count=0,last;
    skip();
    while(!source.startsWith("ET",i)){
      inkRequire(++count<=200);
      const matrix=seq(6,"Tm"),x=matrix[4],y=matrix[5];
      inkRequire(identicalArray(matrix.slice(0,4),[1,0,0,1])&&x>=rect[0]&&x<rect[2]&&y>=rect[1]&&y<=rect[3]);
      inkRequire(last===undefined||y<last);last=y;
      const v=string(),piece=words(decode(v));
      if(at&&line[at]===" ")at++;
      inkRequire(piece&&line.startsWith(piece,at));at+=piece.length;
      const hex=Array.from(v,c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
      expect("Tj");skip();
      ops.push(matrix.map(fmt).join(" ")+" Tm","<"+hex+"> Tj");
    }
    expect("ET");expect("Q");skip();
    inkRequire(count&&i===source.length&&at===line.length);
    ops.push("ET","Q");
    const encoded=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
    target.DA=Str.of(tf+" "+fill+" rg");
    resources.Font={Helv:await readFont(font)};
    return noteTextProgram(encoded(ops.join("\n")),{...resources,fonts:new Set(["Helv"])}).bytes;
  }
  async function program(resources,r,bytes,restore){
    const fonts=get(r,"Font");
    inkRequire(fonts instanceof Dict&&fonts.keys().length<=18);
    if(restore)return recoverTypewriter(bytes,fonts,restore,resources);
    const keys=new Map(fonts.keys().map(k=>[small(k),k]));
    const spec=noteTextProgram(bytes,{...resources,fonts:keys});
    const values={};
    for(const k of spec.used)values[k]=await readFont(fonts.lookup(keys.get(k)));
    resources.Font=values;
    return spec.bytes;
  }
  function annotation(d,row,page){
    const intent=get(d,"IT");
    const original=intent?name(intent):"";
    const type=original==="FreeTextTypewriter"?"FreeTextTypeWriter":original;
    const arrow=type==="FreeTextCallout";
    const ending=get(d,"LE");
    inkRequire((!intent||type)&&["","FreeText","FreeTextTypeWriter","FreeTextCallout"].includes(type)&&!get(d,"ExData")&&!get(d,"RT"));
    if(ending)inkRequire(["None","OpenArrow","ClosedArrow"].includes(name(ending)));
    if(arrow)inkRequire(get(d,"CL")&&get(d,"RD")&&ending);
    inkRequire(!get(d,"State")&&!get(d,"StateModel")&&!get(d,"FS"));
    const flags=number(get(d,"F"),0);
    inkRequire((flags===0||flags===4)&&row.body.trim().length>0&&row.body.length<=64000);
    const q=number(get(d,"Q"),0);
    inkRequire([0,1,2].includes(q));
    const out={Q:q,IT:type||undefined};
    if(d.has(Name.of("DA"))){
      const raw=asString(get(d,"DA"));
      inkRequire(raw.length>0&&raw.length<=1024&&raw.every(c=>c>=32&&c<=126||[9,10,13].includes(c)));
      const da=noteTextProgram(raw,{},true).bytes;
      out.DA=Str.of(String.fromCharCode(...da));
    }else inkRequire(type==="FreeTextTypeWriter");
    // PDF readers may reorder directional runs, remove control
    // characters or map ligatures when generating display strings.
    // A text box is moved as a whole, without editing. Encode the two
    // original PDF text values as fresh hex strings instead of treating
    // the reader's presentation copy as the author's content.
    for(const k of ["Contents","T"]){
      const value=get(d,k);
      if(k==="T"&&!value)continue;
      const bytes=asString(value);
      inkRequire(bytes.length<=(k==="Contents"?196608:8192)&&(k==="T"||bytes.length));
      budget(bytes.length*3);
      let hex="";
      for(let i=0;i<bytes.length;i++)hex+=bytes[i].toString(16).padStart(2,"0");
      out[k]=Hex.of(hex);
    }
    if(get(d,"CL")){
      // Preserve a complete callout on its original sheet only. An
      // implicit extension beyond the annotation rectangle is ambiguous.
      const line=list(get(d,"CL"),6);
      inkRequire((arrow||!type&&!ending)&&[4,6].includes(line.length)&&line.every((v,i)=>v>=page[i%2]&&v<=page[2+i%2]));
      if(arrow){
        const rect=list(get(d,"Rect"),4),inset=list(get(d,"RD"),4);
        inkRequire(rect.length===4&&rect[0]<rect[2]&&rect[1]<rect[3]&&
          line.every((v,i)=>v>=rect[i%2]&&v<=rect[2+i%2])&&
          Math.hypot(line[0]-line[2],line[1]-line[3])>.01&&
          inset.length===4&&inset.every(x=>x>=0)&&inset[0]+inset[2]<rect[2]-rect[0]&&
          inset[1]+inset[3]<rect[3]-rect[1]);
      }
      out.CL=line;
    }
    // Without a callout line this is only a dormant style preference.
    if(ending)out.LE=name(ending);
    return out;
  }

  // Some editors store the displayed FreeText as a single transparent
  // picture and the editable text separately. Keep both representations
  // on an independently verified sheet. Never parse CSS or hand an XML
  // string to a browser. Check the two text fields; discard the markup.
  function caption(d){
    const value=get(d,"RC"),text=get(d,"Contents").decodeText();
    inkRequire((value instanceof Hex||value instanceof Str)&&
      text.trim().length>0&&text.length<=6000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/u.test(text));
    const xml=value.decodeText();
    inkRequire(xml.length<=32000&&xml.length>0&&!xml.includes("<!")&&!xml.includes("]]>"));
    const nodes=xml.replace(/^\s*<\?xml\s+version=["']1\.0["']\s*\?>/,"");
    const bits=nodes.match(/<[^<>]{1,2048}>|[^<>]+/g);
    inkRequire(bits&&bits.length<=900&&bits.join("")===nodes);
    let root=false;
    const stack=[],parts=[];
    for(const b of bits){
      if(!b.startsWith("<")){
        inkRequire(!b.trim()||stack.length>=2);
        // Numeric tab, LF and CR references are common at explicit line breaks.
        const literal=b.replace(/&#(?:x0*(?:[aAdD9])|0*(?:10|13|9));/gu," ");
        inkRequire(!/&(?!(?:gt|lt|quot|apos|amp);)/u.test(literal));
        parts.push(literal.replace(/&(lt|gt|amp|quot|apos);/gu,(_,key)=>({lt:"<",gt:">",amp:"&",quot:'"',apos:"'"})[key]));
      }else if(b.startsWith("</")){
        inkRequire(stack.length&&b==="</"+stack.pop()+">");
      }else{
        const tag=/^<(body|p|span)(?:\s+[^<>]*)?>$/u.exec(b)?.[1];
        inkRequire(tag&&stack.length<4&&(tag==="body"?!root&&!stack.length:
          tag==="p"?stack.at(-1)==="body":stack.at(-1)==="p"||stack.at(-1)==="span"));
        if(tag==="body")root=true;
        if(tag==="p"&&parts.length)parts.push(" ");
        stack.push(tag);
      }
    }
    const flat=t=>t.trim().replace(/[ \t\r\n]+/g," ");
    inkRequire(root&&!stack.length&&flat(text)===flat(parts.join("")));
  }
  async function picture(d,form,rect){
    const r=form instanceof Stream&&get(form.dict,"Resources");
    if(!(r instanceof Dict)||!r.has(Name.of("XObject")))return null;
    shape(d,"Type Subtype Rect P NM F M Contents T Subj CreationDate RC DS DA Q BS AP CA TextColor FontSize Page TrnCustomData");
    inkRequire(name(get(d,"Subtype"))==="FreeText"&&number(get(d,"CA"),1)===1);
    const bs=get(d,"BS");
    shape(bs,"Type W S");
    inkRequire(number(get(bs,"W"))===0&&(!get(bs,"S")||name(get(bs,"S"))==="S"));
    caption(d);
    shape(form.dict,"Type Subtype FormType BBox Resources Length Filter");
    inkRequire(name(get(form.dict,"Type"))==="XObject"&&name(get(form.dict,"Subtype"))==="Form"&&
      number(get(form.dict,"FormType"),1)===1);
    const bbox=list(get(form.dict,"BBox"),4),[x,y,w,h]=bbox;
    inkRequire(x===0&&y===0&&[w,h].every(n=>Number.isSafeInteger(n)&&n>=2&&n<=4096));
    shape(r,"ProcSet XObject");
    const forms=get(r,"XObject");
    inkRequire(forms instanceof Dict&&forms.keys().length===1);
    const key=forms.keys()[0],label=name(key);
    inkRequire(/^Im[0-9]{1,5}$/u.test(label));
    const image=forms.lookup(key);
    const bytes=await overlayInflate(form,lib,384);
    inkRequire(bytes.every(x=>x<127&&(x>=32||x===13||x===10||x===9)));
    const cmd=String.fromCharCode(...bytes).trim().split(/\s+/u).join(" ");
    const body=w+" 0 0 "+h+" 0 0 cm /"+label+" Do";
    inkRequire(cmd==="q q "+body+" Q Q"||cmd==="q "+body+" Q");
    function pixels(stream,gray){
      inkRequire(stream instanceof Stream);
      const props=stream.dict;
      shape(props,"Type Subtype Width Height ColorSpace BitsPerComponent Filter Length"+(gray?"":" SMask HRes VRes"));
      inkRequire(name(get(props,"Type"))==="XObject"&&name(get(props,"Subtype"))==="Image"&&
        name(get(props,"Filter"))==="FlateDecode"&&number(get(props,"BitsPerComponent"))===8&&
        name(get(props,"ColorSpace"))===(gray?"DeviceGray":"DeviceRGB"));
      return [number(get(props,"Width")),number(get(props,"Height"))];
    }
    const size=pixels(image,false),mask=get(image.dict,"SMask");
    const [nx,ny]=size,n=nx*ny;
    inkRequire(identicalArray(size,pixels(mask,true))&&n<=1500000&&
      size.every((v,i)=>Number.isSafeInteger(v)&&v>=4&&v<=4096&&v<=(rect[i+2]-rect[i])*8+1&&v*4>=rect[i+2]-rect[i])&&
      Math.abs(nx*h/(ny*w)-1)<=.12);
    budget(n*6+512);
    const alpha=await overlayInflate(mask,lib,n+1024);
    const rgb=await overlayInflate(image,lib,3*n+2048);
    inkRequire(alpha.length===n&&rgb.length===3*n);
    let printed=0,solid=0;
    const palette=new Set();
    for(let i=0;i<n;i++){
      const k=i*3;
      if(!alpha[i]){
        // Do not carry hidden colour data or change rendered edges
        // by zeroing nonzero RGB before a viewer interpolates the mask.
        inkRequire(!(rgb[k]|rgb[k+1]|rgb[k+2]));
        continue;
      }
      if(alpha[i]>=224)solid++;
      printed++;palette.add((rgb[k]<<16)|(rgb[k+1]<<8)|rgb[k+2]);
      inkRequire(palette.size<=192);
    }
    inkRequire(solid>=8&&printed<=n*.68&&printed>=n*.002);
    // Recompress only the verified sample planes, in a newly built form.
    const raster={w:nx,h:ny,rgb:await overlayZip(rgb),alpha:await overlayZip(alpha)};
    const stream=Uint8Array.from("q "+w+" 0 0 "+h+" 0 0 cm /Im0 Do Q\n",c=>c.charCodeAt(0));
    return {bytes:stream,bbox,raster,weight:n*4+stream.length};
  }
  return {program,annotation,picture};
}

// The destination does not hold references to the source's object graph.
// Rebuild the validated font family once for all notes sharing the face.
function noteFontObject(ctx,ref,cache){
  if(cache.has(ref))return cache.get(ref);
  const materialize=v=>{
    if(!v||typeof v!=="object"||typeof v.asBytes==="function")return v;
    if(Array.isArray(v))return v.map(materialize);
    if(v.font)return noteFontObject(ctx,v,cache);
    if(v.data instanceof Uint8Array){
      const fields=v.face||v.compact?{Length1:v.data.length}:{};
      if(v.compact)fields.Subtype="CIDFontType0C";
      return ctx.register(ctx.flateStream(v.data,fields));
    }
    return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,materialize(x)]));
  };
  const spec=materialize(ref.font);
  if(spec.FontDescriptor)spec.FontDescriptor=ctx.register(ctx.obj(spec.FontDescriptor));
  const target=ctx.register(ctx.obj(spec));
  cache.set(ref,target);return target;
}
