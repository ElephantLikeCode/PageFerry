// Passive data for page-bound editorial annotations. Do not load attached
// actions, files, reply targets or appearance streams.
(() => {
  if (!["Text", "Caret", "Highlight", "Underline", "StrikeOut", "Squiggly", "FreeText"].includes(subtype)) return null;
  const name = key => {
    const n = dict.get(key);
    return n == null ? "" : typeof n.name === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,44}$/.test(n.name) ? n.name : "?";
  };
  const v = key => {
    const x = dict.getArray(key);
    return Array.isArray(x) && x.length <= 4 && x.every(Number.isFinite) ? x : null;
  };
  const plain = key => {
    const s = dict.get(key);
    return typeof s === "string" ? stringToPDFString(s) : "";
  };
  const ref = dict.getRaw("IRT");
  const color = v("C"), fc = dict.get("F"), alpha = dict.get("CA");
  const grouped = name("RT")==="Group" || subtype==="Caret" || subtype==="Text" || subtype==="FreeText";
  return {
    role: name("RT"), parent: ref == null ? "" : Number.isInteger(ref.num) && Number.isInteger(ref.gen) ? ref.toString() : "?",
    rect: v("Rect"), name: name("Name"), task: name("IT"), symbol: name("Sy"), margin: v("RD"),
    author: grouped ? plain("T") : null, body: grouped ? plain("Contents") : null,
    flags: Number.isSafeInteger(fc) ? fc : 0, color, alpha: Number.isFinite(alpha) ? alpha : 1,
    blocked: ["A","AA","OC","ExData","State","StateModel","FS","RichMediaContent"].some(k => dict.has(k)) ||
      dict.has("RC") && !plain("Contents") && !grouped || dict.has("C") && !color ||
      dict.has("RD") && !v("RD") || fc != null && !Number.isSafeInteger(fc) || alpha != null && !Number.isFinite(alpha)
  };
})()
