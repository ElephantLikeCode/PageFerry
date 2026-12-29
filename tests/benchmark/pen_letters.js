  // Adobe CFF 1.0, sections 18 and 19. This path is for one CID-keyed
  // face with explicit CIDs, one FD with a Private DICT and contiguous
  // sections. It does not interpret glyph outlines. Leave unsupported
  // layouts and local subroutine detours for review.
  if(root.has(1230)){
    const ros=ints(root.get(1230),3);
    need(root.keys().next().value===1230&&ros[0]<391+strings.count&&ros[1]<391+strings.count);
    need(!root.has(16)&&!root.has(1238));
    const cidLimit=root.get(1234);
    need(cidLimit?.length===1&&Number.isInteger(cidLimit[0])&&cidLimit[0]>=glyphs.count&&cidLimit[0]<=65536);
    const charset=ints(root.get(15),1)[0],select=ints(root.get(1237),1)[0],fd=ints(root.get(1236),1)[0];
    need(charset===globals.end&&read(charset,1)===0&&select===charset+1+(glyphs.count-1)*2);
    const seen=new Set([0]);
    for(let i=1;i<glyphs.count;i++){
      const id=read(charset+2*i-1,2);
      need(id<cidLimit[0]&&!seen.has(id));
      seen.add(id);
    }
    // Format 0 includes .notdef. All GIDs must resolve to FD zero.
    need(read(select,1)===0&&select+1+glyphs.count===glyphsAt);
    for(let i=0;i<glyphs.count;i++)need(read(select+1+i,1)===0);
    const array=index(fd);
    need(array.count===1&&array.end===n&&fd>=glyphs.end);
    const face=dict(array.begin,array.end,"face");
    const allowed=new Set([18,1205,1207,1238]);
    need([...face.keys()].every(k=>allowed.has(k)));
    need(!face.has(1238)||ints(face.get(1238),1)[0]<391+strings.count);
    need(!face.has(1207)||face.get(1207).length===6);
    const [length,offset]=ints(face.get(18),2);
    need(length>0&&offset===glyphs.end&&offset+length===fd);
    if(root.has(18)){
      const [size,pos]=ints(root.get(18),2);
      need(size===0&&pos===offset);
    }
    need(!dict(offset,fd,true).has(19));
    return;
  }
  need([...root.keys()].every(k=>k<1230));
// FROZEN RUNS
  // A run-oriented Typewriter appearance. Only process a uniform style
  // when every displayed code can be checked against two source strings.
  // Fixed rendering grammar, local coordinates, no reuse of rich markup.
  const localTables=new WeakMap();
  function decoder(face){
    if(localTables.has(face))return localTables.get(face);
    const f=face.font;
    if(f.Subtype==="Type1"&&f.BaseFont==="Helvetica"&&f.Encoding==="WinAnsiEncoding"&&!f.ToUnicode){
      return hex=>{
        const data=Uint8Array.from(hex.match(/../g),s=>parseInt(s,16));
        inkRequire(data.every(c=>c>=32&&c!==127&&![129,141,143,144,157].includes(c)));
        return new TextDecoder("windows-1252").decode(data);
      };
    }
    inkRequire(f.Subtype==="Type0"&&f.Encoding==="Identity-H"&&
      f.DescendantFonts?.[0]?.font?.Subtype==="CIDFontType2"&&f.ToUnicode?.data instanceof Uint8Array);
    const table=new Map();
    const src=new TextDecoder("ascii",{fatal:true}).decode(f.ToUnicode.data);
    inkRequire(src.length<=131072&&!/\b(?:usecmap|usefont|beginnotdefrange|beginnotdefchar)\b/.test(src));
    function assign(a,b,dst){
      inkRequire(a<=b&&b-a<8192&&table.size+b-a<8192&&dst+b-a<=65535);
      for(let x=a;x<=b;x++){
        inkRequire(!table.has(x));
        table.set(x,String.fromCharCode(dst+x-a));
      }
    }
    for(const suffix of ["char","range"]){
      const pieces=src.split("beginbf"+suffix);
      inkRequire(pieces.length<=64);
      for(let i=1;i<pieces.length;i++){
        const n=+(pieces[i-1].trim().split(/\s+/).at(-1));
        const pos=pieces[i].indexOf("endbf"+suffix);
        inkRequire(Number.isSafeInteger(n)&&n>=0&&n<=8192&&pos>=0);
        const section=pieces[i].slice(0,pos);
        const points=[...section.matchAll(/<([a-fA-F0-9]{4})>/g)].map(z=>parseInt(z[1],16));
        const len=suffix==="char"?2:3;
        inkRequire(section.replace(/<[a-fA-F0-9]{4}>|\s/g,"")===""&&points.length===n*len);
        for(let k=0;k<points.length;k+=len)assign(points[k],points[k+len-2],points[k+len-1]);
      }
    }
    inkRequire(table.size>0);
    budget(48*table.size);
    const decode=hex=>{
      inkRequire(hex.length%4===0);
      return hex.match(/..../g).map(z=>{
        const c=table.get(parseInt(z,16));
        inkRequire(c&&c.charCodeAt(0)>=32&&!/[\u007f-\u009f\ud800-\udfff]/u.test(c));
        return c;
      }).join("");
    };
    localTables.set(face,decode);
    return decode;
  }
  async function localTypewriter(bytes,fonts,hint,resources){
    const {d,rect,target}=hint;
    inkRequire(target.IT==="FreeTextTypeWriter"&&!target.DA&&target.Q===0&&number(get(d,"CA"),1)===1);
    shape(d,"Type Subtype Rect F CreationDate M AP Contents IT RC T Subj P NM Q CA");
    caption(d);
    const body=get(d,"Contents").decodeText();
    inkRequire(bytes.length<=82000&&bytes.every(c=>c<127&&(c>=32||c===10||c===13||c===9)));
    const source=new TextDecoder("ascii").decode(bytes);
    const words=source.replace(/([<>])/g," $1 ").trim().split(/\s+/u);
    inkRequire(words.length<=22000);
    const alias=new Map(fonts.keys().map(k=>[small(k),k]));
    const faces={},usage=new Map(),parts=[],ops=[];
    let at=0,color,size,letters=0;
    const want=t=>inkRequire(words[at++]===t);
    const value=()=>{
      const token=words[at++];
      inkRequire(/^[-+]?(?:[0-9]{1,6}(?:\.[0-9]{0,10})?|\.[0-9]{1,10})$/.test(token));
      const n=Number(token);
      inkRequire(finiteInk(n));
      return n;
    };
    const rgb=()=>[value(),value(),value()];
    const fmt=n=>lib.PDFNumber.of(n).toString();
    while(at<words.length){
      inkRequire(parts.length<512);
      want("/Tx");want("BMC");want("q");
      want("/DeviceRGB");want("cs");
      const ink=rgb();want("scn");
      want("/DeviceRGB");want("CS");
      const edge=rgb();want("SCN");
      inkRequire(ink.every(v=>v>=0&&v<=1)&&identicalArray(ink,edge)&&(!color||identicalArray(color,ink)));
      color=ink;
      want("BT");want("1");want("0");want("0");want("1");
      const x=value(),y=value();want("Tm");
      inkRequire(x>=0&&x<rect[2]-rect[0]&&y>=0&&y<rect[3]-rect[1]);
      const id=words[at++];
      inkRequire(/^\/[A-Za-z][A-Za-z0-9_-]{0,48}$/.test(id)&&alias.has(id.slice(1)));
      const key=id.slice(1);
      if(!Object.hasOwn(faces,key))faces[key]=await readFont(fonts.lookup(alias.get(key)));
      const pt=value();want("Tf");
      inkRequire((!size||pt===size)&&pt>=2&&pt<=144);
      size=pt;
      want("0");want("Tr");
      want("<");
      const raw=words[at++];
      inkRequire(raw?.length<=16384&&/^(?:[a-fA-F0-9]{2})+$/.test(raw));
      const fragment=decoder(faces[key])(raw);
      parts.push(fragment);
      letters+=fragment.length;
      inkRequire(letters<=6400);
      usage.set(key,(usage.get(key)||0)+fragment.length);
      want(">");want("Tj");want("ET");want("Q");want("EMC");
      const triple=color.map(fmt).join(" ");
      ops.push("/Tx BMC q",triple+" rg",triple+" RG","BT 1 0 0 1 "+fmt(x)+" "+fmt(y)+" Tm",
         id+" "+fmt(size)+" Tf 0 Tr <"+raw+"> Tj ET Q EMC");
    }
    const join=s=>s.replace(/[ \t\r\n]/g,"");
    inkRequire(letters&&join(parts.join(""))===join(body));
    const lead=[...usage].sort((a,b)=>b[1]-a[1])[0][0];
    target.DA=Str.of("/"+lead+" "+fmt(size)+" Tf "+color.map(fmt).join(" ")+" rg");
    resources.Font=faces;
    return noteTextProgram(new TextEncoder().encode(ops.join("\n")),{...resources,fonts:alias}).bytes;
  }
