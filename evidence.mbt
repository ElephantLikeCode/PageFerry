///|
/// Evidence for an exact match that the short-quote scan by itself could
/// not settle. This never proposes a destination or authorizes an edit.
fn present_once(book : Book, key : String, page : Int32, start : Int32) -> Bool {
  let hits = book.occurrences(key, 2)
  hits.length() == 1 && hits[0].page == page && hits[0].start == start
}

///|
fn digits_only(value : String) -> Bool {
  if value.is_empty() || value.length() > 5 {
    return false
  }
  for i = 0; i < value.length(); i = i + 1 {
    let c = value[i].to_int()
    if c < 48 || c > 57 {
      return false
    }
  }
  true
}

///|
/// Test only a standalone final row, ever. No stripping e.g. "limit 80",
/// a code in a heading, a range, or any digit inside a paragraph. Require
/// several distinct such rows in this book, not an isolated exception.
fn has_folios(book : Book) -> Bool {
  let seen : Array[String] = []
  for p in book.pages {
    if p.lines.length() < 6 {
      continue
    }
    let v = p.row(p.lines.length() - 1)
    if digits_only(v) && !seen.contains(v) {
      seen.push(v)
      if seen.length() == 4 {
        return true
      }
    }
  }
  false
}

///|
/// A whole page can be rewrapped. Keep the first title, and require a
/// single body in BOTH books even when a duplicate has another folio.
fn page_body(a : Book, x : Span, b : Book, y : Span) -> String? {
  if x.start != y.start || x.end != y.end {
    return None
  }
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  if p.lines.length() < 6 ||
    q.lines.length() < 6 ||
    p.text.length() < 210 ||
    p.row(0).length() < 6 ||
    p.row(0) != q.row(0) {
    return None
  }
  let i = p.lines.length() - 1
  let j = q.lines.length() - 1
  let folio = digits_only(p.row(i)) &&
    digits_only(q.row(j)) &&
    p.lines[i] == q.lines[j] &&
    p.lines[i] - x.end >= 88 &&
    p.line(x.end - 1) + 2 < i &&
    q.line(y.end - 1) + 2 < j
  let n = if folio { p.lines[i] } else { p.text.length() }
  if n < 200 ||
    n > 18000 ||
    n > q.text.length() ||
    (!folio && n != q.text.length()) ||
    p.text[:n] != q.text[:n] {
    return None
  }
  if p.text != q.text && !(folio && has_folios(a) && has_folios(b)) {
    return None
  }
  let key = cut(p.text, 0, n)
  if !present_once(a, key, x.page, 0) || !present_once(b, key, y.page, 0) {
    return None
  }
  if p.text == q.text {
    Some("reflow")
  } else {
    Some("folio")
  }
}

///|
/// A reused or tiny phrase needs unambiguous context on both sides. Even a
/// long common boilerplate chunk alone is insufficient. Match both exact
/// anchors independently in both books, or corroborate their unique union
/// with an exact, independently distinctive page title on both sides.
fn two_anchors(a : Book, x : Span, b : Book, y : Span) -> Bool {
  let n = 88
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  if x.start < n ||
    y.start < n ||
    x.end + n > p.text.length() ||
    y.end + n > q.text.length() ||
    p.lines.length() < 4 ||
    q.lines.length() < 4 ||
    p.text[x.start - n:x.end + n] != q.text[y.start - n:y.end + n] ||
    a.label(x) != b.label(y) ||
    a.topic(x) != b.topic(y) {
    return false
  }
  let l = a.left(x, n)
  let r = a.right(x, n)
  if present_once(a, l, x.page, x.start - n) &&
    present_once(b, l, y.page, y.start - n) &&
    present_once(a, r, x.page, x.end) &&
    present_once(b, r, y.page, y.end) {
    return true
  }
  let title = p.row(0)
  if title.length() < 14 ||
    title.length() > 72 ||
    title != q.row(0) ||
    !present_once(a, title, x.page, 0) ||
    !present_once(b, title, y.page, 0) {
    return false
  }
  let block = cut(p.text, x.start - n, x.end + n)
  present_once(a, block, x.page, x.start - n) &&
  present_once(b, block, y.page, y.start - n)
}

///|
fn corroborate(
  a : Book,
  x : Span,
  b : Book,
  y : Span,
  flags : Array[String],
) -> String? {
  if bracketed(a, x, b, y, flags) {
    return Some("bracket")
  }
  // Identical full text needs the page and line-layout checks below.
  if a.pages[x.page].text != b.pages[y.page].text &&
    context_run(a, x, b, y, flags) {
    return Some("run")
  }
  // Even a single glyph can be verified on an unchanged, unique page.
  // Refuse this shortcut when the page contents also occur as a subrange.
  if x.end - x.start == 1 &&
    !flags.is_empty() &&
    flags.iter().all(f => f == "short" || f == "many") &&
    same_sheet(a, x, b, y) {
    let page = a.pages[x.page].text
    if present_once(a, page, x.page, 0) && present_once(b, page, y.page, 0) {
      return Some("sheet")
    }
  }
  if x.end - x.start < 2 ||
    flags.is_empty() ||
    !flags
    .iter()
    .all(f => {
      f == "many" ||
      f == "short" ||
      f == "claimed" ||
      f == "tie" ||
      f == "scope" ||
      f == "weak" ||
      f == "surrounding"
    }) {
    return None
  }
  if same_sheet(a, x, b, y) {
    return Some("sheet")
  }
  if page_body(a, x, b, y) is Some(reason) {
    return Some(reason)
  }
  if !flags.contains("scope") &&
    !frame_changed(a, x, b, y) &&
    two_anchors(a, x, b, y) {
    return Some("passage")
  }
  if flags.length() == 1 &&
    (flags[0] == "scope" || flags[0] == "weak" || flags[0] == "surrounding") {
    return outline_evidence(a, x, b, y)
  }
  None
}

///|
/// A page title can separate two otherwise identical forms. Require the
/// *entire* 64-glyph context on either side of the mark as one exact,
/// uniquely located block in both books, and a second, unique title.
/// Looking up this block independently also recovers ties outside the
/// saturated list of 120 quotes. Do not trust a title by itself.
fn titled_window(a : Book, x : Span, b : Book) -> Span? {
  let n = 64
  let p = a.pages[x.page]
  if x.start < n ||
    x.end + n > p.text.length() ||
    p.lines.length() < 6 ||
    x.end - x.start < 2 ||
    x.end - x.start > 512 {
    return None
  }
  let title = p.row(0)
  if title.length() < 14 ||
    title.length() > 72 ||
    !present_once(a, title, x.page, 0) {
    return None
  }
  let block = cut(p.text, x.start - n, x.end + n)
  let ys = b.occurrences(block, 2)
  if ys.length() != 1 || !present_once(a, block, x.page, x.start - n) {
    return None
  }
  let z = ys[0]
  let q = b.pages[z.page]
  if q.lines.length() < 6 ||
    q.row(0) != title ||
    !present_once(b, title, z.page, 0) {
    return None
  }
  let y : Span = { page: z.page, start: z.start + n, end: z.end - n, }
  if a.label(x) != b.label(y) ||
    a.topic(x) != b.topic(y) ||
    frame_changed(a, x, b, y) {
    return None
  }
  Some(y)
}
