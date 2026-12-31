///|
/// Verify a whole highlighted phrase which includes a printed hyphen.
/// A horizontal hyphen survives in each book. The sole change possible
/// inside the comparison is a line feed immediately after that very glyph.
/// The caller must first establish document identity, exact candidates,
/// non-overlap, unchanged section and safe annotation geometry.
pub fn ReflowPage::retained_phrase(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  let old = self.page
  let fresh = peer.page
  let n = last - first
  if n < 56 ||
    n > 268 ||
    n != end - start ||
    old.text[first:last] != fresh.text[start:end] ||
    g.length() != old.text.length() * 8 ||
    h.length() != fresh.text.length() * 8 ||
    old.line_at(first) + 1 != old.line_at(last - 1) ||
    fresh.line_at(end - 1) - fresh.line_at(start) > 3 {
    return false
  }
  let dash = old.lines[old.line_at(first) + 1] - 1
  if dash < first + 8 ||
    dash + 9 >= last ||
    !line_dash(old.raw, old.starts[dash]) {
    return false
  }
  let mut left = dash
  while left > first &&
        lower_at(old.raw, old.starts[left - 1]) &&
        old.starts[left - 1] + 1 == old.starts[left] {
    left -= 1
  }
  let mut right = dash + 1
  while right < last &&
        lower_at(old.raw, old.starts[right]) &&
        (right == dash + 1 || old.starts[right - 1] + 1 == old.starts[right]) {
    right += 1
  }
  if left <= first || right >= last || b - a != hi - lo + 1 {
    return false
  }
  let d = start - first
  let shift = self.offset(old.starts[dash])
  if shift <= lo ||
    shift >= hi ||
    shift - lo + a >= b ||
    old.raw[old.starts[dash]] != peer.text[a + shift - lo] ||
    self.text[lo:shift] != peer.text[a:a + shift - lo] ||
    self.text[shift:hi] != peer.text[a + shift - lo + 1:b] {
    return false
  }
  for (k, _) in peer.breaks {
    if k >= a && k <= b {
      return false
    }
  }
  if !self.literal_compound(left, right, peer, left + d, right + d, g, h) {
    return false
  }
  // One correctly retained word is not evidence for the edges of the
  // highlighter. Require the complete quotation and both outside margins.
  let x = self.text[lo:hi].to_owned()
  let y = peer.text[a:b].to_owned()
  if self.book.folded.classify(x) != Unique ||
    peer.book.folded.classify(y) != Unique ||
    self.book.folded.classify(y) != Absent ||
    peer.book.folded.classify(x) != Absent {
    return false
  }
  let l = checked_radius(self.text, peer.text, lo - 1, a - 1, -1)
  let r = checked_radius(self.text, peer.text, hi, b, 1)
  if l == 0 || r == 0 {
    return false
  }
  guard self.phrase_context(first, last, peer, start, end)
    is Some((left_a, left_b, right_a, right_b)) else {
    return false
  }
  if left_a != left_b || right_a != right_b {
    return false
  }
  let pre = l.max(left_a.length())
  let post = r.max(right_a.length())
  if lo < pre ||
    a < pre ||
    hi + post > self.text.length() ||
    b + post > peer.text.length() ||
    self.text[lo - pre].to_int() is (0xdc00..<=0xdfff) ||
    peer.text[a - pre].to_int() is (0xdc00..<=0xdfff) ||
    self.text[hi + post - 1].to_int() is (0xd800..<=0xdbff) ||
    peer.text[b + post - 1].to_int() is (0xd800..<=0xdbff) ||
    self.text[lo - pre:lo] != peer.text[a - pre:a] ||
    self.text[hi:hi + post] != peer.text[b:b + post] {
    return false
  }
  self.compound_flanks(lo, hi, peer, a, b, pre, post, g, old.starts[dash]) &&
  peer.compound_flanks(a, b, self, lo, hi, pre, post, h, -1)
}

///|
/// Find a break at or beyond the required margin, instead of stopping
/// in the middle of a clause. Keep periods inside numbers and common
/// initials. Be conservative at a page edge or in a long unbroken line.
fn phrase_boundary(s : String, at : Int32) -> Bool {
  if at <= 0 || at + 1 >= s.length() || s[at + 1] != ' ' {
    return false
  }
  match s[at].to_int() {
    33 | 63 => true
    46 => {
      if s[at - 1].to_int() is (48..<=57 | 65..<=90) {
        return false
      }
      if at >= 2 && s[at - 2] == ' ' && s[at - 1].to_int() is (97..<=122) {
        return false
      }
      at + 2 < s.length() && s[at + 2].to_int() is (65..<=90)
    }
    _ => false
  }
}

///|
fn context_reach(s : String, edge : Int32, backwards : Bool) -> Int32? {
  let available = if backwards { edge } else { s.length() - edge }
  if available < 64 {
    return None
  }
  let stop = available.min(320)
  for size in 64..<=stop {
    let at = if backwards { edge - size } else { edge + size - 1 }
    if phrase_boundary(s, at) {
      return Some(size)
    }
  }
  if available <= 320 {
    Some(available)
  } else {
    None
  }
}

///|
/// Page-local context surrounding a retained hyphen. This only returns
/// text for review. It does not imply unique placement or safe geometry.
/// Provides leading texts (old, new), then trailing texts (old, new).
pub fn ReflowPage::phrase_context(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
) -> (String, String, String, String)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard peer.interval(start, end) is Some((a, b)) else { return None }
  if last - first < 56 ||
    last - first > 268 ||
    last - first != end - start ||
    self.page.text[first:last] != peer.page.text[start:end] ||
    b - a != hi - lo + 1 ||
    self.page.line_at(first) + 1 != self.page.line_at(last - 1) {
    return None
  }
  let dash = self.page.lines[self.page.line_at(first) + 1] - 1
  if dash <= first ||
    dash >= last - 1 ||
    !line_dash(self.page.raw, self.page.starts[dash]) {
    return None
  }
  let k = self.offset(self.page.starts[dash]) - lo
  if k <= 0 ||
    k >= hi - lo ||
    peer.text[a + k] != self.page.raw[self.page.starts[dash]] ||
    self.text[lo:lo + k] != peer.text[a:a + k] ||
    self.text[lo + k:hi] != peer.text[a + k + 1:b] {
    return None
  }
  guard context_reach(self.text, lo, true) is Some(l) else { return None }
  guard context_reach(peer.text, a, true) is Some(m) else { return None }
  guard context_reach(self.text, hi, false) is Some(r) else { return None }
  guard context_reach(peer.text, b, false) is Some(n) else { return None }
  Some(
    (
      self.text[lo - l:lo].to_owned(),
      peer.text[a - m:a].to_owned(),
      self.text[hi:hi + r].to_owned(),
      peer.text[b:b + n].to_owned(),
    ),
  )
}
