///|
/// A mark may be only the noun of a sentence whose obligation changed. An
/// unchanged search hit is insufficient in that case. This is an orthogonal
/// veto on batching; it never extends the geometry of a user's annotation.
fn terminator(text : String, pos : Int32) -> Bool {
  let v = text[pos].to_int()
  if v == 46 {
    // Keep fractional numbers and version identifiers inside the window.
    if pos > 0 && pos + 1 < text.length() {
      let l = text[pos - 1].to_int()
      let r = text[pos + 1].to_int()
      if l >= 48 && l <= 57 && r >= 48 && r <= 57 {
        return false
      }
    }
    return true
  }
  v == 33 ||
  v == 63 ||
  v == 59 ||
  v == 12290 ||
  v == 65281 ||
  v == 65311 ||
  v == 65307
}

///|
/// Bounded offsets in the same coordinate system as the quote. Ignore
/// soft line breaks, stop at sentence boundaries, and never return a
/// UTF-16 surrogate fragment introduced by our own truncation.
pub fn Book::frame(self : Book, s : Span) -> Span? {
  if !self.valid(s) {
    return None
  }
  let p = self.pages[s.page].text
  let mut l = s.start
  let mut r = s.end
  while l > 0 && l > s.start - 56 && !terminator(p, l - 1) {
    l -= 1
  }
  if l < s.start && p[l].to_int() >= 56320 && p[l].to_int() < 57344 {
    l += 1
  }
  if !terminator(p, r - 1) {
    while r < p.length() && r < s.end + 56 {
      let stop = terminator(p, r)
      r += 1
      if stop {
        break
      }
    }
  }
  if r > s.end && p[r - 1].to_int() >= 55296 && p[r - 1].to_int() < 56320 {
    r -= 1
  }
  Some({ page: s.page, start: l, end: r, })
}

///|
fn frame_changed(a : Book, x : Span, b : Book, y : Span) -> Bool {
  guard a.frame(x) is Some(u) && b.frame(y) is Some(v) else { return true }
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  let l = cut(p.text, u.start, x.start)
  let r = cut(p.text, x.end, u.end)
  let t = cut(q.text, v.start, y.start)
  let z = cut(q.text, y.end, v.end)
  if l == t && r == z {
    return false
  }
  let (al, ar) = local_parts(p, x, u)
  let (bl, br) = local_parts(q, y, v)
  (l != t && (al != bl || qualifier_shift(l, t, true))) ||
  (r != z && (ar != br || qualifier_shift(r, z, false)))
}

///|
/// Ignore a change beyond an intact visual line when there is no closer
/// evidence. This keeps moving headers and unrelated tables out of the diff.
fn local_parts(p : Page, x : Span, frame : Span) -> (String, String) {
  let start_row = p.line(x.start)
  let next = p.line(x.end - 1) + 1
  let left = if start_row >= 0 { p.lines[start_row] } else { 0 }
  let right = if next < p.lines.length() {
    p.lines[next]
  } else {
    p.text.length()
  }
  (
    cut(p.text, left.max(frame.start), x.start),
    cut(p.text, x.end, right.min(frame.end)),
  )
}

///|
/// If an anchored rewrite consists only of adding a qualifier next to a
/// marked fragment, keep BOTH ranges for human choice. The top candidate
/// respects the original selection, the alternative includes the qualifier.
/// A general word extension ("need" -> "needs") remains a replacement.
fn edge_qualifier(
  a : Book,
  x : Span,
  b : Book,
  exact : Span,
  slot : Span,
) -> Bool {
  if slot.page != exact.page || slot.start > exact.start || slot.end < exact.end {
    return false
  }
  let p = a.pages[x.page]
  let line = p.line(x.start)
  if line < 0 || x.start == p.lines[line] || terminator(p.text, x.end - 1) {
    return false
  }
  let prefix = cut(b.pages[slot.page].text, slot.start, exact.start)
  let suffix = cut(b.pages[slot.page].text, exact.end, slot.end)
  (suffix == "" && qualifier(prefix)) || (prefix == "" && qualifier(suffix))
}

///|
fn qualifier(s : String) -> Bool {
  match s {
    "not"
    | "no"
    | "never"
    | "only"
    | "must"
    | "cannot"
    | "may"
    | "except"
    | "不"
    | "无"
    | "勿"
    | "禁止"
    | "不得"
    | "不能"
    | "必须"
    | "仅"
    | "仅限"
    | "无需"
    | "不可"
    | "未"
    | "不再" => true
    _ => false
  }
}

///|
/// A word such as "not" at the far end of a line must still be noticed
/// when the selected words begin on the next one.
fn qualifier_shift(a : String, b : String, preceding : Bool) -> Bool {
  if a == b {
    return false
  }
  for
    term in [
      "not", "never", "only", "must", "cannot", "except", "不", "无", "勿", "禁止",
      "不得", "不能", "必须", "仅限", "无需", "不可", "未", "不再",
    ] {
    if preceding {
      if a.has_suffix(term) != b.has_suffix(term) {
        return true
      }
    } else if a.has_prefix(term) != b.has_prefix(term) {
      return true
    }
  }
  false
}

///|
/// Reconstruction from two flanking anchors gives an edit interval. When a
/// phrase survives right at an edge, that interval is often wider than the
/// ink (e.g. the editor appended a dependent clause). Require an unambiguous
/// exact quote inside the interval and substantial new text. Never turn this
/// into a batch transfer. The PDF adapter also checks lexical boundaries.
fn retained_edge(b : Book, exact : Span, slot : Span) -> Bool {
  if exact.page != slot.page ||
    exact.start < slot.start ||
    exact.end > slot.end ||
    (exact.start != slot.start && exact.end != slot.end) ||
    exact.end - exact.start < 8 ||
    slot.end - slot.start - (exact.end - exact.start) < 8 {
    return false
  }
  let text = b.quote(slot)
  let q = b.quote(exact)
  guard text[:].find(q[:]) is Some(i) else { return false }
  i == exact.start - slot.start && text[i + 1:].find(q[:]) is None
}
