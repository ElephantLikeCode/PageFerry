///|
/// An unchanged page is a stronger anchor than a short quotation. Compare
/// complete text and line starts, not hashes. Offline PDF consumers apply
/// a second check on raw case, spaces, coverage and incomplete page reads.
fn same_sheet(a : Book, x : Span, b : Book, y : Span) -> Bool {
  if x.start != y.start || x.end != y.end {
    return false
  }
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  if p.text.length() < 140 ||
    p.lines.length() < 4 ||
    p.text != q.text ||
    p.lines != q.lines {
    return false
  }
  for i, other in a.pages {
    if i != x.page && p.text == other.text {
      return false
    }
  }
  for i, other in b.pages {
    if i != y.page && q.text == other.text {
      return false
    }
  }
  true
}
