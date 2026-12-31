///|
#export_name("pairedWord")
pub fn paired_word(
  first_page : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  next_page : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard first_page is Some(a) else { return false }
  guard next_page is Some(b) else { return false }
  a.paired_word(first, last, b, start, end, g, h)
}

///|
#export_name("wordPage")
pub fn word_page(
  a : @citation.ReflowPage?,
  i : Int32,
  j : Int32,
  b : @citation.SpellingBook?,
) -> Int32 {
  guard a is Some(x) else { return -1 }
  guard b is Some(y) else { return -1 }
  x.word_page(i, j, y).unwrap_or(-1)
}

///|
#export_name("wordSpan")
pub fn word_span(
  a : @citation.ReflowPage?,
  i : Int32,
  j : Int32,
  b : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard a is Some(x) else { return [] }
  guard b is Some(y) else { return [] }
  guard x.word_span(i, j, y) is Some((u, v)) else { return [] }
  [u, v]
}
