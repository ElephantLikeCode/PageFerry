// The printed contents form a second copy of section titles. Bind each
// unique entry to a unique physical heading. An ambiguous or missing
// entry is a boundary, never an excuse to inherit an earlier one.
const ownerIndexes=new WeakMap();
function ownerIndex(book){
  if(ownerIndexes.has(book))return ownerIndexes.get(book);
  const index=[],entries=new Map(),names=new Map(),bodies=new Map();
  const add=(m,k,v)=>m.set(k,m.has(k)?null:v);
  const caption=v=>{
    const m=v.match(/^([1-9][0-9]?(?:\.[0-9]{1,3}){1,4})\.? *(\p{Letter}.{4,98})$/u);
    if(!m||m[2].includes("...")||!/\p{L}.*\p{L}.*\p{L}.*\p{L}/u.test(m[2]))return null;
    const title=m[2],part=m[1].split(".");
    return {key:m[1]+"/"+title,title,chapter:part[0],level:part.length};
  };
  for(const [page,p]of book.pages.entries()){
    const lines=p.lines.map((lo,i)=>(p.lines[i+1]??p.text.length)-lo>210?"":pageLabel(p,i));
    const heads=lines.map(s=>s.match(/^(.+?)(?:\. *){5,}[0-9]{1,5}$/u)?.[1]?.trim()||"");
    for(const [i,raw]of lines.entries()){
      if(!raw)continue;
      if(heads[i]){
        const id=caption(heads[i]);
        if(!id)continue;
        const adjacent=[-2,-1,1,2].filter(k=>heads[i+k]).length;
        add(entries,id.key,adjacent>=2?page:null);
        add(names,id.title,id.key);
      }else{
        const id=caption(raw);
        if(!id)continue;
        const item={...id,page,i,from:p.lines[i],end:p.lines[i+1]??p.text.length};
        add(bodies,id.key,item);
        index.push(item);
      }
    }
  }
  for(const node of index){
    const ref=entries.get(node.key);
    node.linked=ref!=null&&ref<node.page&&names.get(node.title)===node.key&&bodies.get(node.key)===node;
  }
  ownerIndexes.set(book,index);
  return index;
}
function ownerAt(book,s){
  const node=ownerIndex(book).findLast(t=>t.page<s.page||t.page===s.page&&t.end<=s.start);
  if(!node?.linked||node.page<s.page-2)return null;
  let n=s.start-node.end;
  for(let k=node.page;k<s.page;k++)n+=book.pages[k].text.length;
  if(n<20||n>6000)return null;
  return node;
}
function verifyNeighborhood(a,x,b,y,tag){
  const p=a.pages[x.page],q=b.pages[y.page];
  if(x.pin||y.pin||x.parts||y.parts||x.tail||y.tail||a.failed.length||b.failed.length||
     p.uncertain.length||q.uncertain.length||x.end-x.start!==y.end-y.start)return false;
  const paragraph=tag==="reading_pair";
  const limit=paragraph?384:480;
  let l=0,r=0;
  while(l<limit&&l<x.start&&l<y.start&&p.text[x.start-1-l]===q.text[y.start-1-l])l++;
  while(r<limit&&x.end+r<p.text.length&&y.end+r<q.text.length&&p.text[x.end+r]===q.text[y.end+r])r++;
  if(paragraph){
    if(l<18||r<18||l+r<84||l+r+x.end-x.start<150)return false;
  }else if(l<24||r<24||l+r<88)return false;
  const whole=(p,s)=>[s.start,s.end,s.start-l,s.end+r].every(i=>!i||i===p.text.length||p.offsets[i]!==p.offsets[i-1]);
  const raw=(pg,s)=>normalizeSpaces(describe(pg,s.start-l,s.end+r));
  if(!whole(p,x)||!whole(q,y)||raw(p,x)!==raw(q,y))return false;
  const mark=describe(p,x.start,x.end);
  if(!mark||mark!==describe(q,y.start,y.end))return false;
  if(paragraph){
    // A markup with the same spelling can cross a changed token edge.
    // Preserve case, intra-word spacing and punctuation. Do not treat a
    // row of dots or a repeated numeric ruler as natural context.
    const flank=(page,lo,hi)=>{
      const value=normalizeSpaces(describe(page,lo,hi));
      return (value.match(/\p{Letter}/gu)||[]).length>=10&&new Set(value).size>=7;
    };
    if(!flank(p,x.start-l,x.start)||!flank(p,x.end,x.end+r))return false;
  }
  const left=ownerAt(a,x),right=ownerAt(b,y);
  if(left||right||tag==="contents_pair"){
    if(!left||!right||left.title!==right.title||left.chapter!==right.chapter||left.level!==right.level)return false;
  }
  // Detect an intervening instruction, role, label or period, even when
  // the running caption is farther back and the quotation never changed.
  const nearer=(book,s,ref)=>{
    const pg=book.pages[s.page],lo=s.start-l;
    const k=pg.lines.findLastIndex(v=>v<=s.start);
    const prev=ref?.page===s.page?ref.i+1:0;
    for(let i=k-1;i>=prev&&i>=k-32;i--){
      const t=pageLabel(pg,i);
      if(pg.lines[i]>=lo||!t||t.length>80)continue;
      if(i===0&&editionHeader(book,pg,t))continue;
      if(/[:|–：]$/u.test(t))return t;
      if(/[.!。！？,，?;；]$/u.test(t))continue;
      if(t.length<=38&&(i===0||/[.!。！？?;；]$/u.test(pageLabel(pg,i-1))))return t;
    }
    return "";
  };
  return nearer(a,x,left)===nearer(b,y,right);
}

// The first mismatching header may be the section number itself. Require
// the same verbatim block from the numbered title through the selection
// in this case. An unrelated department or edition line is still a veto.
function printedRenumber(a,x,b,y,i){
  if(!x||!y||x.pin||y.pin||x.tail||y.tail||x.parts||y.parts)return false;
  const l=ownerAt(a,x),r=ownerAt(b,y);
  if(!l||!r||l.i!==i||r.i!==i||l.page!==x.page||r.page!==y.page||
     l.key===r.key||l.title!==r.title||l.chapter!==r.chapter||l.level!==r.level)return false;
  const p=a.pages[x.page],q=b.pages[y.page];
  const head=(pg,owner,s)=>normalizeSpaces(describe(pg,owner.end,s.end+24));
  if(x.start-l.end!==y.start-r.end||x.end-l.end!==y.end-r.end||
      head(p,l,x)!==head(q,r,y)||!verifyNeighborhood(a,x,b,y,"contents_pair"))return false;
  const once=(book,label)=>{
    let seen=0;
    for(const pg of book.pages){
      const i=pg.text.indexOf(label);
      if(i>=0&&(seen++||pg.text.indexOf(label,i+1)>=0))return false;
    }
    return seen===1;
  };
  const before=p.text.slice(Math.max(l.end,x.start-128),x.start);
  const after=p.text.slice(x.end,x.end+88);
  return before.length>=32&&after.length>=32&&before.length+after.length>=88&&
    after===q.text.slice(y.end,y.end+88)&&once(a,before)&&once(b,before)&&once(a,after)&&once(b,after);
}

function renumberCandidate(a,b){
  const title=t=>t.match(/^([1-9][0-9]?(?:\.[0-9]{1,3}){1,4})\.? *(\p{Letter}.{4,98})$/u);
  const l=title(a),r=title(b);
  return !!(l&&r&&l[1]!==r[1]&&l[2]===r[2]);
}
