// The prefix hint uses the actual two proposed selections on the same
// target page. Choosing another preview never adds the note to the PDF.
function plainCompoundWindow(book,part){
  if(!part||part.parts||part.tail||part.pin||part.end-part.start<2||part.end-part.start>49)return;
  const block=proofWindow(book,part);
  if(!block||block[1]!==clipText(book,part))return;
  // Don't report part of a longer token as a complete one.
  const edge=/[\p{L}\p{N}\p{M}\p{Cf}_\-‐‑−]/u;
  if(edge.test(block[0].slice(-2).match(/.$/su)?.[0]??"")||
     edge.test(block[2].match(/^./su)?.[0]??""))return;
  return block;
}

function printedSelection(row){
  if(!row?.anchored||row.type!=="Highlight"||row.patch||row.strokes||row.issue||
     !originalCandidate(row)||row.choices[0].evidence!=="quote"||
     !["review","changed"].includes(row.status)||!row.choices[0].exact)return [];
  const left=plainCompoundWindow(project.a,row.from),right=plainCompoundWindow(project.b,chosen(row));
  return left&&right?compoundReadings(left[1],right[1],""):[];
}

function prefixPreview(row){
  if(!row?.anchored||row.type!=="Highlight"||row.patch||row.strokes||row.issue||
     row.action||row.byRule||row.replyTo||row.invalidTargets||
     !["review","changed"].includes(row.status)||row.choices.length<2||
     !["revision","anchors"].includes(row.choices[0].evidence))return;
  const {a,b}=project,short=row.choices[0].to,p=plainCompoundWindow(a,row.from);
  if(!p||!short||short.parts||short.tail||short.pin)return;
  const inner=proofWindow(b,short);
  if(!inner||inner[1]!==clipText(b,short))return;
  let hit;
  for(const [i,c]of row.choices.entries()){
    const y=c.to;
    if(!i||!c.exact||c.evidence!=="quote"||!y||y.page!==short.page||y.start>=short.start||
       y.end!==short.end||!validTarget(b,row,y))continue;
    const q=plainCompoundWindow(b,y);
    if(!q)continue;
    const got=compoundReadings(p[1],q[1],inner[1]);
    if(got.length!==3||short.start!==y.start+got[2].length)continue;
    if(hit)return;
    hit={i,short:inner[1],prefix:got[2],full:p[1],y};
  }
  return hit&&[-1,0,hit.i].includes(row.chosen)?hit:undefined;
}

function offerFullWord(head,row,pair){
  const full=row.chosen===pair.i;
  const line=document.createElement("p");
  line.className="folioNote prefixChoice";
  const word=s=>{
    const b=document.createElement("bdi");
    b.dir="ltr";b.textContent=s;
    return b;
  };
  line.append(full?"已选 ":"旧版划了 ",word(pair.full),full?"。短选区少了 ":"。短选区只圈到 ",
    word(full?pair.prefix:pair.short),"。");
  const control=document.createElement("button");
  control.className="otherCitation";control.type="button";
  control.textContent=full?"查看短选区":"查看完整词";
  control.onclick=()=>{
    const now=rowAt()===row&&prefixPreview(row);
    if(!now||now.y!==pair.y||now.i!==pair.i||(row.chosen===now.i)!==full)return;
    selectAlternate(full?0:pair.i);
    document.querySelector("#focus .prefixChoice button")?.focus({preventScroll:true});
  };
  line.append(" ",control);
  head.after(line);
}

// This projection is for explicit human review only. Fold only the
// verified line break within the pair, never a neighbouring hyphen or a
// word boundary. Keep the printed strings in the two visible excerpts.
function printedDeskSelection(row,u,v){
  if(printedSelection(row).length!==2)return;
  const quote=compoundContext(...u,...v);
  if(quote.length===3)return {check:["same","","","",""],quote};
  // A human can still see a local edit. A second, unresolved break in
  // either margin must never pass merely because the folded strings match.
  const literal=u[1].replace("\n","");
  const check=slipEngine(u[0],literal,u[2],v[0],literal,v[2]);
  if(check[0]==="same")check[0]="unclear";
  return {check};
}

function printedDeskQuote(parts){
  if(!parts)return "";
  const [l,word,r]=parts;
  const left=l.slice(-48).replace(/^\S{1,12} /u,"");
  const right=r.slice(0,48).replace(/ \S{1,12}$/u,"");
  return '<p class="slipQuote"><bdi>…'+esc(left)+'<strong>'+esc(word)+'</strong>'+esc(right)+'…</bdi></p>';
}
