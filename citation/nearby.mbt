///|
/// Extend just the side containing a nearby revision. Start and stop on
/// real printed glyphs. A partial word at the far end of a window should
/// not turn into a spurious red difference.
fn ReflowPage::extend_for_display(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  lo : Int32,
  hi : Int32,
  left : Bool,
  right : Bool,
) -> (Int32, Int32) {
  let mut i = first
  let mut j = last
  let p = self.page
  if left {
    let mut k = lo - 104
    if k < 0 {
      k = 0
    }
    while k < lo - 72 && k > 0 && self.text[k - 1] != ' ' {
      k += 1
    }
    while k < lo && self.text[k] == ' ' {
      k += 1
    }
    if self.page.glyph_at(self.raw_at[k]) is Some(pos) && pos < first {
      i = pos
    }
  }
  if right {
    let mut k = hi + 104
    if k > self.text.length() {
      k = self.text.length()
    }
    while k > hi + 72 && k < self.text.length() && self.text[k] != ' ' {
      k -= 1
    }
    while k > hi && self.text[k - 1] == ' ' {
      k -= 1
    }
    if self.page.glyph_at(self.raw_at[k - 1]) is Some(pos) && pos >= last {
      j = pos + 1
      while j < p.text.length() && !p.edge(j) {
        j += 1
      }
    }
  }
  (i, j)
}

///|
/// Present a nearby change in the *original* text of each edition.
/// This method neither proposes a location nor authorises a write.
/// A short inner frame must agree, an outer flank must differ, and a
/// discretionary break must occur in at least one of the two windows.
pub fn ReflowPage::nearby_change(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
  start : Int32,
  end : Int32,
) -> (Int32, Int32, Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard target.interval(start, end) is Some((a, b)) else { return None }
  if hi - lo != b - a || hi - lo > 280 {
    return None
  }
  guard self.frame(lo, hi, 32) is Some(short) else { return None }
  if target.frame(a, b, 32) != Some(short) || !clean_prose(short) {
    return None
  }
  guard self.frame(lo, hi, 72) is Some(x) else { return None }
  guard target.frame(a, b, 72) is Some(y) else { return None }
  let l = x[:40] != y[:40]
  let r = x[x.length() - 40:] != y[y.length() - 40:]
  if (!l && !r) || !clean_prose(x) || !clean_prose(y) {
    return None
  }
  let has = (cuts : Array[(Int32, Int32)], i : Int32, j : Int32) => {
    cuts.any(item => item.0 >= i - 72 && item.0 < j + 72)
  }
  if !has(self.breaks, lo, hi) && !has(target.breaks, a, b) {
    return None
  }
  let (i, j) = self.extend_for_display(first, last, lo, hi, l, r)
  let (u, v) = target.extend_for_display(start, end, a, b, l, r)
  if (l && (i == first || u == start)) || (r && (j == last || v == end)) {
    return None
  }
  Some((i, j, u, v))
}
