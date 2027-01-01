// Advisory only when two or more measurements change within the same
// literal frame. The selected wording and each measurement slot must
// remain in order. An unknown symbol or a second mark is never inferred.
function additionalQuantity(memo,old,revised,x,y){
  if(x.line.includes("□")||y.line.includes("□")||x.word!==y.word)return -1;
  const frame=z=>{
    const words=[];
    let i=0;
    for(const v of z.numbers){
      words.push(z.line.slice(i,v.i)," □ ");
      i=v.end;
    }
    words.push(z.line.slice(i));
    return citationText(words.join(""));
  };
  const n=parallelSlot(memo,old,revised,x.zones,y.zones,frame(x),frame(y));
  return Number.isSafeInteger(n)&&n>0&&n<=x.numbers.length?n-1:-1;
}
