///|
/// A table, a float, or a footnote can intervene between two halves of
/// a passage. Only offer this additional lead after ordinary one-page and
/// consecutive-page search failed. Never skip words silently on an export.
fn across_insert(a : Book, x : Span, b : Book) -> Array[Proposal] {
  let out : Array[Proposal] = []
  let q = a.quote(x)
  let n = q.length()
  if n < 36 || n > 1400 || b.pages.length() < 2 {
    return out
  }
  let k = 11
  let origins = distinct_edge(b, q, k, true)
  if origins.length() != 1 {
    return out
  }
  let stops = distinct_edge(b, q, k, false)
  if stops.length() != 1 || origins[0].page + 1 != stops[0].page {
    return out
  }
  let p = origins[0].page
  let u = b.pages[p]
  let v = b.pages[p + 1]
  let begin = origins[0].start
  let finish = stops[0].end
  // Bound both the line enumeration and the cost of comparing changed
  // parts. A long unrelated chapter cannot be swallowed by a short quote.
  let mut left = k
  while left < n &&
        begin + left < u.text.length() &&
        u.text[begin + left] == q[left] {
    left += 1
  }
  let mut right = k
  while right < n &&
        right < finish &&
        v.text[finish - 1 - right] == q[n - 1 - right] {
    right += 1
  }
  let slack = (n / 7).min(32)
  // The band limits *where* a small edit can occur. The allowance
  // for the number of edited characters stays smaller than the band.
  let band = (n / 2).min(72)
  if left + right < n - band ||
    left + right > n + slack ||
    left == n ||
    right == n {
    return out
  }
  let right_edges = [u.text.length()]
  let left_edges = [0]
  for i in u.lines {
    if i - begin >= k &&
      (i - begin - left).abs() <= band &&
      !right_edges.contains(i) {
      right_edges.push(i)
    }
  }
  for j in v.lines {
    if finish - j >= k &&
      (finish - j - right).abs() <= band &&
      !left_edges.contains(j) {
      left_edges.push(j)
    }
  }
  if left_edges.length() > 10 || right_edges.length() > 10 {
    return out
  }
  let mut best = -1
  let mut tie = false
  let mut first = 0
  let mut last = 0
  for end in right_edges {
    if end < begin + k ||
      (end - begin - left).abs() > band ||
      u.text.length() - end > 4096 {
      continue
    }
    // An inserted paragraph can end in the middle of a typeset line.
    // Require an exact bridge from the old break plus the already
    // unique suffix. Only search within the allowed length difference.
    let candidates = left_edges.copy()
    let consumed = end - begin
    if consumed <= left && consumed + k <= n {
      let low = (finish - (n - consumed) - slack).max(0)
      let high = (finish - (n - consumed) + slack).min(finish - k)
      for offset = low; offset <= high; offset = offset + 1 {
        if v.text[offset:offset + k] == q[consumed:consumed + k] &&
          !candidates.contains(offset) {
          candidates.push(offset)
          if candidates.length() > 16 {
            return out
          }
        }
      }
    }
    for start in candidates {
      if finish < start + k ||
        (finish - start - right).abs() > band ||
        start > 4096 ||
        (end == u.text.length() && start == 0) {
        continue
      }
      let h = end - begin
      let t = finish - start
      if (h + t - n).abs() > slack || h.min(left) + t.min(right) < n - band {
        continue
      }
      // Equal ends are stripped before LCS. Use the unrounded edit
      // cost for tie detection even when the quotation is very long.
      let f = h.min(left)
      let g = t.min(right).min(n - f)
      let subject = cut(q, f, n - g)
      let candidate = cut(u.text, begin + f, end) +
        cut(v.text, start, finish - g)
      let cost = seam_cost(subject, candidate)
      if cost > slack {
        continue
      }
      let score = n - cost
      if score > best {
        tie = false
        best = score
        first = end
        last = start
      } else if score == best {
        tie = true
      }
    }
  }
  if best < 0 || tie {
    return out
  }
  let head : Span = { page: p, start: begin, end: first, }
  let tail : Span = { page: p + 1, start: last, end: finish, }
  let support = (
      flank(a.left(x, 38), b.left(head, 38), true) +
      flank(a.right(x, 38), b.right(tail, 38), false)
    ) /
    2
  out.push({
    to: head,
    continuation: Some(tail),
    exact: best == n,
    text_score: 100 * best / n,
    context_score: support,
    score: support,
    evidence: "inset",
  })
  out
}

///|
/// Extend repeated beginnings and endings independently. The first
/// unambiguous edge can be right before a revision. A unique match on
/// the other side of a page break does not resolve a repeated edge.
fn distinct_edge(b : Book, q : String, k : Int32, first : Bool) -> Array[Span] {
  let n = q.length()
  let mut lo = k
  let mut hi = (n / 2).min(88)
  while lo <= hi {
    let mid = if lo == k { lo } else { (lo + hi) / 2 }
    let piece = if first { cut(q, 0, mid) } else { cut(q, n - mid, n) }
    let hits = b.occurrences(piece, 2)
    if hits.length() == 1 {
      return hits
    }
    if hits.is_empty() {
      hi = mid - 1
    } else {
      lo = mid + 1
    }
  }
  []
}

///|
/// Insertion/deletion distance on a tiny unmatched middle, not the book.
fn seam_cost(a : String, b : String) -> Int32 {
  let row = Array::makei(b.length() + 1, i => i)
  for i = 0; i < a.length(); i = i + 1 {
    let mut previous = i
    row[0] = i + 1
    for j = 1; j <= b.length(); j = j + 1 {
      let prior = row[j]
      row[j] = if a[i] == b[j - 1] {
        previous
      } else {
        prior.min(row[j - 1]) + 1
      }
      previous = prior
    }
  }
  row[b.length()]
}
