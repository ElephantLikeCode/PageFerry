// A hanging quote may have its centre exactly on the previous character's
// right edge. Require two independent measurements: the saved stripes match
// the shorter selection, and each edition has the same half-cell collision.
// The printed text and the saved annotation dictionary are never rewritten.
async function checkCoincidentEdges(a,b,rows,signal){
  let remaining=48;
  function slightInset(book,span,grid,saved){
    const q=quadFrom(book,span,grid);
    if(!q.length||q.length>64||!safeQuad(q))return;
    if(saved){
      if(q.length!==saved.length)return;
      for(let n=0;n<q.length;n+=8){
        for(const u of [0,2,4,6]){
          if(Math.abs(q[n+u]-saved[n+u])>.08)return;
        }
      }
    }
    const i=q.length-8;
    if(q[i+2]-q[i]<6||Math.abs(q[i+6]-q[i+2])>.006)return;
    // Less than 1/100 of the smallest eligible character. Keep the previous
    // centre, avoid the following centre, then read all glyph indices back.
    q[i+2]-=.04;
    q[i+6]-=.04;
    if(!safeQuad(q)||!checkQuads(book,span,q)||!inBounds(book.pages[span.page],q)||
       !shapeHits(book,grid,span,q))return;
    return q;
  }
  for(const row of rows){
    const c=row.choices[0],x=row.from,y=c?.to;
    if(!x||!y||row.type!=="Highlight"||!row.batch||row.status!=="same"||
       row.reason!=="aligned"||row.risks?.length||!row.preselect||row.chosen!==0||
       row.choices.length!==1||!c.exact||c.evidence!=="quote"||!row.anchored||
       row.manual||row.action||row.byRule||row.transformedQuad||row.sameQuadKey||
       row.readerLocked||row.readerHold||row.brokenEdit||row.strokes||row.patch||
       row.components||row.replyTo||row.replies?.length||row.paper?.blocked||row.paper?.role||
       row.changedHeading||row.issue||a.signed||b.signed||!safeQuad(row.quad)||
       row.quad.length>64||x.end-x.start<5||x.end-x.start!==y.end-y.start||
       x.parts||x.tail||y.parts||y.tail||x.patch||y.patch||
       a.inkStamps.has(x.page)||b.inkStamps.has(y.page)||b.existing.some(t=>t.page===y.page))continue;
    const p=a.pages[x.page],q=b.pages[y.page];
    if(!p?.offsets||!q?.offsets||!equalView(p,q)||p.dynamic||q.dynamic||p.rotation||q.rotation||
       p.unit!==1||q.unit!==1||uncertainAt(p,x)||uncertainAt(q,y))continue;
    const literal=clipText(a,x),suffix=literal.slice(-2);
    if(!/^。[”’（」』]$/u.test(suffix)||!/\p{Script=Han}/u.test(literal)||
       clipText(b,y).slice(-2)!==suffix||literal.replace(/\n/g,"")!==clipText(b,y).replace(/\n/g,"")||
       !wrapSource(a,row,b)||!typeEligible(a,row,b,y))continue;
    if(--remaining<0)break;
    signal?.throwIfAborted();
    const g=await a.grid(x.page),h=await b.grid(y.page);
    if(!coincidentEdge(g,h,new Float64Array(row.quad),x.end,y.end,suffix)||
       !shapeHits(a,g,x,row.quad))continue;
    const u={...x,end:x.end-1},v={...y,end:y.end-1};
    if(!validTarget(b,row,v)||!checkSpan(a,u)||
       clipText(a,u)!==literal.slice(0,-1)||clipText(b,v)!==clipText(b,y).slice(0,-1)||
       rows.some(z=>z!==row&&z.type===row.type&&z.choices.some(it=>it.to&&spanKey(it.to)===spanKey(v))))continue;
    const source=slightInset(a,u,g,row.quad),output=slightInset(b,v,h);
    if(!source||!output)continue;
    row.from=u;
    row.choices[0]={...c,to:v};
    row.transformedQuad={key:spanKey(v),q:output};
  }
}

