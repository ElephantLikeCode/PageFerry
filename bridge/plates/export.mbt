///|
#export_name("plateBook")
pub fn book(pages : FixedArray[String]) -> @citation.SpellingBook? {
  @citation.SpellingBook::new(pages)
}

///|
#export_name("platePage")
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
#export_name("plateNote")
pub fn note(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> String {
  guard left is Some(a) else { return "" }
  guard right is Some(b) else { return "" }
  guard a.caption_note(first, last, b, start, end, g, h) is Some(v) else {
    return ""
  }
  @json.ToJson::to_json(v).stringify()
}
