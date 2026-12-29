///|
/// A repeated unmodified sentence is not proof when two chapters
/// share an opening. Allow a swap only if each label is present exactly
/// once, and the most recent qualifying owner has the same printed
/// text up to the end of both selections.
fn Passage::swapped_owner(
  here : Passage,
  i : Int32,
  l : String,
  r : String,
) -> (String, String)? {
  let pg = here.page
  let mut u = -1
  let mut v = -1
  let mut last = -1
  if i < 1 ||
    i > 2 ||
    l.length() < 4 ||
    r.length() < 4 ||
    pg.lines.length() > 2400 ||
    pg.text.length() > 80000 {
    return None
  }
  for row in i..<(pg.lines.length() - 1) {
    let value = pg.line(row)
    if value == l {
      if u >= 0 {
        return None
      }
      u = row
    } else if value == r {
      if v >= 0 {
        return None
      }
      v = row
    } else {
      continue
    }
    if pg.lines[row + 1] <= here.first {
      last = row
    }
  }
  if u < 0 ||
    v < 0 ||
    last < 0 ||
    here.first - pg.lines[last + 1] < 22 ||
    here.first - pg.lines[last] > 600 {
    return None
  }
  Some((pg.line(last), pg.words(pg.lines[last], here.last)))
}

///|
/// Stop is inconclusive, not an endorsement. The independent checks for
/// publication changes, local context and glyph coverage still follow.
#derive(Eq, Debug)
pub(all) enum HeadingStep {
  NextLine
  Stop
  Conflict
  CompareStamps
}

///|
/// Walk at most three leading lines. The host supplies its Unicode script
/// and structured chapter-label recognizers, preserving the PDF reader's
/// current language coverage without depending on a JavaScript regex here.
pub fn Passage::heading_step(
  a : Passage,
  b : Passage,
  i : Int32,
  letters : Bool,
  renumbered : Bool,
) -> HeadingStep {
  let p = a.page
  let q = b.page
  if i < 0 || i > 2 || p.lines.length() <= i + 1 || q.lines.length() <= i + 1 {
    return Stop
  }
  let start = p.lines[i + 1]
  let other = q.lines[i + 1]
  if start > a.first || other > b.first {
    return Stop
  }
  let left = p.line(i)
  let right = q.line(i)
  if left == "" || right == "" || left.length() > 160 || right.length() > 160 {
    return Stop
  }
  if left == right {
    return NextLine
  }
  if !letters {
    return Stop
  }
  let mut n = 52
  if n > p.text.length() - start {
    n = p.text.length() - start
  }
  if n > q.text.length() - other {
    n = q.text.length() - other
  }
  if n < 22 || p.text[start:start + n] != q.text[other:other + n] {
    if renumbered {
      return Conflict
    }
    return Stop
  }
  if i == 0 {
    return CompareStamps
  }
  if i == 1 &&
    p.lines.length() > 3 &&
    q.lines.length() > 3 &&
    p.lines[3] <= a.first &&
    q.lines[3] <= b.first &&
    p.line(0).length() >= 6 &&
    p.line(2).length() >= 4 &&
    p.line(2) == q.line(2) {
    return CompareStamps
  }
  a.heading_verdict(b, i)
}

///|
/// Called when neither a repeated running title nor a margin stamp
/// justified skipping the changed line.
pub fn Passage::heading_verdict(
  a : Passage,
  b : Passage,
  i : Int32,
) -> HeadingStep {
  if i < 1 || i > 2 {
    return Conflict
  }
  let l = a.page.line(i)
  let r = b.page.line(i)
  guard l != r && a.swapped_owner(i, l, r) is Some(owner) else {
    return Conflict
  }
  if b.swapped_owner(i, l, r) == Some(owner) {
    Stop
  } else {
    Conflict
  }
}

///|
/// A double edit can defeat a "same 52 units immediately below the
/// heading" test. Recognize only corresponding structured headers,
/// never arbitrary prose at the top of two different pages.
pub fn Passage::secondary_heading(
  a : Passage,
  b : Passage,
  front : Bool,
) -> Int32? {
  let p = a.page
  let q = b.page
  if p.lines.length() < 5 ||
    q.lines.length() < 5 ||
    p.lines[3] > a.first ||
    q.lines[3] > b.first {
    return None
  }
  let l = p.line(0)
  let r = q.line(0)
  if l.length() > 306 || r.length() > 306 {
    return None
  }
  if front &&
    l.has_prefix("Proceedings of the ") &&
    r.has_prefix("Proceedings of the ") &&
    l.contains(", pages ") &&
    r.contains(", pages ") {
    if l != r {
      return Some(0)
    }
    let x = p.line(1)
    let y = q.line(1)
    if x.contains("©") && y.contains("©") {
      if x != y {
        return Some(1)
      }
      if p.line(2) != q.line(2) && !same_type(p.line(2), q.line(2)) {
        return Some(2)
      }
    }
  }
  if l != r &&
    caption_number(l) is Some((kind, id, _)) &&
    caption_number(r) is Some((next, n, _)) &&
    kind == next &&
    id == n &&
    p.line(1) == q.line(1) &&
    p.line(2) == q.line(2) {
    return Some(0)
  }
  None
}

///|
/// Disambiguate a page-number edit only if the printed passage with
/// its adjoining text is unique in *each* book.
pub fn Passage::unique_frame(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  let pad = 56
  if !a.clean_edges(pad, pad) || !b.clean_edges(pad, pad) {
    return false
  }
  let left = a.page.text[a.first - pad:a.last + pad]
  let right = b.page.text[b.first - pad:b.last + pad]
  left == right &&
  old.classify(left.to_owned()) == Unique &&
  next.classify(right.to_owned()) == Unique
}
