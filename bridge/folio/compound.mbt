///|
#export_name("keepsHyphen")
pub fn keeps_hyphen(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
  book : @citation.SpellingBook?,
  peer : @citation.SpellingBook?,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  guard book is Some(u) else { return false }
  guard peer is Some(v) else { return false }
  a.keeps_hyphen(b, old, next, u, v, g, h)
}
