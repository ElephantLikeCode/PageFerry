// A chapter that spans several physical sheets can outlast the local
// title window. Follow just the printed path to an independently unique
// parent. Never skip a sheet without a valid title index.
const boundVolumes=new WeakMap(),boundSpellings=new WeakMap();
async function chapterSheets(book,page,em){
  let view=boundVolumes.get(book);
  if(!view)boundVolumes.set(book,view={pages:book.pages,grid:i=>book.grid(i)});
  const result=[];
  for(let i=page;i>=Math.max(0,page-7);i--){
    const sheet=await earlierSheet(view,i,em);
    if(!sheet)break;
    result.push(sheet);
  }
  return result;
}
async function longerChapter(a,row,u,em,b,y,v,en){
  if(!u[0]||u[0]!==v[0]||u[2]!==v[2]||reviewMove(a,row.from,b,y))return false;
  const left=await chapterSheets(a,u[1],em),right=await chapterSheets(b,v[1],en);
  if(!left.length||!right.length)return false;
  const parent=citation.commonChapter(wrapBook(a,boundSpellings).spelling,left,
    wrapBook(b,boundSpellings).spelling,right,u[0]);
  if(!parent)return false;
  row.chapterWitness=parent;
  return true;
}
