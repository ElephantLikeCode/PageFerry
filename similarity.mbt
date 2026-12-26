///|
/// Dice similarity on the longest common subsequence. Inputs are bounded slices.
/// Strip equal ends before allocating the DP row. This makes exact context cheap.
fn affinity(a : String, b : String) -> Int32 {
  if a == b {
    return 100
  }
  let m = a.length()
  let n = b.length()
  if m == 0 || n == 0 {
    return 0
  }
  let mut front = 0
  let mut back = 0
  while front < m && front < n && a[front] == b[front] {
    front += 1
  }
  while back < m - front &&
        back < n - front &&
        a[m - back - 1] == b[n - back - 1] {
    back += 1
  }
  let width = n - front - back
  let dp = Array::make(width + 1, 0)
  for i = front; i < m - back; i = i + 1 {
    let mut diag = 0
    for j = 1; j <= width; j = j + 1 {
      let prev = dp[j]
      dp[j] = if a[i] == b[front + j - 1] {
        diag + 1
      } else {
        prev.max(dp[j - 1])
      }
      diag = prev
    }
  }
  200 * (dp[width] + front + back) / (m + n)
}

///|
fn flank(a : String, b : String, left : Bool) -> Int32 {
  let x = if left { cut(a, a.length() - 38, a.length()) } else { cut(a, 0, 38) }
  let y = if left { cut(b, b.length() - 38, b.length()) } else { cut(b, 0, 38) }
  (3 * affinity(x, y) + 2 * affinity(a, b)) / 5
}

///|
fn context(a : Book, x : Span, b : Book, y : Span) -> Int32 {
  let l = a.left(x, 128)
  let r = a.right(x, 128)
  let mut weight = 0
  let mut total = 0
  if l.length() >= 3 {
    let w = if l.length() < 14 { 1 } else { 2 }
    total += w * flank(l, b.left(y, l.length()), true)
    weight += w
  }
  if r.length() >= 3 {
    let w = if r.length() < 14 { 1 } else { 2 }
    total += w * flank(r, b.right(y, r.length()), false)
    weight += w
  }
  if weight == 0 {
    0
  } else {
    total / weight
  }
}
