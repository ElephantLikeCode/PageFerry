///|
/// Split a dotted table-of-contents entry into its heading and its
/// printed folio. This never strips a digit from the heading itself.
fn entry_label(row : String) -> String {
  let mut j = row.length()
  while j > 0 && row[j - 1].to_int() >= 48 && row[j - 1].to_int() <= 57 {
    j -= 1
  }
  if j == row.length() || row.length() - j > 5 {
    return ""
  }
  let mut i = j
  while i > 0 && row[i - 1].to_int() == 46 {
    i -= 1
  }
  if j - i < 5 || i < 6 || i > 112 {
    return ""
  }
  cut(row, 0, i)
}

///|
/// In each edition, recover a two-way reference between a unique heading
/// and its matching entry on an earlier contents page. A change of a
/// threshold, a decimal in running text or a price list is not an index.
fn linked_heading(
  book : Book,
  label : String,
  page : Int32,
  line : Int32,
  body : Bool,
) -> Bool {
  if label.length() < 6 || label.length() > 112 {
    return false
  }
  let hits = book.occurrences(label, 18)
  if hits.length() < 2 || hits.length() >= 18 {
    return false
  }
  let mut index_at = -1
  let mut body_at = -1
  for z in hits {
    let p = book.pages[z.page]
    let k = p.line(z.start)
    if k < 0 || p.lines[k] != z.start {
      continue
    }
    let name = p.row(k)
    if name == label {
      if body_at >= 0 || (body && (page != z.page || line != k)) {
        return false
      }
      body_at = z.page
    } else if entry_label(name) == label {
      if index_at >= 0 || (!body && (page != z.page || line != k)) {
        return false
      }
      let mut neighbors = 0
      for offset in [-2, -1, 1, 2] {
        if entry_label(p.row(k + offset)) != "" {
          neighbors += 1
        }
      }
      if neighbors < 2 {
        return false
      }
      index_at = z.page
    }
  }
  index_at >= 0 && body_at > index_at
}

///|
/// Require at least two numeric components before the selected heading.
/// Account numbers, signs, dates, and marked section numbers are not
/// treated as dispensable punctuation.
fn section_prefix(s : String) -> Bool {
  if s.length() < 3 || s.length() > 15 {
    return false
  }
  let mut size = 0
  let mut count = 0
  for i = 0; i < s.length(); i = i + 1 {
    let c = s[i].to_int()
    if c == 46 && size > 0 {
      size = 0
      count += 1
    } else if c >= 48 && c <= 57 && size < 3 {
      size += 1
    } else {
      return false
    }
  }
  count >= 1 && size > 0
}

///|
fn outline_evidence(a : Book, x : Span, b : Book, y : Span) -> String? {
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  let i = p.line(x.start)
  let j = q.line(y.start)
  if i < 0 ||
    j < 0 ||
    p.line(x.end - 1) != i ||
    q.line(y.end - 1) != j ||
    x.end - x.start < 4 {
    return None
  }
  let u = p.row(i)
  let v = q.row(j)
  let l = x.start - p.lines[i]
  let r = y.start - q.lines[j]
  let len = x.end - x.start
  if l + len == u.length() &&
    r + len == v.length() &&
    section_prefix(cut(u, 0, l)) &&
    section_prefix(cut(v, 0, r)) &&
    a.right(x, 72).length() == 72 &&
    a.right(x, 72) == b.right(y, 72) &&
    linked_heading(a, u, x.page, i, true) &&
    linked_heading(b, v, y.page, j, true) {
    return Some("heading")
  }
  let old = entry_label(u)
  if old == "" ||
    entry_label(v) != old ||
    l != r ||
    l + 4 > old.length() ||
    l + len > u.length() - 5 ||
    r + len > v.length() - 5 {
    return None
  }
  for d in [-1, 1] {
    let adjacent = entry_label(p.row(i + d))
    if adjacent == "" || adjacent != entry_label(q.row(j + d)) {
      return None
    }
  }
  if linked_heading(a, old, x.page, i, false) &&
    linked_heading(b, old, y.page, j, false) {
    return Some("index_entry")
  }
  None
}
