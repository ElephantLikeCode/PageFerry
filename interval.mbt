///|
/// A chapter can donate the old sentence, heading and first line of
/// explanation to another page. A local match then points to the copy.
/// Find unique lines further out in both directions. Only an ordered pair
/// in the same destination page can contradict a nearer text match.
priv struct Witness {
  dest : Span
  distance : Int32
}

///|
fn witnesses(
  a : Book,
  x : Span,
  b : Book,
  line : Int32,
  direction : Int32,
) -> Array[Witness] {
  let rows = a.pages[x.page]
  let out = []
  for d = 1; d <= 5; d = d + 1 {
    let i = line + d * direction
    if i < 0 || i >= rows.lines.length() {
      break
    }
    let text = rows.row(i)
    if text.length() < 10 || text.length() > 240 {
      continue
    }
    if a.occurrences(text, 2).length() != 1 {
      continue
    }
    let hits = b.occurrences(text, 2)
    if hits.length() != 1 {
      continue
    }
    let to = hits[0]
    let page = b.pages[to.page]
    let k = page.line(to.start)
    if k < 0 || page.lines[k] != to.start || page.row(k) != text {
      continue
    }
    out.push({ dest: to, distance: d, })
    if out.length() == 3 {
      break
    }
  }
  out
}

///|
/// Returns only right-side intervals for which both left and right
/// witnesses survive. Endpoints are line boundaries, not positions in
/// a similarity matrix. Neither page number nor quote text is an anchor.
fn outer_interval(a : Book, x : Span, b : Book) -> Span? {
  let s = a.pages[x.page]
  let line = s.line(x.start)
  if line <= 0 ||
    s.lines[line] != x.start ||
    x.end - x.start > 320 ||
    x.end - x.start < 4 {
    return None
  }
  let last = s.line(x.end - 1)
  if last >= s.lines.length() - 1 ||
    s.lines[last + 1] != x.end ||
    last - line > 2 {
    return None
  }
  let first = witnesses(a, x, b, line, -1)
  if first.is_empty() {
    return None
  }
  let second = witnesses(a, x, b, last, 1)
  let mut best = None
  let mut gap = 100
  for u in first {
    for v in second {
      let l = u.dest
      let r = v.dest
      if l.page != r.page || l.end > r.start || r.start - l.end > 1350 {
        continue
      }
      let from = s.lines[line - u.distance] + s.row(line - u.distance).length()
      let original = s.lines[last + v.distance] - from
      if original > 1350 || r.start - l.end > 3 * original + 180 {
        continue
      }
      let interval : Span = { page: l.page, start: l.end, end: r.start, }
      if u.distance + v.distance < gap {
        best = Some(interval)
        gap = u.distance + v.distance
      } else if u.distance + v.distance == gap && best != Some(interval) {
        return None
      }
    }
  }
  best
}

///|
/// Recover a whole sentence, allowing one long line to wrap onto up to
/// three lines. Exclude anything already present elsewhere in the source.
/// The result is a suggestion for human review, even with a unique match.
fn inside_proposals(
  a : Book,
  x : Span,
  b : Book,
  gap : Span,
) -> Array[Proposal] {
  let p = b.pages[gap.page]
  let q = a.quote(x)
  let n = q.length()
  let start = p.line(gap.start)
  let end = p.line(gap.end)
  let proposals = []
  if start < 0 || start >= end || end - start > 16 {
    return proposals
  }
  for i = start; i < end; i = i + 1 {
    for j = i + 1; j <= end && j <= i + 3; j = j + 1 {
      let y : Span = { page: gap.page, start: p.lines[i], end: p.lines[j], }
      let size = y.end - y.start
      if size > n * 2 + 6 {
        break
      }
      if size * 2 < n {
        continue
      }
      let t = b.quote(y)
      let sim = affinity(q, t)
      if sim < 55 || !a.occurrences(t, 1).is_empty() {
        continue
      }
      let c = context(a, x, b, y)
      let score = sim * 4 / 5 + c / 5 - (j - i - 1) * 2
      proposals.push({
        to: y,
        continuation: None,
        exact: false,
        text_score: sim,
        context_score: c,
        score,
        evidence: "interval",
      })
    }
  }
  proposals.sort_by((a, b) => b.score.compare(a.score))
  proposals
}

///|
fn check_interval(a : Book, x : Span, b : Book, result : Verdict) -> Verdict {
  guard a.valid(x) && outer_interval(a, x, b) is Some(gap) else {
    return result
  }
  let matches = a.quote(x)
  let text = cut(b.pages[gap.page].text, gap.start, gap.end)
  if text[:].find(matches[:]) is Some(_) {
    return result
  }
  let mut displaced = false
  for choice in result.choices {
    if choice.exact {
      displaced = true
    }
  }
  // A two-sided direct rewrite is already stronger than a distant pair,
  // unless the exact copy or proposed rewrite lives outside this interval.
  if !result.choices.is_empty() {
    let top = result.choices[0]
    if !top.exact &&
      top.to.page == gap.page &&
      top.to.start >= gap.start &&
      top.to.end <= gap.end {
      return result
    }
  }
  let edits = inside_proposals(a, x, b, gap)
  if !displaced && edits.is_empty() {
    return result
  }
  let choices = []
  let risks = result.risks.copy()
  let reason = if edits.is_empty() { "outside" } else { "interval" }
  add_flag(risks, reason)
  if !edits.is_empty() {
    add_unique(choices, edits[0])
  }
  for item in result.choices {
    add_unique(choices, item)
  }
  for item in edits {
    if edits[0].score - item.score <= 6 {
      add_unique(choices, item)
    }
  }
  {
    status: if edits.is_empty() {
      "review"
    } else {
      "changed"
    },
    reason,
    choices,
    risks,
  }
}

///|
/// Reveal the two actual destination lines that justify a displaced-quote
/// decision. No confidence percentage is inferred from a ranking score.
pub fn boundary_evidence(a : Book, x : Span, b : Book) -> Array[Span] {
  guard a.valid(x) && outer_interval(a, x, b) is Some(gap) else { return [] }
  let p = b.pages[gap.page]
  let l = p.line(gap.start) - 1
  let r = p.line(gap.end)
  if l < 0 || r < 0 || r >= p.lines.length() {
    return []
  }
  let first : Span = { page: gap.page, start: p.lines[l], end: gap.start, }
  let second : Span = {
    page: gap.page,
    start: gap.end,
    end: p.lines[r] + p.row(r).length(),
  }
  if !b.valid(first) || !b.valid(second) {
    return []
  }
  [first, second]
}
