///|
/// A glyph cell is described by its baseline endpoints, the em vector,
/// and its ascent and descent in em units. Positions are in PDF space.
/// Each group of eight quad coordinates uses Acrobat's Z order.
#derive(Eq, Debug)
pub(all) enum EdgeCheck {
  InvalidData
  NotComparable
  Drift
  AmbiguousEdge
  OtherGlyph
  EmptyRun
  NoOverhang
  KeepOriginal
}

///|
/// Keep the direction of a line. Sorting corners into a bounding box
/// would silently accept rotated labels and two unrelated runs.
fn horizontal(q : FixedArray[Double], k : Int32) -> Bool {
  for j in k..<(k + 8) {
    if !q[j].is_finite() || q[j].abs() > 1000000.0 {
      return false
    }
  }
  q[k + 2] > q[k] &&
  q[k + 1] > q[k + 5] &&
  (q[k] - q[k + 4]).abs() < 0.001 &&
  (q[k + 2] - q[k + 6]).abs() < 0.001 &&
  (q[k + 1] - q[k + 3]).abs() < 0.001 &&
  (q[k + 5] - q[k + 7]).abs() < 0.001
}

///|
/// A narrow dead band makes the classification insensitive to serialization
/// noise. A center in that band is neither a definite hit nor a definite miss.
fn zone(
  q : FixedArray[Double],
  k : Int32,
  x : Double,
  y : Double,
  pad : Double,
) -> Int32 {
  let l = x - q[k]
  let r = q[k + 2] - x
  let b = y - q[k + 5]
  let t = q[k + 1] - y
  if l < -pad || r < -pad || b < -pad || t < -pad {
    return 0
  }
  if l <= pad || r <= pad || b <= pad || t <= pad {
    return -1
  }
  1
}

///|
fn center(g : FixedArray[Double], k : Int32) -> (Double, Double) {
  let h = (g[k + 6] + g[k + 7]) * 0.5
  (
    (g[k] + g[k + 2]) * 0.5 + g[k + 4] * h,
    (g[k + 1] + g[k + 3]) * 0.5 + g[k + 5] * h,
  )
}

///|
/// Verify the original highlighter's horizontal overhang after the page
/// has been typeset again. Intended for a *previously accepted* selection
/// on sheets with identical text, offsets, line breaks and coordinate system.
/// The caller checks that page identity first. This test can only change
/// which corners are written. It never makes a match eligible for export.
///
/// Re-select the range on BOTH sheets. Membership has to agree for every
/// glyph and every individual rectangle, including unselected neighbors.
/// It is not enough for just the first and last glyphs to agree. Return
/// NotComparable instead of scanning unbounded or unsupported geometry.
pub fn assess_edges(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  saved : FixedArray[Double],
  reconstructed : FixedArray[Double],
  scale : Double,
) -> EdgeCheck {
  let n = old.length() / 8
  let boxes = saved.length() / 8
  if old.length() % 8 != 0 ||
    old.length() != fresh.length() ||
    saved.length() % 8 != 0 ||
    saved.length() != reconstructed.length() ||
    boxes == 0 ||
    first < 0 ||
    last <= first ||
    last > n ||
    !scale.is_finite() ||
    scale <= 0.0 ||
    scale > 1000.0 {
    return InvalidData
  }
  if boxes > 16 || n > 160000 / boxes || last - first > 1600 {
    return NotComparable
  }
  let mut overhang = false
  for j in 0..<boxes {
    let k = j * 8
    if !horizontal(saved, k) || !horizontal(reconstructed, k) {
      return NotComparable
    }
    let height = saved[k + 1] - saved[k + 5]
    let left = reconstructed[k] - saved[k]
    let right = saved[k + 2] - reconstructed[k + 2]
    if height * scale < 2.0 ||
      height * scale > 96.0 ||
      left * scale < -0.03 ||
      right * scale < -0.03 ||
      left > height * 0.35 ||
      right > height * 0.35 ||
      (saved[k + 1] - reconstructed[k + 1]).abs() > height * 0.18 ||
      (saved[k + 5] - reconstructed[k + 5]).abs() > height * 0.18 {
      return NotComparable
    }
    if left > height * 0.12 || right > height * 0.12 {
      overhang = true
    }
  }
  if !overhang {
    return NoOverhang
  }
  let runs = Array::make(boxes, 0)
  let mut current = -1
  let pad = 0.04 / scale
  for i in 0..<n {
    let k = i * 8
    let selected = first <= i && i < last
    for t in k..<(k + 8) {
      if !old[t].is_finite() || !fresh[t].is_finite() {
        return InvalidData
      }
      if selected && (old[t] - fresh[t]).abs() * scale > 0.02 {
        return Drift
      }
    }
    let (x1, y1) = center(old, k)
    let (x2, y2) = center(fresh, k)
    if !x1.is_finite() || !x2.is_finite() || !y1.is_finite() || !y2.is_finite() {
      return InvalidData
    }
    let mut found = false
    for j in 0..<boxes {
      let a = zone(saved, j * 8, x1, y1, pad)
      let b = zone(saved, j * 8, x2, y2, pad)
      if a < 0 || b < 0 {
        return AmbiguousEdge
      }
      if a != b || (a == 1 && (!selected || found)) {
        return OtherGlyph
      }
      if a == 1 {
        if j != current && j != current + 1 {
          return EmptyRun
        }
        current = j
        runs[j] += 1
        found = true
      }
    }
    if selected != found {
      return OtherGlyph
    }
  }
  for hits in runs {
    if hits == 0 {
      return EmptyRun
    }
  }
  KeepOriginal
}
