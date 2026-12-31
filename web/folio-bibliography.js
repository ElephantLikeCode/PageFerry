// Some quoted reviews resume after the author's bibliography. Ask for
// a check if the printed heading also occurs before the response.
const echoIndexes=new WeakMap();
function indexRepeatedReviews(book,titles){
  if(!titles.some(lines=>lines.some(t=>/^(?:references|bibliography|参考文献)\s*[:：]?$/iu.test(t))))return;
  const result=citation.repeatedReviews(titles);
  if(result)echoIndexes.set(book,result);
}
function echoTrail(book,x,line){
  const index=echoIndexes.get(book);
  return index?JSON.parse(citation.echoHeadings(index,x.page,line)):[];
}
function repeatedReport(a,x,k,b,y,l,old,fresh){
  if(citation.reviewSection(old,x.page,k)!=="report"||
     citation.reviewSection(fresh,y.page,l)!=="report")return;
  const before=echoTrail(a,x,k),after=echoTrail(b,y,l);
  if(!!before.length===!!after.length)return;
  return {
    change:after.length?"repeated_reply":"repeated_report",
    before:before.length?before:JSON.parse(citation.reviewLabels(old,x.page,k)),
    after:after.length?after:JSON.parse(citation.reviewLabels(fresh,y.page,l))
  };
}
