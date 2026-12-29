///|
/// In some proceedings the date line acquires sentence punctuation when
/// the page span changes. Strip only a final period and the optional
/// period immediately following the four-digit year. The strict date
/// reader still checks month, day, leap year and copyright owner.
fn conference_stamp(s : String) -> (Int32, Int32, String)? {
  if s.length() > 200 || s.length() < 20 {
    return None
  }
  let end = if s.has_suffix(".") { s.length() - 1 } else { s.length() }
  let date = s[:end]
  guard date.split_once(" ©") is Some((left, right)) else { return None }
  if left.has_suffix(".") {
    day_interval(left[:left.length() - 1].to_owned() + " ©" + right.to_owned())
  } else {
    day_interval(date.to_owned())
  }
}

///|
/// Both ends of both publications have been sampled independently.
/// Unlike the five-leaf local check, this proof requires the exact
/// physical length of each edition, including any appended sheets.
fn complete_range(
  im : Imprint,
  count : Int32,
  first : Int32,
  last : Int32,
) -> Bool {
  count >= 10 &&
  count <= 850 &&
  first >= 1 &&
  first == last &&
  im.first == first &&
  im.last == first + count - 1
}

///|
fn Passage::anchor_grid(
  a : Passage,
  b : Passage,
  old : FixedArray[Double],
  next : FixedArray[Double],
) -> Bool {
  if old.length() != a.page.text.length() * 8 ||
    next.length() != b.page.text.length() * 8 ||
    a.last - a.first != b.last - b.first ||
    a.last - a.first > 24 {
    return false
  }
  for i in 0..<(a.last - a.first) {
    let u = 8 * (a.first + i)
    let v = 8 * (b.first + i)
    for j in 0..<6 {
      if !(old[u + j].abs() < 50000.0 &&
        (old[u + j] - next[v + j]).abs() <= 0.05) {
        return false
      }
    }
    if old[u + 2] <= old[u] ||
      next[v + 2] <= next[v] ||
      old[u + 5] < 0.5 ||
      next[v + 5] < 0.5 {
      return false
    }
  }
  true
}

///|
/// A clipped surname in the byline need not be unique. The surrounding
/// title and byline block must be unique across the edition, the touched
/// glyphs must agree and the relative positions within the block must
/// agree. The book-wide index never joins adjacent pages.
fn Passage::anchored_byline(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  let p = a.page
  let q = b.page
  let x = p.lines[2]
  let y = q.lines[2]
  let extent = 320
  if a.first - x != b.first - y ||
    a.first - x < 44 ||
    a.last - x > extent - 84 ||
    a.last - a.first < 6 ||
    a.key() != b.key() ||
    a.printed() != b.printed() ||
    p.text.length() < x + extent ||
    q.text.length() < y + extent ||
    !p.edge(x + extent) ||
    !q.edge(y + extent) ||
    !a.anchor_grid(b, left, right) {
    return false
  }
  let body = p.words(x, x + extent)
  if !clean_prose(body) || body != q.words(y, y + extent) {
    return false
  }
  let frame = p.text[x:x + extent].to_owned()
  frame[:] == q.text[y:y + extent] &&
  old.classify(frame) == Unique &&
  next.classify(frame) == Unique
}

///|
/// Confirm a reissued title page even when an appendix changed the
/// extent. All four supplied bases come from PageSeries, sampled at the
/// head and foot of each edition. The caller must supply selections on
/// the first physical sheet with the same media box, scale and rotation.
pub fn Passage::complete_imprint(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
  n : Int32,
  m : Int32,
  front_a : Int32,
  back_a : Int32,
  front_b : Int32,
  back_b : Int32,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  let p = a.page
  let q = b.page
  if p.lines.length() < 8 ||
    q.lines.length() < 8 ||
    a.first < p.lines[3] ||
    b.first < q.lines[3] ||
    p.line(0) == q.line(0) ||
    p.line(2).length() < 24 ||
    p.line(2) != q.line(2) ||
    !p.first_block(q, 2) {
    return false
  }
  guard imprint(p.line(0)) is Some(u) else { return false }
  guard imprint(q.line(0)) is Some(v) else { return false }
  if u.volume != v.volume ||
    !complete_range(u, n, front_a, back_a) ||
    !complete_range(v, m, front_b, back_b) {
    return false
  }
  guard conference_stamp(p.line(1)) is Some(day) else { return false }
  if conference_stamp(q.line(1)) != Some(day) {
    return false
  }
  if a.last - a.first >= 18 && a.last - a.first <= 700 {
    a.frame_ok(b, 80, old, next)
  } else {
    a.anchored_byline(b, old, next, left, right)
  }
}
