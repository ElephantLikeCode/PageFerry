///|
/// Each glyph occupies eight numbers: baseline start, baseline end, vertical
/// em-vector, ascent and descent. There is one entry per normalized UTF-16 unit.
/// All coordinates stay in PDF user space including page offsets and rotation.
#derive(ToJson)
pub(all) struct Selection {
  start : Int32
  end : Int32
  holes : Int32
  used : Int32
  missed : Int32
}

///|
fn cross(x1 : Double, y1 : Double, x2 : Double, y2 : Double) -> Double {
  x1 * y2 - y1 * x2
}

///|
/// Works for both common orders of the two lower points, without replacing a
/// tilted quad with an expanded rectangle. Recover the left corner by distance.
fn inside(q : FixedArray[Double], j : Int32, px : Double, py : Double) -> Bool {
  let dx = q[j + 2] - q[j]
  let dy = q[j + 3] - q[j + 1]
  let l = q[j + 4] * dx + q[j + 5] * dy
  let r = q[j + 6] * dx + q[j + 7] * dy
  let k = if l <= r { j + 4 } else { j + 6 }
  let hx = q[k] - q[j]
  let hy = q[k + 1] - q[j + 1]
  let d = cross(dx, dy, hx, hy)
  if d.abs() < 0.00001 {
    return false
  }
  let u = cross(px - q[j], py - q[j + 1], hx, hy) / d
  let v = cross(dx, dy, px - q[j], py - q[j + 1]) / d
  u >= -0.000001 && u <= 1.000001 && v >= -0.000001 && v <= 1.000001
}

///|
pub fn select_glyphs(
  g : FixedArray[Double],
  q : FixedArray[Double],
) -> Selection {
  let mut start = -1
  let mut end = -1
  let mut used = 0
  let n = q.length() / 8
  let hits = Array::make(n, false)
  let mut missed = n
  for i = 0; i < g.length() / 8; i = i + 1 {
    let k = i * 8
    let scale = (g[k + 6] + g[k + 7]) * 0.5
    let x = (g[k] + g[k + 2]) * 0.5 + g[k + 4] * scale
    let y = (g[k + 1] + g[k + 3]) * 0.5 + g[k + 5] * scale
    let mut found = false
    for j = 0; j < n; j = j + 1 {
      if inside(q, j * 8, x, y) {
        if !hits[j] {
          hits[j] = true
          missed -= 1
        }
        found = true
      }
    }
    if found {
      if start < 0 {
        start = i
      }
      end = i + 1
      used += 1
    }
  }
  { start, end, holes: end - start - used, used, missed, }
}

///|
fn same_run(g : FixedArray[Double], a : Int32, b : Int32) -> Bool {
  let vx = g[a + 4]
  let vy = g[a + 5]
  let norm2 = vx * vx + vy * vy
  if norm2 < 0.00000001 {
    return false
  }
  let dx = g[b] - g[a + 2]
  let dy = g[b + 1] - g[a + 3]
  let rise = dx * vx + dy * vy
  let along = cross(dx, dy, vx, vy)
  let dot = g[b + 4] * vx + g[b + 5] * vy
  rise.abs() < 0.20 * norm2 &&
  along.abs() < 1.45 * norm2 &&
  dot > 0.78 * norm2 &&
  dot < 1.28 * norm2 &&
  cross(vx, vy, g[b + 4], g[b + 5]).abs() < 0.06 * norm2
}

///|
fn push_corner(
  out : Array[Double],
  g : FixedArray[Double],
  k : Int32,
  edge : Int32,
  h : Double,
) -> Unit {
  out.push(g[k + edge] + g[k + 4] * h)
  out.push(g[k + edge + 1] + g[k + 5] * h)
}

///|
/// Generate one independent quad for each continuous baseline. No envelope is
/// drawn over the gap between two wrapped lines, columns or lines of footnotes.
pub fn new_quads(
  g : FixedArray[Double],
  start : Int32,
  end : Int32,
) -> Array[Double] {
  let out = []
  if start < 0 || start >= end || end > g.length() / 8 {
    return out
  }
  let mut k = start
  while k < end {
    let first = k * 8
    let mut last = k * 8
    k += 1
    while k < end && same_run(g, last, k * 8) {
      last = k * 8
      k += 1
    }
    let upper = g[first + 6]
    let lower = g[first + 7]
    push_corner(out, g, first, 0, upper)
    push_corner(out, g, last, 2, upper)
    push_corner(out, g, first, 0, lower)
    push_corner(out, g, last, 2, lower)
  }
  out
}

///|
/// Reject a nominal rectangle when selecting its glyphs would catch a second
/// column, a superimposed layer, or only part of the original word. A failed
/// check forces review. It does not silently shrink the requested range.
pub fn reversible(g : FixedArray[Double], start : Int32, end : Int32) -> Bool {
  if start < 0 || start >= end || end > g.length() / 8 {
    return false
  }
  let raw = new_quads(g, start, end)
  if raw.length() == 0 ||
    raw.length() > 8 * 2000 ||
    g.length() / 8 > 6000000 / (raw.length() / 8) {
    return false
  }
  let q = FixedArray::makei(raw.length(), i => raw[i])
  let trace = select_glyphs(g, q)
  trace.start == start &&
  trace.end == end &&
  trace.missed == 0 &&
  trace.used == end - start &&
  trace.holes == 0
}
