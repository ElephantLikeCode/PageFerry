///|
/// Check the geometry of a run containing a shared glyph. Only call this
/// after verifying the same unique text, including its neighbouring letters.
/// Preserves an existing one-line rectangle under translation. Does not
/// infer a match, widen a selection or change which marks are accepted.
///
/// Each normalized UTF-16 unit has eight entries in the two page grids:
/// baseline endpoints (x0,y0,x1,y1), up vector (ux,uy), ascent, descent.
/// Use PDF coordinates with positive Y up. Intervals are half-open.
/// `saved` has the upper then lower corners from left to right. `draw`
/// is the ordinary reconstruction. On refusal keep that reconstruction.
pub fn shared_line(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  start : Int32,
  stop : Int32,
  at : Int32,
  saved : FixedArray[Double],
  draw : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  if !(unit >= 0.1 && unit <= 10.0) ||
    old.length() % 8 != 0 ||
    fresh.length() % 8 != 0 ||
    old.length() / 8 > 80000 ||
    fresh.length() / 8 > 80000 ||
    start < 4 ||
    stop <= start ||
    stop > old.length() / 8 - 4 ||
    stop - start < 8 ||
    stop - start > 320 ||
    at < 4 ||
    at > fresh.length() / 8 - 4 - (stop - start) ||
    saved.length() != 8 ||
    !horizontal(saved, 0) ||
    draw.length() < 8 ||
    draw.length() % 8 != 0 ||
    draw.length() > 64 {
    return []
  }
  let n = stop - start
  let dx = fresh[at * 8] - old[start * 8]
  let dy = fresh[at * 8 + 1] - old[start * 8 + 1]
  let em = old[start * 8 + 5]
  let height = saved[1] - saved[5]
  let slack = 0.04 / unit
  if !(em * unit >= 4.0 &&
    em * unit <= 36.0 &&
    dx.abs() * unit <= 1440.0 &&
    dy.abs() * unit <= 1440.0 &&
    height >= em * 0.76 &&
    height <= em * 1.45 &&
    (saved[0] - old[start * 8]).abs() < slack &&
    (saved[2] - old[stop * 8 - 6]).abs() < slack) {
    return []
  }
  let placed = FixedArray::make(8, 0.0)
  for i in 0..<8 {
    placed[i] = saved[i] + (if i % 2 == 0 { dx } else { dy })
  }
  // Check every cell, not just the two bounding boxes. If a ligature was
  // split into separate origins or a mathematical run moved independently,
  // the old rectangle ceases to be a useful witness.
  let mut inside = false
  for i in 0..<(n + 8) {
    let left = start - 4 + i
    let right = at - 4 + i
    let a = left * 8
    let b = right * 8
    for j in 0..<8 {
      let d = if j == 0 || j == 2 {
        dx
      } else if j == 1 || j == 3 {
        dy
      } else {
        0.0
      }
      let tolerance = if j < 6 { 0.012 / unit } else { 0.001 }
      if !old[a + j].is_finite() ||
        !fresh[b + j].is_finite() ||
        (fresh[b + j] - old[a + j] - d).abs() > tolerance {
        return []
      }
    }
    if i == 0 {
      continue
    }
    let shared = equal_grid(old, left - 1, old, left, 1)
    if shared != equal_grid(fresh, right - 1, fresh, right, 1) ||
      (shared && (left == start || left == stop)) {
      return []
    }
    if left < start || left >= stop {
      continue
    }
    if old[a + 4].abs() * unit > 0.001 ||
      fresh[b + 4].abs() * unit > 0.001 ||
      old[a + 2] <= old[a] ||
      fresh[b + 2] <= fresh[b] ||
      (old[a + 1] - old[a + 3]).abs() * unit > 0.01 ||
      (fresh[b + 1] - fresh[b + 3]).abs() * unit > 0.01 ||
      old[a + 5] < 0.52 * em ||
      old[a + 5] > 1.2 * em ||
      (old[a + 1] - old[start * 8 + 1]).abs() > 0.46 * em ||
      old[a] < saved[0] - slack ||
      old[a + 2] > saved[2] + slack ||
      (
        left > start &&
        (old[a] < old[a - 8] - slack || old[a] > old[a - 6] + 1.8 * em)
      ) {
      return []
    }
    // A small run may end in a double letter and the next ordinary run
    // starts further right. The extractor can put both letters at one origin.
    if shared && old[a + 5] <= em * 0.90 && left + 1 < stop {
      for k in 0..<(draw.length() / 8) {
        if (draw[8 * k + 2] - fresh[b + 2]).abs() <= slack {
          inside = true
        }
      }
    }
  }
  // The outer boundary can also start immediately after a shared glyph.
  // A zero-advance continuation is sensitive even to sub-point rounding.
  let edge = equal_grid(old, start - 2, old, start - 1, 1) &&
    (old[start * 8 - 6] - saved[0]).abs() <= slack &&
    (fresh[at * 8 - 6] - placed[0]).abs() <= slack
  if (draw.length() == 8 && !edge) ||
    (draw.length() > 8 && !inside) ||
    !horizontal(placed, 0) ||
    (placed[0] - draw[0]).abs() > slack ||
    (placed[2] - draw[draw.length() - 6]).abs() > slack {
    return []
  }
  for j in 0..<(draw.length() / 8) {
    let k = j * 8
    if !horizontal(draw, k) ||
      draw[k] < placed[0] - slack ||
      draw[k + 2] > placed[2] + slack ||
      draw[k + 1] > placed[1] + 0.35 * em ||
      draw[k + 5] < placed[5] - 0.35 * em ||
      draw[k + 5] >= placed[1] ||
      draw[k + 1] <= placed[5] ||
      (k > 0 && draw[k] < draw[k - 8]) {
      return []
    }
  }
  let slots = FixedArray::make(n, -1)
  // Adjacent type can be kerned into the same edge on both sides.
  // Bound overlap by 1/50 em, and keep centres at least that far away.
  // All four flanking cells must already have passed the translation test.
  let margin = if edge && draw.length() == 8 { em * 0.02 } else { slack }
  if !contains_only(old, start, n, saved, margin, slots) ||
    !contains_only(fresh, at, n, placed, margin, slots) {
    return []
  }
  placed
}
