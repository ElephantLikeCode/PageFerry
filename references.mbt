///|
/// A citation is a numbered pointer, never a number to discard from
/// prose. Callers supply the text of each reference without its number,
/// in numeric order. Empty strings represent unverified entries.
///
/// A pair must identify an entry uniquely in each list, have a second
/// unchanged adjacent reference, and cross no other unique pair. Prefix
/// maxima and suffix minima reject *both* ends of every crossing.
/// Return zero-based indices, -1 when there is no such witness.
pub fn reference_neighbors(
  before : Array[String],
  after : Array[String],
) -> Array[Int32] {
  let n = before.length()
  let m = after.length()
  if n > 8192 || m > 8192 {
    return []
  }
  let hits : Map[String, Int32] = Map([])
  let sources : Map[String, Int32] = Map([])
  let index = fn(xs : Array[String], map : Map[String, Int32]) {
    for i, key in xs {
      if key != "" {
        map[key] = if map.contains(key) { -1 } else { i }
      }
    }
  }
  index(before, sources)
  index(after, hits)
  let matched : Array[Int32] = []
  let mut common = 0
  for i, key in before {
    let loc = if sources.get(key) == Some(i) {
      hits.get(key).unwrap_or(-1)
    } else {
      -1
    }
    if loc >= 0 {
      common += 1
    }
    matched.push(loc)
  }
  if common < 3 {
    return Array::make(n, -1)
  }
  let output : Array[Int32] = []
  let mut highest = -1
  for value in matched {
    output.push(if value > highest { value } else { -1 })
    highest = highest.max(value)
  }
  let mut lowest = m
  let mut i = n
  while i > 0 {
    i -= 1
    let v = matched[i]
    if v >= 0 {
      if v >= lowest {
        output[i] = -1
      }
      lowest = lowest.min(v)
    }
  }
  let result : Array[Int32] = []
  for i, v in output {
    let adjacent = (i > 0 && v > 0 && output[i - 1] == v - 1) ||
      (i + 1 < n && output[i + 1] == v + 1)
    result.push(if v >= 0 && adjacent { v } else { -1 })
  }
  result
}
