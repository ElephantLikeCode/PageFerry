///|
/// A retained label and a changed line break can look like a changed
/// section. Only allow the reflow if each apparent title itself lies
/// inside the same verified block. Never discard an external heading.
fn inside_run(book : Book, s : Span, n : Int32, topic : Bool) -> Bool {
  let p = book.pages[s.page]
  let line = p.line(s.start)
  if line < 0 {
    return false
  }
  if topic {
    let i = p.section(s.start)
    if i < 0 {
      return true
    }
    return p.lines[i] >= s.start - n
  }
  let label = book.label(s)
  if label.is_empty() {
    return true
  }
  if label.has_suffix(":") || label.has_suffix("|") || label.has_suffix("–") {
    return false
  }
  line > 0 && p.lines[line - 1] >= s.start - n
}

///|
/// Certify a short exact hit inside a long unchanged passage. The marked
/// text is deliberately excluded from each unique lookup. Bounded work
/// prevents a repeated 1-character annotation from dominating the scan.
fn preserved_block(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  flags : Array[String],
) -> Bool {
  if !a.valid(x) ||
    !b.valid(y) ||
    x.end - x.start > 24 ||
    flags.is_empty() ||
    !flags.iter().all(f => f == "scope" || f == "short" || f == "many") ||
    a.quote(x) != b.quote(y) ||
    frame_changed(a, x, b, y) {
    return false
  }
  let p = a.pages[x.page].text
  let q = b.pages[y.page].text
  let mut l = 0
  let mut r = 0
  while l < 256 &&
        l < x.start &&
        l < y.start &&
        p[x.start - l - 1] == q[y.start - l - 1] {
    l += 1
  }
  while r < 256 &&
        x.end + r < p.length() &&
        y.end + r < q.length() &&
        p[x.end + r] == q[y.end + r] {
    r += 1
  }
  if l < 56 || r < 56 || l + r < 160 {
    return false
  }
  let first = p[x.start - l].to_int()
  let last = p[x.end + r - 1].to_int()
  if (first >= 56320 && first <= 57343) || (last >= 55296 && last <= 56319) {
    return false
  }
  if a.label(x) != b.label(y) &&
    !(inside_run(a, x, l, false) && inside_run(b, y, l, false)) {
    return false
  }
  if a.topic(x) != b.topic(y) &&
    !(inside_run(a, x, l, true) && inside_run(b, y, l, true)) {
    return false
  }
  let left = a.left(x, l)
  let right = a.right(x, r)
  present_once(a, left, x.page, x.start - l) &&
  present_once(a, right, x.page, x.end) &&
  present_once(b, left, y.page, y.start - l) &&
  present_once(b, right, y.page, y.end)
}
