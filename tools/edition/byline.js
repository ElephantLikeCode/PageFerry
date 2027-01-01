// A byline marker can look like a changed chapter title. This separate proof
// recognises only an identical, delimited abstract under the very same title.
// A note referring to authorship or a changed affiliation is always reviewed.
const abstractTransfer=(()=>{
  const kept=new WeakMap();
  const unsafe=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ud800-\udfff\ue000-\uf8ff\ufeff\ufffd]/u;
  function ordinary(text){
    // Extracted PDF bold strokes can occur two or three times. Recognise
    // these specific labels only. Do not collapse text from a reader.
    if(/^(摘要|摘摘要要|摘摘摘要要要)$/.test(text))return "zh";
    if(/^abstract:?$/iu.test(text))return "en";
    return "";
  }
  function locate(pg){
    const blocks=[];
    for(let i=0;i<Math.min(26,pg.lines.length-1);i++){
      const marker=pageLabel(pg,i).replace(/\s/gu,""),lang=ordinary(marker);
      if(!lang||i<2)continue;
      for(let j=i+3;j<Math.min(i+65,pg.lines.length-1);j++){
        const next=pageLabel(pg,j).replace(/\s/gu,"");
        const end=lang==="zh"?
          /^(?:关键词|關鍵詞|关关键键词词|关关关键键键词词词|關關鍵鍵詞詞|關關關鍵鍵鍵詞詞詞)[:：]/u.test(next):
          /^(?:indexterms|keywords)[:：]/iu.test(next);
        if(!end)continue;
        const start=pg.lines[i+1],stop=pg.lines[j],original=pg.raw.slice(pg.offsets[start],pg.offsets[stop]);
        if(stop-start<180||stop-start>2700||unsafe.test(original))break;
        const value=pg.text.slice(start,stop);
        if(new Set(value).size<32||(value.match(/\p{Letter}/gu)||[]).length<135)break;
        blocks.push({start,stop,lang,value,original,marker,keys:next});
        break;
      }
    }
    return blocks;
  }
  function byline(book,r){
    const {a,b}=book,x=r.from,y=chosen(r),c=r.choices[0],mark=r.changedHeading;
    if(project!==book||book.readOnly||book.isDemo||!x||!y||x.page!==0||y.page!==0||
       !c||c.to!==y||!c.exact||c.context_score<96||r.chosen!==0||!originalCandidate(r)||
       !["quote","block"].includes(c.evidence)||c.readingChoice||r.choices.length>8||
       r.type!=="Highlight"||!r.preselect||r.status!=="review"||r.action||r.byRule||
       r.patch||r.readerLocked||r.readerHold||r.folioWitness||r.sameQuadKey||r.transformedQuad||
       r.invalidTargets||r.paper?.blocked||r.paper?.role||r.replyTo||r.replies?.length||
       r.components||r.brokenEdit||r.manual||x.end-x.start<3||x.end-x.start>280||
       x.end-x.start!==y.end-y.start||r.body?.length>750||book.rows[r.index]!==r||
       r.reason!=="heading_change"||r.risks?.length!==1||r.risks[0]!==r.reason||
       !Array.isArray(mark)||mark.length!==2||!mark.every(t=>typeof t==="string"&&t.length<=200&&!unsafe.test(t))||
       !singleBylineMark(mark[0],mark[1])||!mark.every(t=>/[,，、]/u.test(t)&&!/[0-9@]/u.test(t))||
       !/[*∗†‡]/u.test(mark[0]+mark[1])||structuredChange(a,r,b,y)||
       a.signed||b.signed||a.failed.length||b.failed.length||b.outputUnavailable||
       a.inkStamps.has(0)||b.inkStamps.has(0)||b.existing.some(t=>t.page===0)||
       plateFor(r)||marginNote(r)||wordBalances.has(r)||frontReviewFacts.has(r)||frontWarnings.has(r)||
       contactProofs.has(r)||contactDisputes.has(r)||passageProofs.has(r)||enclosureChecks.has(r)||
       liveCitation(r)||citationBlocked.has(r)||prefixPreview(r)||excerptChange(r)||
       !typeEligible(a,r,b,y)||!wrapSource(a,r,b)||!separatePlate(book.rows,r,y)||
       !reportIndex(a)||!reportIndex(b)||partAt(a,x)||partAt(b,y)||ownerAt(a,x)||ownerAt(b,y)||
       reviewMove(a,x,b,y))return false;
    const p=a.pages[0],q=b.pages[0],memo=r.body||"";
    if(!equalView(p,q)||p.unit!==1||q.unit!==1||r.quad?.length>48||!safeQuad(r.quad)||
       !mark.every((v,i)=>v===pageLabel(i?q:p,1)&&!/[∗*†‡](?!\s*(?:[,，、]|$))/u.test(v)))return false;
    if(editionMemo.aboutByline(memo,mark[0]))return false;
    return clipText(a,x)===clipText(b,y)&&/\p{Letter}/u.test(clipText(a,x));
  }
  function matchBook(a,b){
    const valid=d=>d.count>=4&&d.count<=150&&d.pages.every(p=>p?.offsets&&p.raw&&!p.rotation&&!p.dynamic&&!p.uncertain.length&&p.raw.length<36000);
    if(!valid(a)||!valid(b))return;
    const p=a.pages[0],q=b.pages[0],title=pageLabel(p,0);
    if(title.length<9||title.length>180||unsafe.test(title)||title!==pageLabel(q,0)||new Set(title).size<7)return;
    const u=locate(p),v=locate(q);
    if(!u.length||u.length!==v.length||u.length>2)return;
    // All lines between the byline and the body must also agree, including
    // affiliation, publisher notes, dates and the first abstract label.
    const lead=(pg,item)=>pg.raw.slice(pg.offsets[pg.lines[2]],pg.offsets[item.start]);
    const left=lead(p,u[0]),right=lead(q,v[0]);
    if(!left||unsafe.test(left)||left!==right)return;
    const parts=u.map((m,i)=>[m,v[i]]);
    for(const [l,r]of parts){
      if(l.value!==r.value||l.lang!==r.lang||l.marker!==r.marker||l.keys!==r.keys||
         l.original!==r.original)return;
    }
    const texts=d=>d.pages.map(p=>p.text).join("\u0000");
    const old=texts(a),fresh=texts(b);
    if(parts.some(([l])=>!oneCitation(old,l.value)||!oneCitation(fresh,l.value)))return;
    // Require independent matching prose on two different pages beyond the byline.
    const matches=new Set();
    let checks=0;
    for(let i=1;i<Math.min(10,a.count);i++){
      const t=a.pages[i].text;
      for(const from of [95,245,555,755,1005]){
        const fragment=t.slice(from,from+118);
        if(fragment.length<118||new Set(fragment).size<22||unsafe.test(fragment))continue;
        if(++checks>29)return;
        if(oneCitation(old,fragment)&&oneCitation(fresh,fragment)){
          const j=b.pages.findIndex(page=>page.text.includes(fragment));
          if(j>0){matches.add(j);break}
        }
      }
      if(matches.size>=2)break;
    }
    return matches.size>=2?parts:null;
  }
  async function check(book,signal){
    if(project!==book||book.readOnly||book.isDemo||book.rows.length>950)return;
    try{
      const pending=book.rows.filter(r=>r.reason==="heading_change"&&byline(book,r));
      if(!pending.length||pending.length>70)return;
      const {a,b}=book,pairs=matchBook(a,b);
      if(!pairs)return;
      const g=await a.grid(0),h=await b.grid(0);
      for(const r of pending){
        signal.throwIfAborted();
        if(book!==project)return;
        const x=r.from,y=chosen(r);
        if(!pairs.some(([l,u])=>l.start<=x.start&&l.stop>=x.end&&u.start<=y.start&&
          u.stop>=y.end&&x.start-l.start===y.start-u.start))continue;
        if(!a.core.reversible(g,x.start,x.end)||!b.core.reversible(h,y.start,y.end)||
           !shapeHits(a,g,x,r.quad))continue;
        const shape=quadFrom(b,y,h);
        if(!safeQuad(shape)||!shapeHits(b,h,y,shape))continue;
        kept.set(r,{book,c:r.choices[0],x:spanKey(x),y:spanKey(y),body:r.body});
      }
    }catch(error){signal.throwIfAborted()}
  }
  function live(book,r){
    const t=kept.get(r);
    return !!(t&&t.book===book&&r.choices[0]===t.c&&spanKey(r.from)===t.x&&
      spanKey(chosen(r))===t.y&&r.body===t.body&&byline(book,r));
  }
  return {check,live,has:r=>kept.has(r)};
})();

