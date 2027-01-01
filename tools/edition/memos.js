// A placement decision does not certify a comment. Use these expressions
// only to veto an automatic selection, never as positive evidence.
const editionMemo=(()=>{
  const unsafe=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ud800-\udfff\ue000-\uf8ff\ufeff\ufffd]/u;
  function refersToLayout(body){
    if(!body)return false;
    if(typeof body!=="string"||body.length>2000||unsafe.test(body))return true;
    const s=body.normalize("NFKC");
    if(/(?:\b(?:pp?|pages?|fig(?:ure)?s?|tab(?:le)?s?|eq(?:s|uations?)?|sec(?:s|tions?)?|ch(?:apters?)?|lines?|appendi(?:x|ces))[\s.#:–-]*(?:\d|[ivxlcdm]+\b)|§|https?:\/\/|#\d)/iu.test(s))return true;
    const t=s.replace(/\s/gu,"");
    if(/(?:第?[0-9一二三四五六七八九十百千万萬零〇两兩壹贰叁肆伍陆柒捌玖拾]+[页頁章節节图圖表行段卷版栏欄式]|[页頁章節节图圖表行段卷版栏欄式编号號][（(:.#\-]*[0-9一二三四五六七八九十百千]|[上下一前后後][一個个]?[页頁章节節图圖表段]|页码|頁碼)/u.test(t))return true;
    return /\b(?:next|last|above|below|first|previous|opposite|preceding|facing)\s+(?:page|figure|table|section|chapter|paragraph|column)s?\b/iu.test(s);
  }
  function aboutByline(body,byline){
    if(!body)return false;
    if(refersToLayout(body))return true;
    const s=body.normalize("NFKC").toLowerCase();
    if(/[*∗†‡@✝✱★☆]|(?:author|correspond|affiliat|address|contact|byline|asterisk|acknowledg|footnote|email|e-mail|contribut|credit|attribut|institut|funding|orcid|lead|superscript|collaborat|writ(?:er|ten)|wrote|publish|researcher|professor|student|university|laboratory|who(?:se)?\b|name\b)|\b(?:equal(?:ly)?|shared?|first|order|team|group|role|symbol|star|marker|chair|dr|prof|lab|pi)\b/u.test(s))return true;
    const t=s.replace(/\s/gu,"");
    if(/(?:作者|著者|一作|二作|三作|末作|同作|共同|合作|贡献|貢獻|团队|團隊|实验室|實驗室|教授|博士|这个人|這個人|第几|第幾|顺序|順序|符号|符號|上标|上標|谁|誰|出自|标记|標記|机构|機構|单位|單位|基金|资助|資助|[署名星注院校系联聯通訊讯脚註頁页])/u.test(t))return true;
    const words=byline.normalize("NFKC").toLowerCase().match(/\p{L}+/gu)||[];
    for(const word of words){
      if(word.length>=2&&s.includes(word))return true;
      for(const c of word)if(/\p{Script=Han}/u.test(c)&&s.includes(c))return true;
    }
    return false;
  }
  return {refersToLayout,aboutByline};
})();
