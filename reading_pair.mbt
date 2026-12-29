///|
/// A unique quotation can be a reprint on a completely different page.
/// If there is plenty of room on both sides but *neither* side keeps
/// even a short independent piece of the original text, ask the reader.
/// Never invent the missing replacement or change the proposed target.
fn island_quote(a : Book, x : Span, b : Book, y : Span) -> Bool {
  if x.end - x.start < 40 || a.quote(x) != b.quote(y) {
    return false
  }
  let n = 12
  let p = a.pages[x.page].text
  let q = b.pages[y.page].text
  if x.start < n ||
    y.start < n ||
    x.end + n > p.length() ||
    y.end + n > q.length() {
    return false
  }
  a.left(x, n) != b.left(y, n) && a.right(x, n) != b.right(y, n)
}

///|
/// A passage with independent text on both sides can certify a hit
/// in a reflowed paragraph. The quotation is excluded from both keys.
/// Do not use the marginalia or the contents of any other annotation.
/// Keep the result provisional. It still needs original PDF text, role
/// checks, geometry, reversibility and competition between annotations.
fn reading_pair(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  flags : Array[String],
) -> Bool {
  let n = x.end - x.start
  if n < 1 ||
    n > 1024 ||
    !a.valid(x) ||
    !b.valid(y) ||
    flags.is_empty() ||
    !flags
    .iter()
    .all(f => f == "scope" || f == "many" || f == "short" || f == "weak") ||
    a.quote(x) != b.quote(y) ||
    frame_changed(a, x, b, y) {
    return false
  }
  let p = a.pages[x.page].text
  let q = b.pages[y.page].text
  let mut l = 0
  let mut r = 0
  while l < 384 &&
        l < x.start &&
        l < y.start &&
        p[x.start - l - 1] == q[y.start - l - 1] {
    l += 1
  }
  while r < 384 &&
        x.end + r < p.length() &&
        y.end + r < q.length() &&
        p[x.end + r] == q[y.end + r] {
    r += 1
  }
  if l < 18 || r < 18 || l + r < 84 || n + l + r < 150 {
    return false
  }
  // Both a label belonging to a field and a changed standalone heading
  // may describe another use of the very same paragraph.
  if a.label(x) != b.label(y) &&
    (!inside_run(a, x, l, false) || !inside_run(b, y, l, false)) {
    return false
  }
  if chapter_conflict(a, x, b, y) &&
    (!inside_run(a, x, l, true) || !inside_run(b, y, l, true)) {
    return false
  }
  let first = p[x.start - l].to_int()
  let last = p[x.end + r - 1].to_int()
  if (first >= 56320 && first <= 57343) || (last >= 55296 && last <= 56319) {
    return false
  }
  let left = a.left(x, l)
  let right = a.right(x, r)
  if left == right {
    return false
  }
  present_once(a, left, x.page, x.start - l) &&
  present_once(b, left, y.page, y.start - l) &&
  present_once(a, right, x.page, x.end) &&
  present_once(b, right, y.page, y.end)
}
