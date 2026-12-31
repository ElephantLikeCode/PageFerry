///|
#export_name("captionInk")
pub fn ink(
  text : String,
  raw : String,
  offsets : FixedArray[Int32],
  lines : FixedArray[Int32],
  first : Int32,
  last : Int32,
  side : Int32,
  full : String,
  lead : String,
  marked : String,
  tail : String,
) -> FixedArray[Int32] {
  if raw.length() > 80000 || !(side is (-1 | 1)) {
    return []
  }
  guard @citation.PrintedPage::from_layout(text, raw, offsets, lines) is Some(p) else {
    return []
  }
  guard @citation.SpellingBook::new([raw]) is Some(book) else { return [] }
  guard book.reflow_page(0, p) is Some(q) else { return [] }
  guard q.caption_ink(first, last, side < 0, full, lead, marked, tail)
    is Some((a, b)) else {
    return []
  }
  [a, b]
}
