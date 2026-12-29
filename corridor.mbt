///|
/// Return a provisional witness only. PDF extraction can join a section
/// number to a running title or erase whitespace. The PDF adapter must
/// also verify original glyphs, spaces and printed ownership in BOTH files.
/// The library-only API keeps returning review until then.
fn paired_neighborhood(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  flags : Array[String],
) -> String? {
  if !a.valid(x) ||
    !b.valid(y) ||
    x.end - x.start > 64 ||
    flags.is_empty() ||
    !flags
    .iter()
    .all(f => f == "many" || f == "scope" || f == "short" || f == "weak") ||
    a.quote(x) != b.quote(y) ||
    frame_changed(a, x, b, y) {
    return None
  }
  let p = a.pages[x.page].text
  let q = b.pages[y.page].text
  let mut l = 0
  let mut r = 0
  while l < 480 &&
        l < x.start &&
        l < y.start &&
        p[x.start - l - 1] == q[y.start - l - 1] {
    l += 1
  }
  while r < 480 &&
        x.end + r < p.length() &&
        y.end + r < q.length() &&
        p[x.end + r] == q[y.end + r] {
    r += 1
  }
  if l < 24 || r < 24 || l + r < 88 {
    return None
  }
  let first = p[x.start - l].to_int()
  let last = p[x.end + r - 1].to_int()
  if (first >= 56320 && first <= 57343) || (last >= 55296 && last <= 56319) {
    return None
  }
  // A different key in a form or a changed table label wins over any
  // distant association. Only line wrapping INSIDE the verified text
  // can change our local label.
  if a.label(x) != b.label(y) &&
    !(inside_run(a, x, l, false) && inside_run(b, y, l, false)) {
    return None
  }
  let left = a.left(x, l)
  let right = a.right(x, r)
  if !present_once(a, left, x.page, x.start - l) ||
    !present_once(b, left, y.page, y.start - l) ||
    !present_once(a, right, x.page, x.end) ||
    !present_once(b, right, y.page, y.end) {
    return None
  }
  let same = a.topic(x) == b.topic(y)
  let enclosed = inside_run(a, x, l, true) && inside_run(b, y, l, true)
  if same || enclosed {
    return Some("context_pair")
  }
  // The nearest caption has changed. The PDF layer may still find an
  // independent, unique section through both printed tables of contents.
  Some("contents_pair")
}
