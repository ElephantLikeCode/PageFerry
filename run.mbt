///|
/// An edition can revise text on just one side of a short annotation.
/// Instead of weakening the quote test, grow the unchanged run in each
/// direction independently. Require two disjoint unique keys excluding
/// the marked text, a stable local sentence and no competing explanation.
fn context_run(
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
    !flags.iter().all(f => f == "short" || f == "many") ||
    a.quote(x) != b.quote(y) ||
    chapter_conflict(a, x, b, y) ||
    scope_changed(a, x, b, y) ||
    frame_changed(a, x, b, y) {
    return false
  }
  let p = a.pages[x.page].text
  let q = b.pages[y.page].text
  let mut l = 0
  let mut r = 0
  while l < 96 &&
        l < x.start &&
        l < y.start &&
        p[x.start - 1 - l] == q[y.start - 1 - l] {
    l += 1
  }
  while r < 96 &&
        x.end + r < p.length() &&
        y.end + r < q.length() &&
        p[x.end + r] == q[y.end + r] {
    r += 1
  }
  if l < 18 || r < 18 || l + r < 64 {
    return false
  }
  let first = p[x.start - l].to_int()
  let last = p[x.end + r - 1].to_int()
  if (first >= 56320 && first <= 57343) || (last >= 55296 && last <= 56319) {
    return false
  }
  // A different topic or inline label can describe another use of the
  // same measurements. Permit only a wrap of the same immediately
  // preceding words on both sides, not a new caption, key or unit.
  if a.topic(x) != b.topic(y) {
    return false
  }
  if a.label(x) != b.label(y) {
    let u = a.pages[x.page]
    let v = b.pages[y.page]
    let i = u.line(x.start)
    let j = v.line(y.start)
    if i <= 0 ||
      j <= 0 ||
      x.start - u.lines[i - 1] > l ||
      y.start - v.lines[j - 1] > l ||
      a.label(x).has_suffix(":") ||
      b.label(y).has_suffix(":") {
      return false
    }
  }
  let pre = a.left(x, l)
  let post = a.right(x, r)
  present_once(a, pre, x.page, x.start - l) &&
  present_once(b, pre, y.page, y.start - l) &&
  present_once(a, post, x.page, x.end) &&
  present_once(b, post, y.page, y.end)
}
