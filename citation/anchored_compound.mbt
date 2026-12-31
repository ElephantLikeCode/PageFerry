///|
/// Store the printed shape separately from the book's matching index.
/// There is exactly one physical dash. Its location may not be inferred
/// from a token returned by the search engine.
priv struct PrintedToken {
  spelling : String
  split : Bool
  cut : Int32
  offset : Int32
}

///|
fn PrintedPage::literal_token(
  page : PrintedPage,
  first : Int32,
  last : Int32,
  grid : FixedArray[Double],
) -> PrintedToken? {
  if !page.contains(first, last) ||
    last - first < 7 ||
    last - first > 49 ||
    grid.length() != page.text.length() * 8 {
    return None
  }
  let source = page.raw
  let begin = page.starts[first]
  let finish = page.starts[last - 1] + 1
  if !isolated(source, begin - 1) || !isolated(source, finish) {
    return None
  }
  let mut dash = -1
  let mut wrapped = false
  let em = grid[first * 8 + 5]
  if !(em >= 4.0 && em <= 28.0) {
    return None
  }
  for i in first..<last {
    let k = i * 8
    let o = page.starts[i]
    if !(grid[k].abs() < 50000.0 &&
      grid[k + 1].abs() < 50000.0 &&
      (grid[k + 3] - grid[k + 1]).abs() <= em * 0.02 &&
      grid[k + 4].abs() <= em * 0.02 &&
      (grid[k + 5] - em).abs() <= em * 0.07 &&
      grid[k + 2] > grid[k] &&
      grid[k + 2] - grid[k] <= em * 1.40) {
      return None
    }
    if i > first {
      let gap = o - page.starts[i - 1]
      if gap == 2 && dash == i - 1 && source[o - 1] == '\n' {
        wrapped = true
      } else if gap != 1 ||
        !((grid[k] - grid[k - 6]).abs() <= em * 0.22 &&
        (grid[k + 1] - grid[k - 7]).abs() <= em * 0.04) {
        return None
      }
    }
    match source[o].to_int() {
      65..<=90 | 97..<=122 => ()
      45 | 0x2010 if dash < 0 => dash = i
      _ => return None
    }
  }
  if dash < first + 2 ||
    last - dash < 3 ||
    dash - first > 24 ||
    last - dash - 1 > 24 {
    return None
  }
  let current = page.line_at(first)
  let cut = page.starts[dash]
  let left = dash - first
  let right = last - dash - 1
  if wrapped {
    if current + 1 >= page.lines.length() ||
      page.lines[current + 1] != dash + 1 ||
      page.line_at(last - 1) != current + 1 ||
      (
        !@ferry.printed_break(
          grid,
          page.lines[current],
          dash,
          page.limit(current + 1),
          left,
          right,
        ) &&
        !page.paragraph_column(grid, current + 1, dash, left, right)
      ) {
      return None
    }
  } else if page.line_at(last - 1) != current {
    return None
  }
  let head = source[begin:cut + 1].to_owned()
  let tail = source[page.starts[dash + 1]:finish].to_owned()
  Some({ spelling: head + tail, split: wrapped, cut, offset: left, })
}

///|
/// A second, unhyphenated or space-separated reading is counterevidence.
/// Observe the budget of the separate spelling index used by this path.
fn SpellingBook::consistent_token(
  self : SpellingBook,
  t : PrintedToken,
) -> Bool {
  let name = t.spelling.to_lower()
  let key = "literal-token/" + name
  if self.known.get(key) is Some(value) {
    return value
  }
  if self.known.length() >= 256 || self.credit < self.units {
    return false
  }
  self.credit -= self.units
  let a = name[:t.offset].to_owned()
  let b = name[t.offset + 1:].to_owned()
  let joined = a + b
  let spaced = a + " " + b
  for raw in self.raw {
    let flat = printed_words(raw.to_lower())
    if simple_copy(flat, joined) || simple_copy(flat, spaced) {
      self.known[key] = false
      return false
    }
  }
  self.known[key] = true
  true
}

///|
/// Compare two complete printed compounds and two unique passages.
/// Call only for the same independently identified, unique section.
/// Neither a positive result nor a negative one supplies a destination.
pub fn ReflowPage::anchored_compound(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  other : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard other.interval(start, end) is Some((a, b)) else { return false }
  guard self.page.literal_token(first, last, g) is Some(x) else { return false }
  guard other.page.literal_token(start, end, h) is Some(y) else { return false }
  if x.split == y.split || x.spelling != y.spelling || x.offset != y.offset {
    return false
  }
  let width = 72
  guard self.frame(lo, hi, width) is Some(p) else { return false }
  guard other.frame(a, b, width) is Some(q) else { return false }
  let left = p[:width].to_owned()
  let right = p[p.length() - width:].to_owned()
  if left == right || left[:] != q[:width] || right[:] != q[q.length() - width:] {
    return false
  }
  let leading = checked_radius(self.text, other.text, lo - 1, a - 1, -1)
  let trailing = checked_radius(self.text, other.text, hi, b, 1)
  if leading == 0 || trailing == 0 {
    return false
  }
  for flank in [left, right] {
    if !clean_prose(flank) ||
      self.book.folded.classify(flank) != Unique ||
      other.book.folded.classify(flank) != Unique {
      return false
    }
  }
  let l = width.max(leading)
  let r = width.max(trailing)
  self.compound_flanks(lo, hi, other, a, b, l, r, g, x.cut) &&
  other.compound_flanks(a, b, self, lo, hi, l, r, h, y.cut) &&
  self.book.consistent_token(x) &&
  other.book.consistent_token(y)
}
