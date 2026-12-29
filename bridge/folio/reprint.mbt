///|
/// Pass page evidence through opaque handles. Avoid serializing excerpts,
/// annotations and position maps for individual comparison requests.
#export_name("reprintEvidence")
pub fn reprint_evidence(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
  page : Int32,
  n : Int32,
  m : Int32,
  old_base : Int32,
  new_base : Int32,
  l : String,
  r : String,
) -> String {
  guard left is Some(a) else { return "" }
  guard right is Some(b) else { return "" }
  match a.edition_proof(b, old, next, page, n, m, old_base, new_base, l, r) {
    DateTypography => "calendar_style"
    ShiftedPagination => "page_series"
    CaptionStyle => "caption_style"
    _ => ""
  }
}

///|
#export_name("typeFrame")
pub fn type_frame(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.reset_type(b, old, next)
}

///|
#export_name("identicalBody")
pub fn identical_body(
  left : @citation.Passage?,
  right : @citation.Passage?,
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.identical_body(b)
}
