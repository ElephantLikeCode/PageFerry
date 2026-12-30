///|
/// Compare *adjacent* text, not a bag of matching words on the page.
/// This is only a cue in the reader. It cannot accept or rank a match.
/// A tied longest run, or a run consisting mostly of separators and
/// page numbers, must not suggest that one of the locations is special.
fn distinguishing(
  rows : FixedArray[String],
  left : Bool,
) -> (Int32, Int32, Int32) {
  let mut top = 0
  let mut next = 0
  let mut best = -1
  let side = if left { 0 } else { 2 }
  let src = rows[side]
  for i in 1..<(rows.length() / 3) {
    let common = overlap(src, rows[i * 3 + side], left)
    let n = if common > 60 { 60 } else { common }
    if n > top {
      next = top
      top = n
      best = i
    } else if n > next {
      next = n
    }
  }
  if top - next < 4 {
    return (-1, 0, 0)
  }
  let mut letters = 0
  let mut unique_letters = 0
  for n in 0..<top {
    let i = if left { src.length() - 1 - n } else { n }
    let weight = match src[i].to_int() {
      0x3400..<=0x9fff | 0x3040..<=0x30ff | 0xac00..<=0xd7a3 => 2
      65..<=90 | 97..<=122 | 0x03b1..<=0x03c9 => 1
      _ => 0
    }
    letters += weight
    if n >= next {
      unique_letters += weight
    }
  }
  if letters < 8 || unique_letters < 4 {
    return (-1, 0, 0)
  }
  // Do not underline half of a surrogate pair.
  let edge = if left { src.length() - top } else { top - 1 }
  let v = src[edge].to_int()
  if (left && v is (0xdc00..<=0xdfff)) || (!left && v is (0xd800..<=0xdbff)) {
    top -= 1
  }
  if next > 0 {
    let split = if left { src.length() - next } else { next - 1 }
    let unit = src[split].to_int()
    if (left && unit is (0xdc00..<=0xdfff)) ||
      (!left && unit is (0xd800..<=0xdbff)) {
      next -= 1
    }
  }
  (best, top, next)
}

///|
/// Each triple contains text before, inside and after the mark. Row 0
/// is the source. The other rows stay in proposal order. The two sides
/// can point to different candidates. Empty output means no comparison.
pub fn compare_places(rows : FixedArray[String]) -> FixedArray[Int32] {
  if rows.length() < 9 || rows.length() > 39 || rows.length() % 3 != 0 {
    return []
  }
  for i in 0..<rows.length() {
    if rows[i].length() > 680 || (i % 3 == 1 && rows[i].is_empty()) {
      return []
    }
  }
  let count = rows.length() / 3
  let result = FixedArray::make(6 + (count - 1) * 3, 0)
  let (a, n, earlier) = distinguishing(rows, true)
  let (b, m, later) = distinguishing(rows, false)
  result[0] = a
  result[1] = n
  result[2] = b
  result[3] = m
  result[result.length() - 2] = earlier
  result[result.length() - 1] = later
  let src = rows[1]
  for i in 1..<count {
    let s = rows[3 * i + 1]
    let at = 4 + (i - 1) * 3
    if s == src {
      result[at] = 1
      continue
    }
    let limit = if s.length() < src.length() {
      s.length()
    } else {
      src.length()
    }
    let mut start = overlap(src, s, false)
    let mut tail = overlap(src, s, true)
    if tail > limit - start {
      tail = limit - start
    }
    if start > 0 && s[start - 1].to_int() is (0xd800..<=0xdbff) {
      start -= 1
    }
    if tail > 0 && s[s.length() - tail].to_int() is (0xdc00..<=0xdfff) {
      tail -= 1
    }
    result[at + 1] = start
    result[at + 2] = tail
  }
  result
}
