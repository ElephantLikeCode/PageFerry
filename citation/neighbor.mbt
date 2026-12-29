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
/// A difference in the placement of an ordinary space or line feed
/// is harmless. Retain the literal hyphen until geometry resolves it.
pub fn Passage::adjacent_wrap(a : Passage, b : Passage) -> Bool {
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
