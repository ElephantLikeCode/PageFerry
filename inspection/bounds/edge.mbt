///|
/// A separate advisory path, not authorisation to edit the note. The
/// caller checks the literal gap from an unchanged printed quotation.
/// Numbers on its far side can have been reworked. The near side must
/// have exactly one amount in each draft, unique in both directions.
/// Other measurements in the note make this shortcut ambiguous.
pub fn edge_citation(
  note : String,
  old : String,
  fresh : String,
  sides : String,
  new_sides : String,
  rightward : Bool,
) -> (Int32, Int32)? {
  let memo = tokens(note)
  let x = tokens(old)
  let y = tokens(fresh)
  if memo.length() != 1 ||
    x.is_empty() ||
    y.is_empty() ||
    x.length() != sides.length() ||
    y.length() != new_sides.length() {
    return None
  }
  let i = if rightward { x.length() - 1 } else { 0 }
  let j = if rightward { y.length() - 1 } else { 0 }
  let primary : UInt16 = if rightward { 'R' } else { 'L' }
  let other : UInt16 = if rightward { 'L' } else { 'R' }
  for k in 0..<x.length() {
    if sides[k] != (if k == i { primary } else { other }) {
      return None
    }
  }
  for k in 0..<y.length() {
    if new_sides[k] != (if k == j { primary } else { other }) {
      return None
    }
  }
  let a = x[i]
  let b = y[j]
  if a == b ||
    a != memo[0] ||
    occurs(x, a) != 1 ||
    occurs(y, b) != 1 ||
    occurs(x, b) != 0 ||
    occurs(y, a) != 0 {
    return None
  }
  Some((i, j))
}
