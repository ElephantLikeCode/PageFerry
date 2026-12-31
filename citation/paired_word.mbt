///|
/// Hypothesis about the shape of one whole printed word. A visible
/// hyphen may be a continuation mark or part of the literal spelling.
/// Never remove such a mark from the caller's text or output.
priv struct WordShape {
  letters : String
  divide : Int32
  literal : Bool
  raw_cut : Int32
}

///|
fn PrintedPage::word_shape(
  self : PrintedPage,
  first : Int32,
  last : Int32,
) -> WordShape? {
  if !self.contains(first, last) || last - first < 6 || last - first > 49 {
    return None
  }
  let begin = self.starts[first]
  let limit = self.starts[last - 1] + 1
  let raw = self.raw
  if limit - begin > 50 || !isolated(raw, begin - 1) {
    return None
  }
  // A marker can start on the second printed line of a compound.
  // A newline there is not a word boundary.
  if begin >= 2 && line_dash(raw, begin - 2) {
    return None
  }
  let mut divide = -1
  let mut kept = false
  let letters = StringBuilder()
  let mut cursor = begin
  for k in first..<last {
    let start = self.starts[k]
    if k > first && start == self.starts[k - 1] {
      continue
    }
    if start != cursor {
      return None
    }
    // Some PDF extractors emit two or three letters with one physical
    // origin. Accept the entire well-formed group only, never half of it.
    let mut next = k + 1
    while next < last && self.starts[next] == start {
      next += 1
    }
    if next - k > 1 {
      let glyph = self.text[k:next].to_owned()
      match glyph {
        "fi" | "fl" | "ff" | "ffi" | "ffl" => ()
        _ => return None
      }
      if expand_type(raw[start:start + 1].to_owned()) == glyph {
        cursor += 1
      } else if start + glyph.length() <= raw.length() &&
        raw[start:start + glyph.length()] == glyph[:] {
        cursor += glyph.length()
      } else {
        return None
      }
      letters.write_string(glyph)
      continue
    }
    cursor += 1
    match raw[start].to_int() {
      65..<=90 | 97..<=122 =>
        letters.write_string(raw[start:start + 1].to_owned())
      45 | 0x2010 if divide < 0 && k >= first + 2 && k + 2 < last => {
        divide = k - first
        kept = !line_dash(raw, start)
        if kept {
          if self.line_at(k) != self.line_at(k + 1) {
            return None
          }
        } else {
          if self.lines[self.line_at(k + 1)] != k + 1 {
            return None
          }
          cursor += 1
        }
      }
      _ => return None
    }
  }
  if !isolated(raw, cursor) {
    return None
  }
  let word = letters.to_string()
  if word.length() < 6 ||
    word.length() > 40 ||
    self.line_at(last - 1) - self.line_at(first) !=
    (if divide >= 0 && !kept { 1 } else { 0 }) {
    return None
  }
  Some({
    letters: word,
    divide,
    literal: kept,
    raw_cut: if divide < 0 {
      -1
    } else {
      self.starts[first + divide]
    },
  })
}

///|
/// A complete token should have one baseline per fragment and no
/// unaccounted space within either fragment. A broken word needs
/// physical evidence from the adjacent line in the same column.
fn ReflowPage::word_grid(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  word : WordShape,
  grid : FixedArray[Double],
) -> Bool {
  let page = self.page
  if grid.length() != 8 * page.text.length() || word.literal {
    return false
  }
  let em = grid[8 * first + 5]
  if !(em >= 4.0 && em <= 28.0) {
    return false
  }
  for i in first..<last {
    let k = 8 * i
    if !(grid[k].abs() < 50000.0 &&
      grid[k + 1].abs() < 50000.0 &&
      grid[k + 2] > grid[k] &&
      grid[k + 2] - grid[k] <= em * 1.45 &&
      (grid[k + 3] - grid[k + 1]).abs() <= em * 0.018 &&
      grid[k + 4].abs() <= em * 0.018 &&
      (em - grid[k + 5]).abs() <= em * 0.06) {
      return false
    }
    if i > first &&
      i != first + word.divide + 1 &&
      !((grid[k] - grid[k - 6]).abs() <= em * 0.22 &&
      (grid[k + 1] - grid[k - 7]).abs() <= em * 0.035) {
      return false
    }
  }
  if word.divide < 0 {
    return true
  }
  guard page.continuation(word.raw_cut, grid, true) is Some((a, b)) else {
    return false
  }
  a + b == word.letters
}

///|
/// Do not end the comparison halfway through a second clause. Scan
/// to punctuation beyond the inner flank. Very long uninterrupted
/// passages are left for the reader. A decimal point is not a stop.
fn sentence_radius(
  p : String,
  q : String,
  i : Int32,
  j : Int32,
  step : Int32,
  wing : Int32,
) -> Int32 {
  for d in wing..<260 {
    let a = i + step * d
    let b = j + step * d
    if a < 0 || b < 0 || a >= p.length() || b >= q.length() || p[a] != q[b] {
      return 0
    }
    if !(p[a].to_int() is (33 | 46 | 63)) ||
      a < 2 ||
      b < 2 ||
      a + 1 >= p.length() ||
      b + 1 >= q.length() ||
      p[a + 1] != ' ' ||
      q[b + 1] != ' ' {
      continue
    }
    if lower_at(p, a - 1) &&
      lower_at(q, b - 1) &&
      lower_at(p, a - 2) &&
      lower_at(q, b - 2) {
      return d + 1
    }
  }
  0
}

///|
/// Independent tests for a complete, lower-case word. The surrounding
/// passages must be unique in both books. All moved line breaks need
/// intact spelling evidence, including the one in the actual word.
/// The caller must still check competing text, headers and ownership.
pub fn ReflowPage::paired_word(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard self.page.word_shape(first, last) is Some(x) else { return false }
  guard peer.page.word_shape(start, end) is Some(y) else { return false }
  if x.divide == y.divide ||
    x.letters != y.letters ||
    x.letters != x.letters.to_lower() ||
    x.literal ||
    y.literal ||
    !self.word_grid(first, last, x, g) ||
    !peer.word_grid(start, end, y, h) ||
    (g[8 * first + 5] - h[8 * start + 5]).abs() > 0.12 * g[8 * first + 5] {
    return false
  }
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard peer.interval(start, end) is Some((a, b)) else { return false }
  let wing = 80
  guard self.frame(lo, hi, wing) is Some(p) else { return false }
  guard peer.frame(a, b, wing) is Some(q) else { return false }
  if p != q ||
    self.text[lo:hi] != x.letters[:] ||
    peer.text[a:b] != x.letters[:] {
    return false
  }
  let left = p[:wing].to_owned()
  let right = p[p.length() - wing:].to_owned()
  if left == right {
    return false
  }
  for flank in [left, right] {
    if !clean_prose(flank) ||
      self.book.folded.classify(flank) != Unique ||
      peer.book.folded.classify(flank) != Unique {
      return false
    }
  }
  let lead = sentence_radius(self.text, peer.text, lo - 1, a - 1, -1, wing)
  let tail = sentence_radius(self.text, peer.text, hi, b, 1, wing)
  if lead == 0 || tail == 0 {
    return false
  }
  for w in [x, y] {
    if w.divide < 0 {
      continue
    }
    let l = w.letters[:w.divide].to_owned()
    let r = w.letters[w.divide:].to_owned()
    if !self.book.attests(l, r) || !peer.book.attests(l, r) {
      return false
    }
  }
  self.compound_flanks(
    lo,
    hi,
    peer,
    a,
    b,
    wing.max(lead),
    wing.max(tail),
    g,
    x.raw_cut,
  ) &&
  peer.compound_flanks(
    a,
    b,
    self,
    lo,
    hi,
    wing.max(lead),
    wing.max(tail),
    h,
    y.raw_cut,
  )
}
