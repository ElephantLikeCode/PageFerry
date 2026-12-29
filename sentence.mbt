///|
/// A label can look different when the same paragraph breaks on a
/// different line. Never waive a chapter conflict, an altered clause, or
/// a number in a short rule on the strength of a matching sentence alone.
fn paragraph_wrap(a : Book, x : Span, b : Book, base : Verdict) -> Bool {
  if base.reason != "scope" ||
    base.choices.length() != 1 ||
    base.risks.length() != 1 ||
    !base.choices[0].exact ||
    x.end - x.start < 48 ||
    x.end - x.start > 420 {
    return false
  }
  let y = base.choices[0].to
  let p = a.pages[x.page]
  let q = b.pages[y.page]
  let n = 36
  if x.start < n ||
    y.start < n ||
    x.end + n > p.text.length() ||
    y.end + n > q.text.length() ||
    !terminator(p.text, x.start - 1) ||
    !terminator(p.text, x.end - 1) ||
    chapter_conflict(a, x, b, y) ||
    frame_changed(a, x, b, y) {
    return false
  }
  let l = a.left(x, n)
  let r = a.right(x, n)
  l == b.left(y, n) &&
  r == b.right(y, n) &&
  present_once(a, l, x.page, x.start - n) &&
  present_once(b, l, y.page, y.start - n) &&
  present_once(a, r, x.page, x.end) &&
  present_once(b, r, y.page, y.end) &&
  present_once(a, a.quote(x), x.page, x.start)
}

///|
/// Use complete sentence boundaries for edits that can span several
/// lines. A change is only a review suggestion. No position in the book or
/// comment text is used to break a tie.
fn sentence_ranges(a : Book, x : Span, b : Book) -> Array[Proposal] {
  let out : Array[Proposal] = []
  let q = a.quote(x)
  let n = q.length()
  if n < 30 || n > 420 || !terminator(q, n - 1) {
    return out
  }
  let first = a.pages[x.page]
  let after_boundary = x.start == 0 || terminator(first.text, x.start - 1)
  let left = a.left(x, 22)
  let right = a.right(x, 22)
  let seeds : Array[Span] = []
  let k = if n >= 76 { 9 } else { 6 }
  for j in 0..<13 {
    let pos = (n - k) * j / 12
    let hits = b.occurrences(cut(q, pos, pos + k), 5)
    if hits.length() >= 5 {
      continue
    }
    for h in hits {
      if !seeds.contains(h) {
        seeds.push(h)
      }
    }
  }
  for key in [left, right] {
    if key.length() < 18 {
      continue
    }
    let hits = b.occurrences(key, 2)
    if hits.length() == 1 {
      let u = hits[0]
      let t = if key == left { u.end } else { u.start - 1 }
      if t >= 0 && t < b.pages[u.page].text.length() {
        seeds.push({ page: u.page, start: t, end: t + 1, })
      }
    }
  }
  let seen : Array[Span] = []
  for hit in seeds {
    let t = b.pages[hit.page].text
    let mut j = hit.start
    let lo = (hit.start - n * 2).max(0)
    let hi = (hit.start + n * 2).min(t.length())
    let starts : Array[Int32] = []
    while j > lo && starts.length() < 3 {
      if terminator(t, j - 1) {
        starts.push(j)
      }
      j -= 1
    }
    if j == 0 {
      starts.push(0)
    }
    if !after_boundary {
      let r = b.pages[hit.page].line(hit.start)
      if r >= 0 {
        let origin = b.pages[hit.page].lines[r]
        if !starts.contains(origin) {
          starts.push(origin)
        }
      }
    }
    if hit.start + 12 <= t.length() &&
      t[hit.start:hit.start + 12] == q[:12] &&
      !starts.contains(hit.start) {
      starts.push(hit.start)
    }
    let mut count = 0
    let mut end = hit.end
    while end <= hi && count < 3 {
      if !terminator(t, end - 1) {
        end += 1
        continue
      }
      count += 1
      for start in starts {
        let length = end - start
        if length * 10 < n * 4 || length > n * 18 / 10 + 12 || length > 610 {
          continue
        }
        let y : Span = { page: hit.page, start, end, }
        if seen.contains(y) {
          continue
        }
        seen.push(y)
        let other = b.quote(y)
        let sim = affinity(q, other)
        if sim < 56 || q == other {
          continue
        }
        let c = context(a, x, b, y)
        let l = left.length() >= 18 && b.left(y, left.length()) == left
        let r = right.length() >= 18 && b.right(y, right.length()) == right
        if (sim < 77 && c < 54) || (sim < 66 && c < 68 && !l && !r) {
          continue
        }
        if c < 28 && sim < 93 {
          continue
        }
        let mut owned = false
        for owner in a.occurrences(other, 3) {
          if owner != x && context(b, y, a, owner) >= c {
            owned = true
            break
          }
        }
        if owned || (chapter_conflict(a, x, b, y) && sim < 86 && !l && !r) {
          continue
        }
        let score = sim * 7 / 10 +
          c * 3 / 10 +
          (if l { 6 } else { 0 }) +
          (if r { 6 } else { 0 }) +
          (if after_boundary && (start == 0 || terminator(t, start - 1)) {
            4
          } else {
            0
          })
        out.push({
          to: y,
          continuation: None,
          exact: false,
          text_score: sim,
          context_score: c,
          score,
          evidence: "sentence",
        })
      }
      if seen.length() > 96 {
        break
      }
      end += 1
    }
    if seen.length() > 96 {
      break
    }
  }
  out.sort_by((l, r) => r.score.compare(l.score))
  out
}

///|
fn follow_sentence(a : Book, x : Span, b : Book, base : Verdict) -> Verdict {
  if paragraph_wrap(a, x, b, base) {
    return {
      status: "same",
      reason: "wrap_context",
      choices: base.choices,
      risks: [],
    }
  }
  if base.reason != "no_hit" &&
    base.reason != "similar" &&
    base.reason != "slot" {
    return base
  }
  let alts = sentence_ranges(a, x, b)
  if alts.is_empty() {
    return base
  }
  let top = alts[0]
  if top.score < 70 ||
    (alts.length() > 1 && top.score - alts[1].score < 3 && top.text_score < 90) {
    return base
  }
  if !base.choices.is_empty() {
    let existing = base.choices[0]
    if existing.exact || existing.to == top.to {
      return base
    }
    let margin = if base.reason == "slot" { 6 } else { 2 }
    if top.text_score < existing.text_score + margin ||
      top.context_score + 22 < existing.context_score {
      return base
    }
  }
  let choices = [top]
  for candidate in base.choices {
    add_unique(choices, candidate)
  }
  let risks = base.risks.copy()
  add_flag(risks, "revision")
  { status: "changed", reason: "sentence", risks, choices, }
}
