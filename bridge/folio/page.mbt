///|
/// Browser pages are weakly cached by the adapter. None is sticky for a
/// malformed page. It cannot be mistaken for positive evidence.
#export_name("printPage")
pub fn print_page(
  text : String,
  raw : String,
  offsets : FixedArray[Int32],
  lines : FixedArray[Int32],
) -> @citation.PrintedPage? {
  @citation.PrintedPage::from_layout(text, raw, offsets, lines)
}

///|
#export_name("printSpan")
pub fn print_span(
  p : @citation.PrintedPage?,
  first : Int32,
  last : Int32,
) -> @citation.Passage? {
  guard p is Some(page) else { return None }
  page.passage(first, last)
}

///|
#export_name("rawProof")
pub fn raw_proof(
  left : @citation.Passage?,
  right : @citation.Passage?,
  reason : String,
) -> Int32 {
  guard left is Some(a) else { return 0 }
  guard right is Some(b) else { return 0 }
  let kind : @citation.ProofKind = match reason {
    "sheet" => SameSheet
    "bracket" => Bracket
    "run" => TextRun
    "intact_block" => IntactBlock
    "wrap_context" => WrapContext
    "reflow" => Reflow
    "folio" => PageNumber
    "passage" => PassageContext
    "window" => MatchingWindow
    "heading" => NumberedTitle
    "index_entry" => IndexEntry
    _ => return 0
  }
  match a.verify(b, kind) {
    Verified => 1
    CheckRunningTitle => 2
    _ => 0
  }
}
