///|
/// Is there exactly one placement of ALL old sheets in the next book if
/// the reader confirms they kept their order? Empty output means either
/// impossible or ambiguous. This is never an automatic page match.
///
/// For each sheet, the forward pass gives the smallest feasible index
/// and the backward pass the largest. Both are complete embeddings if
/// they succeed. They must agree everywhere. O(n + m) time, O(n) space.
pub fn ordered_surfaces(
  old : Array[String],
  next : Array[String],
) -> Array[Int32] {
  let n = old.length()
  if n == 0 || n > next.length() {
    return []
  }
  let earliest : Array[Int32] = []
  let mut j = 0
  for token in old {
    if token.is_empty() {
      return []
    }
    while j < next.length() && next[j] != token {
      j += 1
    }
    if j == next.length() {
      return []
    }
    earliest.push(j)
    j += 1
  }
  let mut i = n - 1
  j = next.length() - 1
  while i >= 0 {
    while j >= 0 && next[j] != old[i] {
      j -= 1
    }
    if j != earliest[i] {
      return []
    }
    i -= 1
    j -= 1
  }
  earliest
}
