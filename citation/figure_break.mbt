///|
/// Separate namespaces for ordinary (1–999), supplementary (1001–1999)
/// and S-prefixed (2001–2999) plates. Never silently renumber one of
/// these into another. A bare table number is not a figure.
fn figure_name(text : String) -> Int32? {
  if text.length() < 5 || text.length() > 36 {
    return None
  }
  let key = printed_words(text).to_lower()
  let add = "supplementary "
  let supp = key.has_prefix(add[:])
  let head = if supp { key[add.length():].to_owned() } else { key }
  guard head.split_once(" ") is Some((kind, id)) else { return None }
  if kind != "figure" && kind != "fig." {
    return None
  }
  let stop = if id.has_suffix(":") || id.has_suffix(".") {
    id.length() - 1
  } else {
    id.length()
  }
  let prefix = id.has_prefix("s")
  if stop <= 0 || (prefix && supp) {
    return None
  }
  let start = if prefix { 1 } else { 0 }
  guard positive(id[start:stop], 3) is Some(n) else { return None }
  Some(if supp { 1000 + n } else if prefix { 2000 + n } else { n })
}

///|
/// Distinguish a printed label from a number inside a paragraph.
/// A second matching figure heading disqualifies this route, even on
/// another page, in a list of illustrations, or with different casing.
fn SpellingBook::one_figure(book : SpellingBook, number : Int32) -> Bool {
  let name = "figure/" + number.to_string()
  if book.known.get(name) is Some(one) {
    return one
  }
  if book.known.length() >= 256 || book.credit < book.units {
    return false
  }
  book.credit -= book.units
  let mut count = 0
  for page in book.raw {
    for line in page.split("\n") {
      if line.length() > 36 {
        continue
      }
      if figure_name(line.trim().to_owned()) == Some(number) {
        count += 1
        if count > 1 {
          book.known[name] = false
          return false
        }
      }
    }
  }
  book.known[name] = count == 1
  count == 1
}

///|
/// Return the figure number and the first glyph of its caption in
/// reading coordinates. Check adjacent baselines to avoid following
/// the extraction order across columns, a figure or unrelated text.
fn ReflowPage::caption_start(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  grid : FixedArray[Double],
  display_only~ : Bool = false,
) -> (Int32, Int32)? {
  let p = self.page
  if !p.contains(first, last) || grid.length() != 8 * p.text.length() {
    return None
  }
  let here = p.line_at(first)
  let mut i = here
  let mut top = -1
  let mut number = 0
  while i > 0 && here - i < 48 {
    i -= 1
    let s = p.line(i)
    if figure_name(s) is Some(n) {
      top = i
      number = n
      break
    }
    if s.has_prefix("Table ") ||
      s.has_prefix("Figure ") ||
      s.has_prefix("Fig. ") ||
      s.has_prefix("Supplementary ") ||
      s.has_prefix("Appendix ") {
      return None
    }
  }
  if top < 0 {
    return None
  }
  let origin = grid[p.lines[top] * 8]
  let body = grid[first * 8 + 5]
  if !(body >= 5.0 && body <= 20.0 && origin.abs() < 50000.0) {
    return None
  }
  for k in top..<=p.line_at(last - 1) {
    let start = p.lines[k] * 8
    let size = grid[start + 5]
    if !(size >= body * 0.85 &&
      size <= body * 1.70 &&
      (grid[start] - origin).abs() <= 1.4 * body &&
      grid[start + 4].abs() <= size * 0.03) {
      return None
    }
    if k > top {
      let prev = p.lines[k - 1] * 8
      let distance = grid[prev + 1] - grid[start + 1]
      // Between the label and the title the gap is set in the
      // display face. Gaps inside the body use the caption size.
      let line_height = if k == top + 1 {
        grid[prev + 5].max(size)
      } else {
        body
      }
      // A large gap after the label can help explain a suggestion. It never
      // authorises a transfer. common_caption always uses the strict path.
      let limit = if display_only && k == top + 1 { 4.5 } else { 3.2 }
      if !(distance >= 0.8 * body && distance <= limit * line_height) {
        return None
      }
    }
    for j in p.lines[k]..<p.limit(k) {
      let at = j * 8
      if !((grid[at + 1] - grid[start + 1]).abs() <= size * 0.38 &&
        grid[at + 2] > grid[at] &&
        grid[at + 4].abs() <= size * 0.03 &&
        grid[at].abs() < 50000.0 &&
        grid[at + 5] >= 0.5 * size &&
        grid[at + 5] <= 1.5 * size) {
        return None
      }
      if at > start &&
        !(grid[at] - grid[at - 6] >= -0.25 * size &&
        grid[at] - grid[at - 6] <= 2.5 * size) {
        return None
      }
    }
  }
  let raw = p.starts[p.lines[top + 1]]
  let lo = self.offset(raw)
  if lo >= self.text.length() ||
    self.raw_at[lo] != raw ||
    !self.book.one_figure(number) {
    return None
  }
  Some((number, lo))
}

///|
/// Check a numbered caption in both printings independently of page
/// number and font size. Require its complete leading passage (including
/// panel letters, signs and decimal points). Any changed line break
/// within that passage needs physical and lexical corroboration.
fn ReflowPage::common_caption(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32? {
  guard self.interval(first, last) is Some((lo, _)) else { return None }
  guard other.interval(start, end) is Some((a, _)) else { return None }
  guard self.caption_start(first, last, g) is Some((number, u)) else {
    return None
  }
  guard other.caption_start(start, end, h) is Some((label, v)) else {
    return None
  }
  if number != label ||
    lo - u < 72 ||
    lo - u > 2400 ||
    lo - u != a - v ||
    self.text[u:lo] != other.text[v:a] {
    return None
  }
  for
    (from, to, left, right, grid) in [
      (self, other, u, v, g),
      (other, self, v, u, h),
    ] {
    let mut seen = 0
    for (at, raw) in from.breaks {
      if at < left {
        continue
      }
      if at >= left + lo - u {
        break
      }
      seen += 1
      if seen > 12 {
        return None
      }
      if to.breaks.any(pair => {
          pair.0 == right + at - left &&
          to.page.raw[pair.1] == from.page.raw[raw]
        }) {
        continue
      }
      if !from.page.physical_cut(raw, grid, from.book, to.book, true) {
        return None
      }
    }
  }
  Some(number)
}

///|
/// An exact quote near a figure still needs proof of the selection
/// and two flanks. The number alone is not sufficient.
pub fn ReflowPage::figure_compound(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32? {
  guard self.common_caption(first, last, other, start, end, g, h)
    is Some(number) else {
    return None
  }
  if !self.anchored_compound(first, last, other, start, end, g, h) {
    return None
  }
  Some(number)
}

///|
/// A verbatim multi-word selection inside the same caption.
pub fn ReflowPage::figure_passage(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32? {
  guard self.common_caption(first, last, other, start, end, g, h)
    is Some(number) else {
    return None
  }
  if !self.unchanged_interval(first, last, other, start, end, g, h) {
    return None
  }
  Some(number)
}

///|
/// Check one complete word across a real line end in a numbered caption.
/// The entire caption up to the selection, including any panel letters,
/// must agree. A long unique frame alone cannot distinguish two figures.
/// A positive answer locates the quoted text, never the subject of an
/// image. Do not use this as permission to move ink or a diagram pointer.
pub fn ReflowPage::figure_break(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard other.interval(start, end) is Some((a, b)) else { return None }
  let word = self.text[lo:hi].to_owned()
  if word.length() < 6 || word.length() > 32 || word[:] != other.text[a:b] {
    return None
  }
  for c in word {
    if !(c.to_int() is (97..<=122)) {
      return None
    }
  }
  let ww = self.page.words(first, last)
  let vv = other.page.words(start, end)
  if !((ww == word && vv != word) || (vv == word && ww != word)) {
    return None
  }
  let mut total = 0
  for (page, i, j, grid) in [(self, first, last, g), (other, start, end, h)] {
    let x = page.page
    let left = x.starts[i]
    let right = x.starts[j - 1] + 1
    if !isolated(x.raw, left - 1) || !isolated(x.raw, right) {
      return None
    }
    if x.raw[left:right] == word[:] {
      continue
    }
    for (offset, cut) in page.breaks {
      if cut <= left || cut + 2 >= right {
        continue
      }
      guard x.continuation(cut, grid, true) is Some((l, r)) else { return None }
      if l + r != word ||
        left + l.length() != cut ||
        right != cut + r.length() + 2 ||
        offset != page.offset(left) + l.length() ||
        !self.book.attests(l, r) ||
        !other.book.attests(l, r) {
        return None
      }
      total += 1
    }
  }
  if total != 1 {
    return None
  }
  guard self.common_caption(first, last, other, start, end, g, h)
    is Some(number) else {
    return None
  }
  if self.compare_wrap(first, last, other, start, end, g, h) != VerifiedWrap {
    return None
  }
  let l = checked_radius(self.text, other.text, lo - 1, a - 1, -1)
  let r = checked_radius(self.text, other.text, hi, b, 1)
  if l == 0 || r == 0 {
    return None
  }
  Some(number)
}
