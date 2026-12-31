// Public records contain outcomes only. The registered word task and the
// ordinary task have separate numbering even when the paper id is the same.
export const imprintFlags={
  D:"横线移到行内",K:"横线移到行末",S:"同处断行",R:"改为连写",A:"新增断行",M:"断点改变"
};
const imprintFields={
  column:"trial",columnAll:"trialAll",priorWord:"base",priorWordAll:"baseAll",
  gamma:"gamma",gammaAll:"gammaAll"
};

export function imprintGroups(test){
  const series=(table,tag)=>{
    const rows=[];
    for(const [key,v]of Object.entries(table)){
      if(v.empty||v.unavailable)continue;
      const index=Array.from(v.kind,(_,i)=>i).filter(i=>!tag||tag.includes(v.flags[i]));
      if(!index.length)continue;
      const pick=str=>index.map(i=>str[i]).join("");
      const row={key,index,kinds:pick(v.kind),imprint:true};
      if(v.flags)row.form=pick(v.flags);
      for(const [method,key] of Object.entries(imprintFields)){
        // "!" denotes a policy bypass in the older sample, so reserve
        // a different letter for this study's unspecified mismatch.
        row[method]=pick(v[key]).replaceAll("!","x");
      }
      // Separate an analytical filter from Gamma's two actual exports.
      row.alerts=pick(v.gammaFlags);
      row.gammaPlain=Array.from(row.gamma,(c,i)=>row.alerts[i]==="P"?c:".").join("");
      row.endDash=Array.from(row.gamma,(_,i)=>i+1).filter(i=>"hH".includes(row.gamma[i-1]));
      rows.push(row);
    }
    return rows;
  };
  return {
    ordinary:series(test.ordinary),single:series(test.words),
    inline:series(test.words,"D"),wrapped:series(test.words,"K"),
    changedBreak:series(test.words,"RAM"),sameBreak:series(test.words,"S")
  };
}
