///|
/// An exact, fully highlighted sentence can be aligned by its text
/// alone. When the neighboring line acquires a break, a missing word
/// or a changed quantity can go unnoticed. Keep it pending until the
/// spelling and geometry are checked. Fragmentary highlights are
/// handled by the existing local-context rules.
fn Passage::full_line(a : Passage) -> Bool {
  let p = a.page
  let line = p.line_at(a.first)
  if a.first != p.lines[line] ||
    a.last != p.limit(line) ||
    a.last - a.first < 18 ||
    a.last - a.first > 260 {
    return false
  }
  let words = a.printed()
  clean_prose(words) &&
  (
    words.has_suffix(".") ||
    words.has_suffix("!") ||
    words.has_suffix("?") ||
    words.has_suffix("。")
  )
}

///|
fn wrapped_near(s : String) -> Bool {
  for i in 1..<s.length() {
    if s[i].to_int() is (45 | 0x2010) &&
      i + 2 < s.length() &&
      s[i + 1].to_int() == 10 {
      return true
    }
  }
  false
}

///|
#derive(Eq)
priv enum BorderDash {
  LineEnd
  InWord
  NoDash
}

///|
/// A fragment can begin just after a word break. Its printed text
/// may match exactly even if the dash is now inside a line (a real
/// compound). The same applies if it ends just before that dash.
fn PrintedPage::dash_kind(self : PrintedPage, index : Int32) -> BorderDash {
  if index < 0 || index >= self.text.length() {
    return NoDash
  }
  let raw = self.raw
  let pos = self.starts[index]
  if line_dash(raw, pos) {
    LineEnd
  } else if raw[pos].to_int() is (45 | 0x2010 | 0x2011 | 0x2212) &&
    lower_at(raw, pos - 1) &&
    lower_at(raw, pos + 1) {
    InWord
  } else {
    NoDash
  }
}

///|
/// A deliberately different question from attests: the hyphen is
/// *part of* this word. Do not join it in the evidence or in the PDF.
fn SpellingBook::kept_dash(
  self : SpellingBook,
  left : String,
  right : String,
  spelling : String,
) -> Bool {
  let key = "=" + spelling
  if self.known.get(key) is Some(answer) {
    return answer
  }
  if self.credit < self.units || self.known.length() >= 512 {
    return false
  }
  self.credit -= self.units
  let mut found = false
  for raw in self.raw {
    if simple_copy(raw.to_lower(), left + right) {
      self.known[key] = false
      return false
    }
    if !found && simple_copy(raw, spelling) {
      found = true
    }
  }
  self.known[key] = found
  found
}

///|
fn PrintedPage::same_compound(
  self : PrintedPage,
  other : PrintedPage,
  i : Int32,
  j : Int32,
  grid : FixedArray[Double],
  first : SpellingBook,
  second : SpellingBook,
) -> Bool {
  let cut = self.starts[i]
  guard self.continuation(cut, grid, false) is Some((l, r)) else {
    return false
  }
  if !plain_half(l) || !plain_half(r) || l.length() + r.length() < 7 {
    return false
  }
  let word = l + self.raw[cut:cut + 1].to_owned() + r
  let lo = other.starts[j] - l.length()
  let hi = other.starts[j] + 1 + r.length()
  lo >= 0 &&
  hi <= other.raw.length() &&
  isolated(other.raw, lo - 1) &&
  isolated(other.raw, hi) &&
  other.raw[lo:hi].to_owned() == word &&
  first.kept_dash(l, r, word) &&
  second.kept_dash(l, r, word)
}

///|
/// Narrow exception to the border warning on an already aligned
/// selection. A recurring compound may have a line break after its
/// real hyphen. A single ambiguous edge anywhere keeps the warning.
pub fn Passage::retained_compound(
  a : Passage,
  b : Passage,
  old : SpellingBook,
  next : SpellingBook,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  if a.last - a.first < 16 ||
    a.last - a.first > 440 ||
    printed_words(a.printed()) != printed_words(b.printed()) ||
    (a.full_line() && b.full_line()) {
    return false
  }
  let mut found = false
  for (i, j) in [(a.first - 1, b.first - 1), (a.last, b.last)] {
    match (a.page.dash_kind(i), b.page.dash_kind(j)) {
      (LineEnd, InWord) => {
        if !a.page.same_compound(b.page, i, j, left, old, next) {
          return false
        }
        found = true
      }
      (InWord, LineEnd) => {
        if !b.page.same_compound(a.page, j, i, right, next, old) {
          return false
        }
        found = true
      }
      (x, y) => if x != y { return false }
    }
  }
  found
}

///|
/// A difference in the placement of an ordinary space or line feed
/// is harmless. Retain a changed hyphen until the reader resolves it.
pub fn Passage::adjacent_wrap(a : Passage, b : Passage) -> Bool {
  for edge in [(a.first - 1, b.first - 1), (a.last, b.last)] {
    let (i, j) = edge
    match (a.page.dash_kind(i), b.page.dash_kind(j)) {
      (LineEnd, InWord) | (InWord, LineEnd) => return true
      _ => ()
    }
  }
  if !a.full_line() || !b.full_line() || a.printed() != b.printed() {
    return false
  }
  for after in [true, false] {
    fn border(span : Passage) -> String {
      let p = span.page
      let first = if after {
        span.last
      } else if span.first < 40 {
        0
      } else {
        span.first - 40
      }
      let last = if after {
        if span.last + 40 > p.text.length() {
          p.text.length()
        } else {
          span.last + 40
        }
      } else {
        span.first
      }
      p.display(first, last)
    }
    let x = border(a)
    let y = border(b)
    if (wrapped_near(x) || wrapped_near(y)) &&
      printed_words(x) != printed_words(y) {
      return true
    }
  }
  false
}

///|
/// A second type of layout evidence for an already aligned full line.
/// In ragged-right documents one continuation may be much wider than
/// its predecessor. Require four consecutive baselines on the same
/// column, constant leading and font size, and a continuous word run.
/// Only available if the entire page agrees after restoring the breaks.
fn PrintedPage::paragraph_column(
  p : PrintedPage,
  g : FixedArray[Double],
  row : Int32,
  cut : Int32,
  l : Int32,
  r : Int32,
) -> Bool {
  if row < 2 ||
    row + 1 >= p.lines.length() ||
    l < 2 ||
    r < 2 ||
    cut - l < p.lines[row - 1] ||
    cut + r >= p.limit(row) {
    return false
  }
  let em = g[8 * cut + 5]
  let x = g[8 * p.lines[row - 1]]
  let lead = g[8 * cut + 1] - g[8 * (cut + 1) + 1]
  let dash = g[8 * cut + 2] - g[8 * cut]
  if !(em >= 4.0 &&
    em <= 28.0 &&
    lead >= 0.9 * em &&
    lead <= 1.8 * em &&
    dash >= 0.15 * em &&
    dash <= 0.7 * em &&
    g[8 * cut] - x >= 8.0 * em) {
    return false
  }
  let top = g[8 * p.lines[row - 2] + 1]
  for line in (row - 2)..<(row + 2) {
    let start = p.lines[line]
    let end = p.limit(line)
    if end - start < 12 ||
      end - start > 220 ||
      !((g[start * 8] - x).abs() <= 0.2 * em) {
      return false
    }
    let y = top - (line - row + 2).to_double() * lead
    for i in start..<end {
      let k = i * 8
      for j in k..<(k + 6) {
        if !(g[j].abs() < 50000.0) {
          return false
        }
      }
      if (g[k + 1] - y).abs() > 0.04 * em ||
        (g[k + 3] - y).abs() > 0.04 * em ||
        (g[k + 5] - em).abs() > 0.04 * em ||
        g[k + 4].abs() > 0.02 * em ||
        g[k + 2] <= g[k] ||
        g[k + 2] - g[k] > 1.35 * em {
        return false
      }
      if i > start {
        let gap = g[k] - g[k - 6]
        if gap < -0.08 * em ||
          gap > 1.6 * em ||
          (i > cut - l && i <= cut + r && gap.abs() > 0.15 * em) {
          return false
        }
      }
    }
  }
  true
}
