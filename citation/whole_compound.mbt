///|
/// Check for a conflicting spelling in either edition. Never infer a
/// replacement word here: the entire input and output token must contain
/// the *same* printed dash in the *same* place. Use a separate lookup
/// budget and reject an ambiguous unfused, spaced or solid form.
fn SpellingBook::literal_compound_allowed(
  b : SpellingBook,
  left : String,
  right : String,
  word : String,
) -> Bool {
  if left.length() < 3 ||
    right.length() < 3 ||
    left.length() + right.length() < 9 {
    return false
  }
  let key = "printed/" + word
  if b.known.get(key) is Some(value) {
    return value
  }
  if b.known.length() >= 512 || b.credit < b.units {
    return false
  }
  b.credit -= b.units
  let solid = left + right
  let spaced = left + " " + right
  for raw in b.raw {
    let page = printed_words(raw.to_lower())
    if simple_copy(page, solid) || simple_copy(page, spaced) {
      b.known[key] = false
      return false
    }
  }
  b.known[key] = true
  true
}

///|
/// Do not stop a contextual check halfway through a short clause. If
/// the sentence carries on, require the extra letters as well. This is
/// a conservative text boundary check, not a sentence parser.
fn checked_radius(
  p : String,
  q : String,
  i : Int32,
  j : Int32,
  step : Int32,
) -> Int32 {
  for d in 0..<96 {
    let a = i + step * d
    let b = j + step * d
    if a < 0 || b < 0 || a >= p.length() || b >= q.length() || p[a] != q[b] {
      return 0
    }
    if p[a].to_int() is (33 | 46 | 63) &&
      a + 1 < p.length() &&
      b + 1 < q.length() &&
      p[a + 1] == ' ' &&
      q[b + 1] == ' ' &&
      a > 0 &&
      b > 0 &&
      !(p[a - 1].to_int() is (48..<=57)) &&
      !(q[b - 1].to_int() is (48..<=57)) {
      return d + 1
    }
  }
  96
}

///|
/// Validate *other* discretionary cuts with the two independent
/// dictionaries and the physical page grid. The literal hyphen in the
/// selected word is accounted for separately. Never spend a mismatch on
/// another word or skip an unproved break in the outside context.
fn ReflowPage::compound_flanks(
  page : ReflowPage,
  lo : Int32,
  hi : Int32,
  other : ReflowPage,
  first : Int32,
  last : Int32,
  leading : Int32,
  trailing : Int32,
  grid : FixedArray[Double],
  keep : Int32,
) -> Bool {
  let mut checked = 0
  for (offset, raw) in page.breaks {
    if offset < lo - leading {
      continue
    }
    if offset >= hi + trailing {
      break
    }
    if raw == keep {
      continue
    }
    if offset >= lo && offset <= hi {
      return false
    }
    checked += 1
    if checked > 6 {
      return false
    }
    // Position in the peer's reading order. The selected word has
    // different lengths in the two indices, so shift each side separately.
    let at = if offset < lo { first + offset - lo } else { last + offset - hi }
    if other.breaks.any(pair => {
        pair.0 == at && page.page.raw[raw] == other.page.raw[pair.1]
      }) {
      continue
    }
    if !page.page.physical_cut(raw, grid, page.book, other.book, true) {
      return false
    }
  }
  true
}

///|
/// One dashed word printed in full in both books, split after the
/// same printed hyphen in exactly one selection. The reverse index drops
/// a line-end hyphen, even a genuine one. Compare the two surrounding
/// passages independently instead of removing all dashes from the book.
pub fn ReflowPage::whole_compound(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  next : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  self.compare_compound(first, last, next, start, end, g, h, false)
}

///|
/// Compare a literal dashed token in two otherwise aligned passages.
/// Both sides must be independently unique in each book. The operation
/// does not change the punctuation or treat the dash as discretionary.
/// This can only corroborate an already aligned exact candidate, after
/// inspecting headings, outstanding collisions and editor warnings.
pub fn ReflowPage::literal_compound(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  next : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  self.compare_compound(first, last, next, start, end, g, h, true)
}

///|
fn ReflowPage::compare_compound(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  next : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
  literal : Bool,
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard next.interval(start, end) is Some((a, b)) else { return false }
  let count = last - first
  if count < 8 ||
    count > 49 ||
    end - start != count ||
    self.page.text[first:last] != next.page.text[start:end] ||
    self.page.text.length() * 8 != g.length() ||
    next.page.text.length() * 8 != h.length() {
    return false
  }
  if hi - lo == count && b - a + 1 == count {
    return next.compare_compound(start, end, self, first, last, h, g, literal)
  }
  if hi - lo + 1 != count || b - a != count {
    return false
  }
  let left = self.page
  let right = next.page
  let mut dash = -1
  for i in first..<last {
    let code = left.starts[i]
    if line_dash(left.raw, code) {
      if dash != -1 {
        return false
      }
      dash = i
    } else if !lower_at(left.raw, code) {
      return false
    }
  }
  if dash < first + 2 || dash + 3 > last {
    return false
  }
  let cut = left.starts[dash]
  guard left.continuation(cut, g, true) is Some((l, r)) else { return false }
  if l.length() != dash - first ||
    r.length() != last - dash - 1 ||
    !plain_half(l) ||
    !plain_half(r) ||
    (!literal && ambiguous_prefix(l)) {
    return false
  }
  let word = l + left.raw[cut:cut + 1].to_owned() + r
  let u = right.starts[start]
  let v = right.starts[end - 1] + 1
  if v - u != count ||
    !isolated(right.raw, u - 1) ||
    !isolated(right.raw, v) ||
    right.raw[u:v] != word[:] ||
    self.text[lo:hi] != (l + r)[:] ||
    next.text[a:b] != word[:] {
    return false
  }
  let width = if literal { 56 } else { 72 }
  guard self.frame(lo, hi, width) is Some(x) else { return false }
  guard next.frame(a, b, width) is Some(y) else { return false }
  let leading = x[:width].to_owned()
  let trailing = x[x.length() - width:].to_owned()
  if leading == trailing ||
    y[:width] != leading[:] ||
    y[y.length() - width:] != trailing[:] {
    return false
  }
  let mut before = width
  let mut after = width
  if literal {
    let left_radius = checked_radius(self.text, next.text, lo - 1, a - 1, -1)
    let right_radius = checked_radius(self.text, next.text, hi, b, 1)
    if left_radius == 0 || right_radius == 0 {
      return false
    }
    if left_radius > before {
      before = left_radius
    }
    if right_radius > after {
      after = right_radius
    }
    // A common prefix can also begin a solid word. Require an
    // unbroken dashed copy in each book in addition to context.
    if (
        ambiguous_prefix(l) &&
        (!self.book.kept_dash(l, r, word) || !next.book.kept_dash(l, r, word))
      ) ||
      !self.book.literal_compound_allowed(l, r, word) ||
      !next.book.literal_compound_allowed(l, r, word) {
      return false
    }
  } else if !self.book.kept_dash(l, r, word) || !next.book.kept_dash(l, r, word) {
    return false
  }
  for flank in [leading, trailing] {
    if !clean_prose(flank) ||
      self.book.folded.classify(flank) != Unique ||
      next.book.folded.classify(flank) != Unique {
      return false
    }
  }
  self.compound_flanks(lo, hi, next, a, b, before, after, g, cut) &&
  next.compound_flanks(a, b, self, lo, hi, before, after, h, -1)
}
