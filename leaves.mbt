///|
/// Pair a complete sequence of numbered leaves after insertions. A
/// physical folio is deliberately absent from each identity. Returning
/// a map requires a unique strictly increasing embedding of every old
/// body. This cannot turn deletion, rearrangement, or repeated leaves
/// into an accepted correspondence. Isolated runs supply no proof.
pub fn inserted_leaves(
  before : Array[String],
  after : Array[String],
) -> Array[Int32] {
  let n = before.length()
  let m = after.length()
  if n < 4 || m <= n || m > 3500 {
    return []
  }
  let index : Map[String, Int32] = Map([])
  for j, key in after {
    if key != "" {
      index[key] = if index.contains(key) { -1 } else { j }
    }
  }
  let paired = []
  let mut last = -1
  for key in before {
    guard index.get(key) is Some(j) else { return [] }
    if j <= last {
      return []
    }
    paired.push(j)
    last = j
  }
  Array::makei(n, i => {
    let j = paired[i]
    if (i > 0 && j - paired[i - 1] == 1) ||
      (i + 1 < n && paired[i + 1] - j == 1) {
      j
    } else {
      -1
    }
  })
}
