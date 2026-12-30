// A text offset can be valid while one of its PDF quadrilaterals has
// zero area. Use the writer's actual projection, including retained
// original quads, before a candidate becomes available for acceptance.
// Do not treat a failed page load or a cancelled job as a bad highlight.
async function hasPrintableTarget(book,row,target){
  if(!SUPPORTED.includes(row.type)||row.strokes||target.patch)return true;
  if(!validTarget(book,row,target))return false;
  try{
    await destination(book,target,row);
    if(target.tail)await destination(book,target.tail);
    return true;
  }catch(error){
    if(error?.code==="folio_invalid_quad")return false;
    throw error;
  }
}

async function checkPrintableTargets(book,rows,signal){
  const byPage=new Map();
  for(const row of rows){
    if(row.status==="unsupported"||row.strokes||!SUPPORTED.includes(row.type))continue;
    for(const choice of row.choices){
      const page=choice.to.page;
      if(!byPage.has(page))byPage.set(page,[]);
      byPage.get(page).push([row,choice.to]);
    }
  }
  // Project adjacent selections together so even the bounded grid
  // cache only has to materialize a destination page once per pass.
  for(const candidates of byPage.values()){
    for(const [row,target] of candidates){
      signal?.throwIfAborted();
      if(!await hasPrintableTarget(book,row,target)){
        (row.invalidTargets??=new Set()).add(spanKey(target));
      }
    }
  }
  for(const row of rows){
    if(!row.invalidTargets)continue;
    const previous=row.choices[row.chosen],first=row.choices[0];
    row.choices=row.choices.filter(c=>!row.invalidTargets.has(spanKey(c.to)));
    row.chosen=row.choices.indexOf(previous);
    // Never silently promote the runner-up, even when it is now alone.
    if(row.choices[0]!==first||previous&&row.chosen<0){
      row.status=row.choices.length?"review":"missing";
      row.reason=row.choices.length?"weak":"no_hit";
      row.risks=["weak"];
      row.preselect=row.batch=false;
      row.chosen=-1;
    }
  }
}

// Sessions from earlier builds may already contain an accepted but
// unprintable location. Keep the user's comment, not a broken selection.
async function revisitTargets(origin,changes){
  let count=0;
  for(const [i,change] of changes.entries()){
    const row=origin.rows[i],target=change.choices[change.chosen]?.to;
    if(!target||!SUPPORTED.includes(row.type)||row.strokes)continue;
    if(!row.invalidTargets?.has(spanKey(target))&&
       (!change.manual||await hasPrintableTarget(origin.b,row,target)))continue;
    Object.assign(change,{choices:row.choices.filter(c=>c.evidence!=="manual"),
      chosen:-1,manual:false,byRule:false,secondPage:false,action:change.action==="skip"?"skip":""});
    if(change.action!=="skip")count++;
  }
  return count;
}

// A literal hit and a possible edit can compete for the same note.
// The choice here affects review order only. The automatic decision,
// ties, changed wording and any competing destination remain visible.
const reviewBooks=new WeakMap();
async function orderForReading(a,rows,b,signal){
  for(const row of rows){
    signal?.throwIfAborted();
    const x=row.from,items=row.choices,first=items[0];
    if(items.length<2||items.length>6||row.batch||row.action||row.manual||
       row.chosen>0||row.byRule||row.invalidTargets||row.changedHeading||row.folioWitness||
       !["review","changed"].includes(row.status)||!["reused","claimed","slot"].includes(row.reason)||
       !row.risks.length||row.risks.some(r=>!["scope","tie","weak","revision","claimed"].includes(r))||
       row.sameQuadKey||row.transformedQuad||!items.slice(1).some(c=>c.exact&&c.evidence==="quote")||
       !wrapSource(a,row,b)||first.to.tail||first.to.parts||
       first.to.pin||!["revision","quote","anchors"].includes(first.evidence))continue;
    const p=a.pages[x.page];
    if(uncertainAt(p,{start:Math.max(0,x.start-96),end:Math.min(p.text.length,x.end+96)}))continue;
    let match=null;
    for(const item of items){
      const y=item.to,q=b.pages[y.page];
      if(!item.exact||item.evidence!=="quote"||!q?.offsets||y.parts||y.tail||y.pin||
         q.rotation||q.dynamic||b.inkStamps.has(y.page)||
         uncertainAt(q,{start:Math.max(0,y.start-96),end:Math.min(q.text.length,y.end+96)}))continue;
      if(!citation.reviewQuote(wrapPage(a,x.page,reviewBooks),x.start,x.end,
                                wrapPage(b,y.page,reviewBooks),y.start,y.end))continue;
      if(match){match=null;break}
      match=item;
    }
    if(!match||match===first)continue;
    const y=match.to;
    const edge=row.reason==="slot"&&first.to.page===y.page&&
      surplusDash(b.pages[y.page],first.to,y.start,y.end);
    // Never replace a possible insertion or deletion with a narrower
    // reading. The only edge difference eligible here is the visible
    // line-end dash. The larger candidate remains available.
    if(!edge&&(row.reason==="slot"||match.context_score-first.context_score<12||
        (first.to.page===y.page&&first.to.start<y.end&&y.start<first.to.end)))continue;
    if(!a.core.reversible(await a.grid(x.page),x.start,x.end)||
       !b.core.reversible(await b.grid(y.page),y.start,y.end))continue;
    row.choices=[match,...items.filter(c=>c!==match)];
    match.readingChoice=edge?"edge":"flanks";
  }
}
