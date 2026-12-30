///|
/// A suggestion for a long literal quotation with a different line
/// division. Uniqueness is measured on the full reading text, not on a
/// whitespace-stripped form. This is not a spelling or transfer proof.
pub fn ReflowPage::island_page(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : SpellingBook,
) -> Int32? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if hi - lo < 80 {
    return None
  }
  let key = self.text[lo:hi].to_owned()
  if !clean_prose(key) ||
    self.book.folded.classify(key) != Unique ||
    target.folded.classify(key) != Unique ||
    target.credit < target.units {
    return None
  }
  target.credit -= target.units
  for i, s in target.folded.pages {
    if s.contains(key[:]) {
      return Some(i)
    }
  }
  None
}

///|
/// Read outwards from the selected text. Only one ordinary space in
/// one neighbour may differ. Keep signs, digits and punctuation.
fn neighbour_gaps(
  a : String,
  u : Int32,
  b : String,
  v : Int32,
  step : Int32,
) -> Int32? {
  let mut i = u
  let mut j = v
  let mut gaps = 0
  let mut kept = 0
  while kept < 24 {
    if i < 0 || j < 0 || i >= a.length() || j >= b.length() {
      return None
    }
    if a[i] == b[j] {
      if a[i] != ' ' {
        kept += 1
      }
      i += step
      j += step
    } else if gaps == 0 && a[i] == ' ' {
      gaps += 1
      i += step
    } else if gaps == 0 && b[j] == ' ' {
      gaps += 1
      j += step
    } else {
      return None
    }
  }
  Some(gaps)
}

///|
fn ReflowPage::cuts_in(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
) -> Array[Int32] {
  let result = []
  for item in self.breaks {
    let (i, _) = item
    if i >= hi {
      break
    }
    if i >= lo {
      result.push(i - lo)
    }
  }
  result
}

///|
/// Match the entire selection, with a complete printed glyph at both
/// endpoints. The consumer must verify the reverse mapping as well.
pub fn ReflowPage::fit_island(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
) -> (Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if hi - lo < 80 {
    return None
  }
  let key = self.text[lo:hi].to_owned()
  guard target.text.find(key[:]) is Some(a) else { return None }
  let b = a + hi - lo
  if !clean_prose(key) ||
    self.book.folded.classify(key) != Unique ||
    target.book.folded.classify(key) != Unique ||
    self.cuts_in(lo, hi) == target.cuts_in(a, b) {
    return None
  }
  guard neighbour_gaps(self.text, lo - 1, target.text, a - 1, -1) is Some(left) else {
    return None
  }
  guard neighbour_gaps(self.text, hi, target.text, b, 1) is Some(right) else {
    return None
  }
  if left + right > 1 {
    return None
  }
  let p = target.page
  guard p.glyph_at(target.raw_at[a]) is Some(start) else { return None }
  guard p.glyph_at(target.raw_at[b - 1]) is Some(index) else { return None }
  let mut end = index + 1
  while end < p.text.length() && !p.edge(end) {
    end += 1
  }
  guard target.interval(start, end) is Some((u, v)) else { return None }
  if u == a && v == b {
    Some((start, end))
  } else {
    None
  }
}
