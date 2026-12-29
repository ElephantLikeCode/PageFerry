// Explicit, local-only Zotero export. Never transfer arbitrary extension
// dictionaries, annotation actions or a database ID derived from a user name.
// Keep PDF /T independent of the optional Zotero annotation author.
function zSource(item) {
  let bad = false;
  const string = (s,limit)=>typeof s==="string" && s.length<=limit &&
    tidy(s)===s && !/[\ud800-\udfff]/u.test(s);
  let author=item.pfZAuthor, tags=[];
  if(author!==null&&!string(author,2048)){author=null;bad=true}
  if(item.pfZTags!==null){
    try {
      const v=JSON.parse(item.pfZTags);
      if(Array.isArray(v)&&v.length<=256&&v.every(t=>string(t,512))&&
          JSON.stringify(v).length<=32768)tags=v;
      else bad=true;
    } catch {bad=true}
  }
  return {author,tags,bad,box:item.pfZBox,key:item.pfZKey};
}
function zNamed(name){return typeof name==="string"&&/^Zotero-[A-Z2-9]{8}$/.test(name)}
function zEligible(info,name,pen){
  return ["Highlight","Underline","Text"].includes(info.type)||
    ((["Ink","Square"].includes(info.type)||!!zNativeBox(info,pen))&&zNamed(name));
}
function zPayload(info,name,pen){
  if(!zEligible(info,name,pen))return null;
  const {author,tags,bad}=info.zSource||{author:null,tags:[],bad:false};
  const a=author??info.author??"";
  return {author:a,hidden:author!==null&&author!==(info.author||""),tags:tags.length?JSON.stringify(tags):null,bad,box:zNativeBox(info,pen)};
}
function zDictionary(info,name,record,allow,text,pen){
  const d=allow?zPayload(info,name,pen):null;
  if(!d)return {};
  record.set(name,d);
  const ext={};
  if(d.box){
    ext["Zotero:Rect"]=d.box.rect;
    ext["Zotero:Rotation"]=0;
    ext["Zotero:FontSize"]=d.box.size;
    if(d.box.color)ext["Zotero:Color"]=d.box.color;
  }
  if(d.author)ext["Zotero:AuthorName"]=text(d.author);
  if(d.tags)ext["Zotero:Tags"]=text(d.tags);
  // Genuine Zotero image & ink notes are identified by their original
  // /NM. Never synthesize an identity for a rectangle or drawing.
  return ext;
}
function zReadBack(item,n){
  const want=item.zExpected;
  return (!want?.box||zSameBox(n.pfZBox,want.box))&&n.pfZAuthor===(want?.author||null)&&n.pfZTags===(want?.tags||null);
}
function zOption(kept,a,b){
  let fields=0,names=0,tags=0,other=0,bad=0,skipped=0;
  for(const row of kept){
    for(const info of originalParts(row)){
      const name=info.persistentName;
      const usable=a?.names?.get(name)===1&&!b?.names?.has(name);
      const v=zPayload(info,usable?name:null,info.type==="FreeText"?row.pens?.find(p=>p.row===info):null);
      if(!v){skipped++;continue}
      names+=Number(!!v.author);
      tags+=Number(!!v.tags);
      other+=Number(v.hidden);
      bad+=Number(v.bad);
      if(v.author||v.tags)fields++;
    }
  }
  if(!fields&&!bad&&!other)return "";
  const show=[];
  if(names)show.push(names+' 条署名');
  if(tags)show.push(tags+' 条带标签的批注');
  if(other)show.push(other+' 条的专用署名与 PDF 显示不同，将沿用专用署名');
  if(bad)show.push(bad+' 条有异常字段，异常部分不写入');
  if(skipped)show.push('另有 '+skipped+' 条不写专用字段');
  const hint='<span style="display:block;margin-top:3px;font-weight:400;line-height:1.6">'+
    show.join('，')+'。这些字段会随 PDF 分享。仅用于 PDF 副本。</span>';
  return fields?'<label style="display:block;margin:12px 0;font-size:14px;cursor:pointer"><input id="useZotero" type="checkbox" style="display:inline-block;vertical-align:middle;width:16px;height:16px;margin:0 7px 2px 0">让 Zotero 也能读到署名和标签'+hint+'</label>':
    '<p>'+hint+'</p>';
}

// Narrow, fully parsed compatibility with the document worker's form prefix.
// Repair an empty name before /F0 only at this exact instruction boundary;
// never touch a comment, string, operand, embedded font or following operator.
function zFontPrefix(bytes,keys){
  if(keys.size!==1||!keys.has("F0"))return bytes;
  const prefix=String.fromCharCode(...bytes.subarray(0,210));
  const found=/^q BT (?:\d+(?:\.\d+)? ){3}rg 1 0 0 1 -?\d+(?:\.\d+)? -?\d+(?:\.\d+)? Tm \/\/F0 \d+(?:\.\d+)? Tf /.exec(prefix);
  if(!found)return bytes;
  const at=prefix.indexOf("//F0");
  return new Uint8Array([...bytes.subarray(0,at),...bytes.subarray(at+1)]);
}
function zArray(a,b){
  return Array.isArray(a)&&a.length===b?.length&&a.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<.000001);
}
function zSameBox(a,b){
  return !!a&&a.size===b.size&&zArray(a.rect,b.rect)&&
    ((!a.color&&!b.color)||zArray(a.color,b.color));
}
function zNativeBox(info,pen){
  if(info.type!=="FreeText"||!pen||pen.row!==info||pen.ap?.raster)return null;
  const source=info.zSource?.box;
  if(!source||!zArray(source.rect,pen.rect))return null;
  return source;
}
