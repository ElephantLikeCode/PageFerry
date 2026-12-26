///|
/// A saturated scan normally contains just hits from the front of the book.
/// Recover a small candidate set with the marked text plus its neighborhood,
/// then project back to the mark alone. The veto on batch eligibility is
/// based on the ORIGINAL scan, even if only one longer match remains.
fn focused_hits(
  a : Book,
  x : Span,
  b : Book,
  fallback : Array[Span],
  region : Span?,
) -> Array[Span] {
  let text = a.quote(x)
  let candidates : Array[Span] = []
  if region is Some(place) {
    candidates.push(place)
  }
  for
    window in [
      (88, 88),
      (44, 44),
      (23, 23),
      (13, 13),
      (7, 7),
      (38, 0),
      (0, 38),
      (16, 0),
      (0, 16),
    ] {
    let (n, m) = window
    let left = a.left(x, n)
    let right = a.right(x, m)
    if left.length() + right.length() < 7 {
      continue
    }
    let expanded = left + text + right
    let hits = b.occurrences(expanded, 13)
    if hits.is_empty() || hits.length() >= 13 {
      continue
    }
    for hit in hits {
      let start = hit.start + left.length()
      let row : Span = { page: hit.page, start, end: start + text.length(), }
      if !candidates.contains(row) {
        candidates.push(row)
      }
    }
    // Search both directions when only a single flank is available.
    if n > 0 && m > 0 && !left.is_empty() && !right.is_empty() {
      break
    }
    if candidates.length() >= 14 {
      break
    }
  }
  if candidates.is_empty() {
    fallback
  } else {
    candidates
  }
}
