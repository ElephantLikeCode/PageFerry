///|
#export_name("spellingBook")
pub fn spelling_book(pages : FixedArray[String]) -> @citation.SpellingBook? {
  @citation.SpellingBook::new(pages)
}

///|
#export_name("lineWitness")
pub fn line_witness(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.SpellingBook?,
  next : @citation.SpellingBook?,
  a : FixedArray[Double],
  b : FixedArray[Double],
) -> Bool {
  guard left is Some(x) else { return false }
  guard right is Some(y) else { return false }
  guard old is Some(u) else { return false }
  guard next is Some(v) else { return false }
  x.line_witness(y, u, v, a, b)
}

///|
#export_name("adjacentWrap")
pub fn adjacent_wrap(
  left : @citation.Passage?,
  right : @citation.Passage?,
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.adjacent_wrap(b)
}
