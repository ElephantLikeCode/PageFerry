///|
/// Template pages may share the last few paragraphs even after changing
/// their subject. Search back past ordinary prose for a distinguishing line.
/// Avoid guessing titles from every wrapped fragment on a densely set page.
fn Page::section(self : Page, offset : Int32) -> Int32 {
  let k = self.line(offset)
  if k < 1 {
    return -1
  }
  let mut i = k - 1
  while i >= 0 && i >= k - 18 {
    let text = self.row(i)
    if text.length() >= 2 &&
      text.length() <= 58 &&
      !sentence_end(text) &&
      (
        i == 0 ||
        sentence_end(self.row(i - 1)) ||
        text.has_suffix(":") ||
        (
          self.row(i - 1).length() < 36 &&
          self.row(i + 1).length() >= text.length() + 12
        )
      ) {
      return i
    }
    i -= 1
  }
  -1
}

///|
fn sentence_end(s : String) -> Bool {
  s.has_suffix(".") ||
  s.has_suffix("。") ||
  s.has_suffix("!") ||
  s.has_suffix("！") ||
  s.has_suffix("?") ||
  s.has_suffix("？") ||
  s.has_suffix(";") ||
  s.has_suffix("；") ||
  s.has_suffix(",") ||
  s.has_suffix("，")
}

///|
/// A publisher's running header (typically the title of a whole manual)
/// recurs on many physical pages. Require exact repetition near the top
/// of this book. A page-specific code or an isolated subject stays intact.
fn Book::running(self : Book, heading : String) -> Bool {
  if heading.length() < 7 || self.pages.length() < 4 {
    return false
  }
  let mut total = 0
  let threshold = (self.pages.length() / 5).max(3).min(12)
  for pg in self.pages {
    if pg.lines.length() < 2 {
      continue
    }
    let k = pg.lines[0]
    if pg.lines[1] - k == heading.length() &&
      pg.text[k:pg.lines[1]] == heading[:] {
      total += 1
      if total >= threshold {
        return true
      }
    }
  }
  false
}

///|
fn Book::topic(self : Book, s : Span) -> String {
  let p = self.pages[s.page]
  let i = p.section(s.start)
  let caption = p.row(i)
  if i == 0 && self.running(caption) {
    ""
  } else {
    caption
  }
}

///|
/// A heading can change above unchanged boilerplate. In that case a close
/// quote is never strong enough for automatic treatment on its own.
fn chapter_conflict(a : Book, x : Span, b : Book, y : Span) -> Bool {
  let old_label = a.label(x)
  if old_label != "" && old_label == b.label(y) {
    return false
  }
  let prev = a.topic(x)
  if prev == "" {
    return false
  }
  let after = b.topic(y)
  if prev == after {
    return false
  }
  let src = a.pages[x.page]
  let dst = b.pages[y.page]
  let i = src.section(x.start)
  let j = dst.section(y.start)
  let gap = x.start - src.lines[i] - prev.length()
  if gap < 40 || src.line(x.start) - i < 2 {
    return false
  }
  if j < 0 {
    return gap > 42 &&
      src.line(x.start) - i >= 2 &&
      src.lines[src.line(x.start)] == x.start
  }
  let d = y.start - dst.lines[j] - after.length()
  if d < 0 || gap < 0 {
    return false
  }
  let leading = gap.min(d).min(82)
  if leading > 20 && (gap - d).abs() > 16 {
    let prior = cut(src.text, x.start - gap, x.start - gap + leading)
    let current = cut(dst.text, y.start - d, y.start - d + leading)
    if affinity(prior, current) < 67 {
      return false
    }
  }
  let n = gap.min(d).min(150)
  if n >= 32 && a.left(x, n) == b.left(y, n) {
    return true
  }
  n >= 48 && affinity(a.left(x, n), b.left(y, n)) >= 87
}

///|
/// Recover a changed last sentence if the left context defines exactly one
/// page-ending interval. Terminal whitespace is absent from the index.
fn terminal_region(a : Book, x : Span, b : Book) -> Span? {
  if a.pages[x.page].text.length() != x.end || x.start < 36 {
    return None
  }
  let before = a.left(x, 88)
  let matches = b.occurrences(before, 2)
  if matches.length() != 1 || a.occurrences(before, 2).length() != 1 {
    return None
  }
  let top = matches[0]
  let end = b.pages[top.page].text.length()
  if end - top.end > (x.end - x.start) * 3 + 24 {
    return None
  }
  Some({ page: top.page, start: top.end, end, })
}

///|
/// Return a normalized caption so user interfaces can identify its position
/// without losing spaces, accents or capitalization from the original PDF.
pub fn Book::caption(self : Book, s : Span) -> String {
  if !self.valid(s) {
    return ""
  }
  let label = self.label(s)
  if label != "" {
    label
  } else {
    self.topic(s)
  }
}
