// A heading can change even when no choice has been made. Inspect each
// verbatim candidate; the reader must decide between a quotation and a
// possibly edited passage. This never calls a selection or approval API.
function unpickedSection(row){
  if(row.chosen!==-1||row.readerLocked||row.readerHold||row.invalidTargets||
     row.choices.length>12||row.manual||row.action==="skip")return;
  for(const [index,c]of row.choices.entries()){
    if(!c.exact||!c.to||c.to.tail||c.evidence==="manual"||
       !checkSpan(project.b,c.to))continue;
    const change=reviewMove(project.a,row.from,project.b,c.to);
    if(!change?.before.length||!change?.after.length)continue;
    const source=partAt(project.a,row.from);
    const destination=partAt(project.b,c.to);
    const reason={
      entered_reply:source==="report"?"旧版是审稿意见，候选前有作者回复标题":"候选前有作者回复标题",
      left_reply:destination==="report"?"旧版是作者回复，候选在审稿意见里":"旧版文字在回复里",
      changed_reviewer:"两处标出的审稿人不同",
      changed_advice:"两处的建议标题不同",
      repeated_reply:"作者回复中有重复的审稿人标题",
      repeated_report:"旧版有重复的审稿人标题"
    }[change.change];
    if(!reason)continue;
    const label="候选 "+(index+1);
    return {kind:"unpicked",text:reason+"（"+label+"，第 "+(c.to.page+1)+" 页）",change,copy:c.to,label};
  }
}

// Transcribe a pair without deciding whether it is a mathematical
// interval, a cross reference or a list. Keep candidate order intact.
function nearbyPairs(row,view){
  if(!view||row.choices.some(c=>!c.exact))return;
  const parts=view.text.map(t=>t.words);
  const selected=parts[0][1].replace(/\s/gu,"");
  if(!selected||!parts.every(v=>v[1].replace(/\s/gu,"")===selected))return;
  const labels=adjacentBracketLabels(parts.map(v=>v[2]));
  if(labels.length===parts.length)return Array.from(labels);
}
function pairsClue(row){
  if(!project||!row?.from||row.action||row.manual||row.choices?.length<2)return null;
  const z=nearbyPairs(row,canSeePlaces(row));
  if(!z)return null;
  const same=z.flatMap((v,i)=>i&&v===z[0]?[i]:[]);
  const where=!same.length?"新版候选的数字不同":same.length===1?
    "位置 "+same[0]+" 的数字相同":"有 "+same.length+" 处数字相同";
  return {kind:"number",text:"原文后接 "+z[0]+"，"+where};
}
function bracketLine(labels,i){
  if(!labels)return "";
  const caption=!i?"旧版后文":labels[i]===labels[0]?"后文写法相同":"后文写法不同";
  return '<p class="excerptPair">'+caption+'　<bdi dir="ltr">'+esc(labels[i])+'</bdi></p>';
}
