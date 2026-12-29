// A conventional wrap can also be a changed compound. In the second
// experiment, require a dictionary form for the whole word, reject a
// documented compound, and withhold if both halves are dictionary forms.
const spokenForms=@@WORDS@@;
let spokenIndex;
function supportedWord(pre,post){
  if(!spokenIndex)spokenIndex=new Set(spokenForms.split(" "));
  if(spokenIndex.size!==118489)throw Error("Incomplete word list");
  return spokenIndex.has(pre+post)&&!spokenIndex.has(pre+"-"+post)&&
    !(spokenIndex.has(pre)&&spokenIndex.has(post));
}
