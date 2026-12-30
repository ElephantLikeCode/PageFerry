///|
/// Pick the changed side of a competing quotation. End both excerpts
/// on the same group of complete printed words, even if an insertion
/// changed the length of one flank. If alignment fails, the ordinary
/// two-location control remains available without a coloured excerpt.
fn Passage::outer_words(self : Passage, left : Bool, n : Int32) -> String? {
  let p = self.page
  let edge = if left { self.first - n } else { self.last + n }
  if edge < 1 || edge >= p.text.length() || !p.edge(edge) {
    return None
  }
  let ch = p.raw[p.starts[edge] - 1].to_int()
  if !(ch is (9 | 10 | 13 | 32)) {
    return None
  }
  let s = if left {
    p.words(edge, self.first)
  } else {
    p.words(self.last, edge)
  }
  if s.length() < 16 {
    return None
  }
  Some(if left { s[:16].to_owned() } else { s[s.length() - 16:].to_owned() })
}

///|
pub fn Passage::quotation_windows(
  source : Passage,
  chosen : Passage,
  other : Passage,
) -> FixedArray[Int32] {
  if !source.competing_copy(chosen, other) ||
    !chosen.clean_edges(64, 64) ||
    !source.clean_edges(64, 64) {
    return []
  }
  for left in [false, true] {
    let start = if left { 64 } else { 0 }
    let end = 64 - start
    if same_type(source.window(start, end), chosen.window(start, end)) {
      continue
    }
    for w in 66..<96 {
      guard source.outer_words(left, w) is Some(key) else { continue }
      if other.outer_words(left, w) != Some(key) {
        continue
      }
      let mut length = 0
      for d in -16..<17 {
        if chosen.outer_words(left, w + d) == Some(key) {
          if length != 0 {
            length = 0
            break
          }
          length = w + d
        }
      }
      if length > 0 {
        return if left {
          [
            source.first - w,
            source.last,
            chosen.first - length,
            chosen.last,
            other.first - w,
            other.last,
          ]
        } else {
          [
            source.first,
            source.last + w,
            chosen.first,
            chosen.last + length,
            other.first,
            other.last + w,
          ]
        }
      }
    }
  }
  []
}
