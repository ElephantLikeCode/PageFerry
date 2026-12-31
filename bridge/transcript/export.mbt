///|
#export_name("literalBook")
pub fn book(pages : FixedArray[String]) -> @citation.SpellingBook? {
  @citation.SpellingBook::new(pages)
}

///|
#export_name("literalPage")
pub fn page(
  pages : @citation.SpellingBook?,
  index : Int32,
  text : String,
  raw : String,
  offsets : FixedArray[Int32],
  lines : FixedArray[Int32],
) -> @citation.ReflowPage? {
  guard pages is Some(book) else { return None }
  guard @citation.PrintedPage::from_layout(text, raw, offsets, lines) is Some(p) else {
    return None
  }
  book.reflow_page(index, p)
}

///|
#export_name("literalPhrase")
pub fn note(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.retained_phrase(first, last, b, start, end, g, h)
}

///|
#export_name("literalContext")
pub fn surrounding(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> FixedArray[String] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.phrase_context(first, last, b, start, end) is Some((x, y, u, v)) else {
    return []
  }
  [x, y, u, v]
}
