///|
/// Certify an exact, already ranked short selection without using that
/// substring as the key. Each disjoint flank has to identify the same
/// single gap in both documents, even if the mark occurred >120 times.
/// Never rescue an edit, a rival claim, a tie, or a changed label.
fn bracketed(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  flags : Array[String],
) -> Bool {
  let n = 44
  if x.end - x.start > 8 ||
    flags.is_empty() ||
    !flags.iter().all(f => f == "many" || f == "short") ||
    x.start < n ||
    y.start < n ||
    !a.valid(x) ||
    !b.valid(y) ||
    x.end + n > a.pages[x.page].text.length() ||
    y.end + n > b.pages[y.page].text.length() ||
    a.quote(x) != b.quote(y) ||
    a.label(x) != b.label(y) ||
    a.topic(x) != b.topic(y) ||
    frame_changed(a, x, b, y) {
    return false
  }
  let l = a.left(x, n)
  let r = a.right(x, n)
  // Do not split a surrogate pair at either edge of a witness.
  let c = l[0].to_int()
  let d = r[n - 1].to_int()
  !(c >= 56320 && c <= 57343) &&
  !(d >= 55296 && d <= 56319) &&
  l == b.left(y, n) &&
  r == b.right(y, n) &&
  present_once(a, l, x.page, x.start - n) &&
  present_once(b, l, y.page, y.start - n) &&
  present_once(a, r, x.page, x.end) &&
  present_once(b, r, y.page, y.end)
}
