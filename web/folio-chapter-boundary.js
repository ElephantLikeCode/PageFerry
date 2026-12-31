// A reference list can occur inside a quoted review. The nearest title
// and the earlier reply heading are separate facts. Use the latter only
// to request a check, even if the two numbered subheadings are identical.
const chapterMaps=new WeakMap();
function chapterBook(doc){
  reportIndex(doc);
  return chapterMaps.get(doc);
}
function chapterAt(book,x,k){
  const map=chapterMaps.get(book);
  if(!map||!Number.isInteger(k)||k<0)return;
  const value=chapterReader.readChapter(map,x.page,k);
  if(value){
    const [part,number,titles]=JSON.parse(value);
    return {part,number,titles};
  }
}
function interruptedMove(a,x,k,b,y,l){
  const first=chapterMaps.get(a),last=chapterMaps.get(b);
  if(!first||!last)return;
  const direction=chapterReader.crossesReply(first,x.page,k,last,y.page,l);
  if(!direction)return;
  const before=chapterAt(a,x,k)?.titles;
  const after=chapterAt(b,y,l)?.titles;
  if(!before?.length||!after?.length)return;
  return {change:direction>0?"later_reply":"earlier_reply",before,after};
}
