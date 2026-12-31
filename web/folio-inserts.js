// An appendix normally ends a response. Two numbered response figures
// or tables on distinct pages, followed by another numbered quotation,
// warrant a closer look. Never remove an existing warning on this basis.
const plateIndexes=new WeakMap();
function recordPlates(book,titles){
  if(!titles.some(lines=>lines.some(t=>/^appendix\s*[:：]?$/i.test(t))))return;
  const index=citation.responsePlates(titles);
  if(index)plateIndexes.set(book,index);
}
function plateTrail(book,x,line){
  const index=plateIndexes.get(book);
  return index?JSON.parse(citation.plateHeadings(index,x.page,line)):[];
}
function interveningPlates(a,x,k,b,y,l,old,fresh){
  if(citation.reviewSection(old,x.page,k)!=="report"||
     citation.reviewSection(fresh,y.page,l)!=="report")return;
  const before=plateTrail(a,x,k),after=plateTrail(b,y,l);
  if(!!before.length===!!after.length)return;
  return {
    change:after.length?"possible_reply":"possible_report",
    before:before.length?before:JSON.parse(citation.reviewLabels(old,x.page,k)),
    after:after.length?after:JSON.parse(citation.reviewLabels(fresh,y.page,l))
  };
}
