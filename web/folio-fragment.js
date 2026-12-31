// This location is only used for a stroke on a preview canvas. Require the
// complete adjacent caption, then verify the raw printed words again. A
// literal ellipsis and a skipped word never acquire a rectangle.
function printedFragment(view,piece,side){
  if(!plate||!(side===-1||side===1))return;
  const {book,at}=view,p=book.pages[at.page];
  const key=(view.i?"new_":"old_")+(side<0?"lead":"tail"),frame=plate[key];
  if(!frame||p.dynamic||p.rotation||p.uncertain?.length||p.raw.length>80000)return;
  const span=marginInk(p.text,p.raw,p.offsets,p.lines,at.start,at.end,
    side,frame,piece.lead,piece.marked,piece.tail);
  if(span.length!==2)return;
  const [a,b]=span;
  const plain=t=>t.trim().replace(/\s+/gu," ");
  const raw=p.raw.slice(a,b);
  const visible=plain(piece.marked.replace(/…$/u,""));
  if(!visible||plain(raw)!==visible||raw.includes("…"))return;
  return {span,word:visible,short:piece.marked.endsWith("…")};
}
