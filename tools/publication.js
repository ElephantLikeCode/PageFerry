// Only the opt-in automatic route is affected. Ordinary files without
// verified repeating publication footers do not gain or lose matches here.
const publicationAlerts=new WeakMap();
async function checkPublications(book,signal){
  const {a,b}=book;
  if(project!==book||book.readOnly||book.isDemo||a.count<4||b.count<4)return;
  const list=readyRows().concat(book.rows.filter(r=>liveContact(book,r)||livePassage(book,r)));
  if(!list.length)return;
  const held=new Map();
  const holdAll=why=>{for(const r of list)held.set(r,why)};
  const stamps=src=>{
    const cache=new Map();
    return async i=>{
      if(!cache.has(i)){
        signal.throwIfAborted();
        const p=src.pages[i];
        let address;
        if(p?.raw?.includes("https://doi.org/"))address=await phraseImprint(src,i);
        cache.set(i,address||null);
      }
      return cache.get(i);
    };
  };
  try{
    const before=stamps(a),after=stamps(b);
    const head=async f=>{
      const stamps=[];
      for(const i of [0,1,2]){
        const stamp=await f(i);
        if(stamp)stamps.push(stamp);
      }
      return stamps;
    };
    const left=await head(before);if(left.length<2)return;
    const right=await head(after);if(right.length<2)return;
    const keyOf=s=>s.key+"."+s.version;
    const uniform=set=>set.every(item=>keyOf(item)===keyOf(set[0]));
    if(!uniform(left)||!uniform(right))holdAll("同一文件内的论文编号或版本不一致");
    else if(left[0].key!==right[0].key)holdAll("两份论文的编号不同");
    else if(left[0].version>right[0].version)holdAll("新稿的版本号更早");
    else for(const row of list){
      const x=row.from,y=chosen(row);
      const checked=async(at,inBook,first)=>{
        if(!Number.isInteger(at?.page))return false;
        const entry=await inBook(at.page);
        if(!entry||keyOf(entry)!==keyOf(first))return false;
        if(at.tail&&Number.isInteger(at.tail.page)){
          const tail=await inBook(at.tail.page);
          if(!tail||keyOf(tail)!==keyOf(first))return false;
        }
        return true;
      };
      if(!await checked(x,before,left[0])||!await checked(y,after,right[0]))
        held.set(row,"这页的论文编号或页码需要核对");
    }
  }catch(e){
    signal.throwIfAborted();holdAll("未能核对两版的页脚");
  }
  signal.throwIfAborted();
  if(project!==book)return;
  for(const [r,why]of held){
    r.batch=false;r.reason="unverified";r.risks=[...new Set([...(r.risks||[]),"unverified"])];r.status="review";
    publicationAlerts.set(r,why);
  }
}
