// Called only after the reader has explicitly opened a comparison. Provide
// the headings module with complete preceding lines on that page, never
// annotation text, a filename or text from a previous page.
function visibleSectionCues(info){
  const {spans,text}=info;
  if(spans.length<3||spans.length>13||spans.length!==text.length)return [];
  // Line reflow often inserts an extra space. This comparison can only
  // reveal a heading. The existing text difference and warning stay visible.
  const literal=s=>s.replace(/\s+/gu,"");
  const old=literal(text[0].src);
  if(!old)return [];
  const ids=[0],seen=new Set();
  for(let i=1;i<spans.length;i++){
    const key=spanKey(spans[i]);
    if(literal(text[i].src)!==old||seen.has(key))continue;
    seen.add(key);
    ids.push(i);
  }
  if(ids.length<3)return [];
  const prefixes=ids.map(i=>{
    const t=spans[i],p=(i?project.b:project.a).pages[t.page];
    const pos=p?.offsets?.[t.start];
    if(p?.dynamic||p?.rotation||!Number.isInteger(pos)||pos<=0||pos>p.raw.length)return "";
    const block=p.raw.slice(Math.max(0,pos-4802),pos);
    const lines=block.split("\n");
    lines.pop();
    if(pos>4802)lines.shift();
    const value=lines.slice(-48).join("\n");
    return value.length<=4800?value:"";
  });
  const hints=headingCues(prefixes);
  const out=[];
  if(hints.length===ids.length){
    for(const [n,i] of ids.entries()){
      const h=hints[n];
      if(h&&h.length<=60&&prefixes[n].split("\n").some(line=>line.trim()===h))out[i]=h;
    }
  }
  return out;
}

// On a phone the second quotation may be a screenful away. Keep the
// two page references together without adding buttons or changing focus.
function narrowComparison(tags,spans){
  if(spans.length!==3||!tags[1]||!tags[2]||tags[1]===tags[2])return "";
  return '<dl class="sectionPair" aria-label="两个位置所在页的上文">'+[1,2].map(i=>
    '<div><dt>'+(spans[1].page===spans[2].page?'位置 '+i:'第 '+(spans[i].page+1)+' 页')+
    '</dt><dd><bdi>'+esc(tags[i])+'</bdi></dd></div>').join("")+'</dl>';
}

function placeHeading(cue,title){
  if(cue)return '<bdi class="sectionTrail">同页上文　'+esc(cue)+'</bdi>';
  return title?'<bdi>'+esc(short(title,35))+'</bdi>':'';
}
