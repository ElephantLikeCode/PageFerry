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
