///|
/// Candidates in otherwise rewritten sections. Use clipped lexical seeds to
/// avoid quadratic comparison against every line in a book.
fn alternatives(a : Book, x : Span, b : Book, focus : Span?) -> Array[Proposal] {
  let p = a.pages[x.page]
  let q = a.quote(x)
  let out : Array[Proposal] = []
  let n = q.length()
  if n < 4 || n > 320 || p.line(x.start) < 0 {
    return out
  }
  let line = p.line(x.start)
  let whole = p.lines[line] == x.start && p.row(line).length() == n
  let src_label = a.label(x)
  let seed = if n >= 36 { 7 } else if n >= 15 { 4 } else { 2 }
  let seen : Array[Span] = []
  for index in [0, n - seed, (n - seed) / 2, (n - seed) / 4, 3 * (n - seed) / 4] {
    let token = cut(q, index, index + seed)
    let matches = b.occurrences(token, 100)
    for hit in matches {
      let page = b.pages[hit.page]
      let row = page.line(hit.start)
      if row < 0 {
        continue
      }
      let l = page.lines[row]
      let r = if row + 1 < page.lines.length() {
        page.lines[row + 1]
      } else {
        page.text.length()
      }
      let mut s = l
      let mut e = r
      if !whole {
        let margin = (n / 2).min(28) + 6
        s = if x.start == p.lines[line] {
          l
        } else {
          (hit.start - index).max(l)
        }
        e = if x.end == p.lines[line] + p.row(line).length() {
          r
        } else {
          (s + n).min(r)
        }
        let before = a.left(x, 6)
        let after = a.right(x, 6)
        if before.length() == 6 {
          let lo = (s - margin - 6).max(l)
          let window = cut(page.text, lo, hit.start)
          if window[:].find(before[:]) is Some(at) {
            s = lo + at + 6
          }
        }
        if after.length() == 6 {
          let window = cut(page.text, hit.end, (e + margin + 6).min(r))
          if window[:].find(after[:]) is Some(at) {
            e = hit.end + at
          }
        }
      }
      let y : Span = { page: hit.page, start: s, end: e, }
      if e - s < n * 5 / 10 || e - s > n * 17 / 10 + 4 || seen.contains(y) {
        continue
      }
      seen.push(y)
      let phrase = b.quote(y)
      if q == phrase {
        continue
      }
      let sim = affinity(q, phrase)
      if sim < 59 {
        continue
      }
      let label = b.label(y)
      let same = label != "" && label == src_label
      let run = shared_run(src_label, label)
      let nearby = match focus {
        Some(z) => z.page == y.page
        None => false
      }
      let c = context(a, x, b, y)
      // A short heading contained inside a longer quote is not an
      // independent revision without corroborating surrounding text.
      if focus is Some(_) &&
        c < 52 &&
        3 * phrase.length() < 2 * n &&
        q[:].find(phrase[:]) is Some(_) {
        continue
      }
      // A near-copy already belonging to another source passage is not
      // evidence of a revision. Preserve a destination supported by both
      // matching labels. Otherwise require the original neighborhood.
      let owners = a.occurrences(phrase, 4)
      if !nearby && !same && !owners.is_empty() {
        continue
      }
      let mut reserved = false
      for owner in owners {
        if owner != x &&
          (a.label(owner) == label || context(b, y, a, owner) >= c) {
          reserved = true
          break
        }
      }
      if reserved {
        continue
      }
      if !nearby && !same && focus is Some(_) && (run < 9 || sim < 90 || c < 82) {
        continue
      }
      if !nearby && !same && c < 40 && run < 7 {
        continue
      }
      if sim < 76 && !same && !nearby && c < 60 {
        continue
      }
      let score = (if same { 25 } else { run.min(12) }) +
        sim * 5 / 10 +
        c * 2 / 10 +
        (if nearby { 28 } else { 0 })
      out.push({
        to: y,
        continuation: None,
        exact: false,
        text_score: sim,
        context_score: c,
        score,
        evidence: "revision",
      })
      if seen.length() > 192 {
        break
      }
    }
    if seen.length() > 192 {
      break
    }
  }
  out.sort_by((l, r) => r.score.compare(l.score))
  out
}
