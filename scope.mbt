///|
/// Look up the enclosing label. A label close to the selected text matters
/// even when the quotation and the following paragraph are identical.
fn Book::label(self : Book, s : Span) -> String {
  let p = self.pages[s.page]
  let line = p.line(s.start)
  if line < 0 {
    return ""
  }
  let before = cut(p.text, p.lines[line], s.start)
  if before.length() >= 3 &&
    before.length() <= 52 &&
    (
      before.has_suffix(":") ||
      before.has_suffix("|") ||
      before.has_suffix("–")
    ) {
    return before
  }
  let prev = p.row(line - 1)
  if prev.length() < 3 || prev.length() > 78 {
    return ""
  }
  if line == 1 && self.running(prev) {
    return ""
  }
  if prev.has_suffix(".") ||
    prev.has_suffix("。") ||
    prev.has_suffix("!") ||
    prev.has_suffix("！") ||
    prev.has_suffix("；") ||
    prev.has_suffix(";") {
    return ""
  }
  if before.length() > 24 && prev.length() > 42 {
    return ""
  }
  prev
}

///|
/// A changed short label is cause for review. Numbers are intentionally not
/// stripped: a threshold or age group may be the entire difference.
fn scope_changed(a : Book, x : Span, b : Book, y : Span) -> Bool {
  let left = a.label(x)
  if left == "" {
    return false
  }
  let right = b.label(y)
  if left == right {
    return false
  }
  let src = a.pages[x.page]
  let dst = b.pages[y.page]
  if right == "" {
    return src.line(x.start) > 0 &&
      src.line(x.start) == src.line(x.end - 1) &&
      x.start == src.lines[src.line(x.start)] &&
      dst.line(y.start) > 0 &&
      dst.lines[dst.line(y.start)] == y.start &&
      a.right(x, 15) == b.right(y, 15)
  }
  let u = a.left(x, 22)
  let v = b.left(y, 22)
  if u.length() >= 16 && u == v && x.start - src.lines[src.line(x.start)] > 20 {
    return false
  }
  true
}

///|
/// Recover the intervening text between a pair of matching anchors. Both
/// anchors must refer to one and only one plausible gap, on the same page.
/// An empty gap is evidence of a deletion, not of an empty highlight.
fn enclosure(a : Book, x : Span, b : Book) -> Span? {
  if terminal_region(a, x, b) is Some(t) {
    return Some(t)
  }
  let topic = a.topic(x)
  // First use the longer, more distinctive left context. A right token
  // need only be unique *within those neighborhoods*, not in the whole
  // book. This covers reference manuals with recurring revision notices.
  let max_gap = (3 * (x.end - x.start)).max(80)
  for n in [48, 32, 24, 18, 12, 8, 6] {
    let l = a.left(x, n)
    if l.length() < n {
      continue
    }
    let ls = b.occurrences(l, 65)
    if ls.is_empty() || ls.length() == 65 {
      continue
    }
    for m in [32, 20, 14, 10, 7] {
      let r = a.right(x, m)
      if r.length() < m || (n < 12 && m > n + 10) {
        continue
      }
      let mut count = 0
      let mut winner : Span? = None
      let mut topical : Span? = None
      let mut supports = 0
      for i in ls {
        let page = b.pages[i.page]
        let limit = (i.end + max_gap + m).min(page.text.length())
        let mut from = i.end
        while from + m <= limit {
          match page.text[from:limit].find(r[:]) {
            None => break
            Some(pos) => {
              count += 1
              let z : Span = { page: i.page, start: i.end, end: from + pos, }
              winner = Some(z)
              if topic != "" && b.topic(z) == topic {
                topical = Some(z)
                supports += 1
              }
              from += pos + 1
            }
          }
          if count > 1 && (topic == "" || supports > 1 || count >= 48) {
            break
          }
        }
        if count > 1 && (topic == "" || supports > 1 || count >= 48) {
          break
        }
      }
      if count == 1 {
        return winner
      }
      if count < 48 && supports == 1 {
        return topical
      }
      if count > 1 && (topic == "" || supports > 1 || count >= 48) {
        break
      }
    }
  }
  None
}

///|
/// Copy-aware matching. A target that points back more strongly to a different
/// source is reserved for that other source. A tie is ambiguous as well.
fn competing_source(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  copies : Array[Span],
) -> Bool {
  if copies.length() <= 1 {
    return false
  }
  let ours = context(b, y, a, x)
  for z in copies {
    if z != x && context(b, y, a, z) + 2 >= ours {
      return true
    }
  }
  false
}

///|
fn shared_run(a : String, b : String) -> Int32 {
  if a.is_empty() || b.is_empty() {
    return 0
  }
  let row = Array::make(b.length() + 1, 0)
  let mut best = 0
  for i = 0; i < a.length(); i = i + 1 {
    let mut prev = 0
    for j = 1; j <= b.length(); j = j + 1 {
      let old = row[j]
      row[j] = if a[i] == b[j - 1] { prev + 1 } else { 0 }
      best = best.max(row[j])
      prev = old
    }
  }
  best
}

///|
/// A long unique page body is an independent positional witness in manuals
/// built from repeated templates. Require complete coverage of the selected
/// span. Marginal furniture may change, but never use page order as proof.
fn stable_region(a : Book, x : Span, b : Book) -> Span? {
  let p = a.pages[x.page]
  let n = p.text.length()
  if n < 90 || n > 18000 || p.lines.length() < 3 {
    return None
  }
  let left = p.lines[1]
  let right = p.lines[p.lines.length() - 1]
  for window in [(0, n), (left, n), (0, right), (left, right)] {
    let (lo, hi) = window
    if lo > x.start || hi < x.end || hi - lo < 84 || (hi - lo) * 100 < n * 74 {
      continue
    }
    let key = cut(p.text, lo, hi)
    let ys = b.occurrences(key, 2)
    if ys.length() != 1 {
      continue
    }
    let xs = a.occurrences(key, 2)
    if xs.length() != 1 || xs[0].page != x.page || xs[0].start != lo {
      continue
    }
    let y = ys[0]
    if b.pages[y.page].text.length() * 7 > 10 * (hi - lo) {
      continue
    }
    let delta = y.start - lo
    return Some({ page: y.page, start: x.start + delta, end: x.end + delta, })
  }
  None
}
