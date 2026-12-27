///|
/// A repeated fragment can survive while a nearby amount, deadline or
/// obligation changes. Exact copies in other records then score better.
/// Only resolve the *choice* if a unique page heading and a unique row
/// on either side point to the same single occurrence. This is never
/// evidence that the reader's comment still applies to the new clause.
fn revised_field(a : Book, x : Span, b : Book, result : Verdict) -> Verdict {
  if result.status != "review" ||
    !result.risks.contains("tie") ||
    !result.risks
    .iter()
    .all(f => {
      f == "tie" ||
      f == "claimed" ||
      f == "many" ||
      f == "weak" ||
      f == "scope" ||
      f == "short"
    }) ||
    x.end - x.start < 3 ||
    x.end - x.start > 160 {
    return result
  }
  let p = a.pages[x.page]
  let i = p.line(x.start)
  if i < 2 || i + 1 >= p.lines.length() || x.end > p.lines[i + 1] {
    return result
  }
  let heading = p.row(0)
  if heading.length() < 12 ||
    heading.length() > 96 ||
    !present_once(a, heading, x.page, 0) {
    return result
  }
  let row : Span = { page: x.page, start: p.lines[i], end: p.lines[i + 1], }
  if row == x {
    return result
  }
  guard outer_interval(a, row, b) is Some(gap) else { return result }
  let z = b.pages[gap.page]
  if z.lines.length() < 4 ||
    gap.start <= z.lines[1] ||
    z.row(0) != heading ||
    !present_once(b, heading, gap.page, 0) {
    return result
  }
  // Do not count a title or a short section name as a second witness.
  let left = z.line(gap.start) - 1
  let right = z.line(gap.end)
  if left < 1 || z.row(left).length() < 18 || z.row(right).length() < 18 {
    return result
  }
  let marked = a.quote(x)
  guard only_field(p, marked) == Some(x.start) &&
    only_field(z, marked) is Some(start) else {
    return result
  }
  let y : Span = { page: gap.page, start, end: start + marked.length(), }
  if y.start < gap.start ||
    y.end > gap.end ||
    !frame_changed(a, x, b, y) ||
    chapter_conflict(a, x, b, y) {
    return result
  }
  let c = context(a, x, b, y)
  let choices = []
  add_unique(choices, {
    to: y,
    continuation: None,
    exact: true,
    text_score: 100,
    context_score: c,
    score: c,
    evidence: "field",
  })
  for option in result.choices {
    add_unique(choices, option)
  }
  { status: "review", reason: "surrounding", choices, risks: ["surrounding"], }
}

///|
fn only_field(p : Page, q : String) -> Int32? {
  guard p.text[:].find(q[:]) is Some(i) else { return None }
  if p.text[i + 1:].find(q[:]) is Some(_) {
    None
  } else {
    Some(i)
  }
}
