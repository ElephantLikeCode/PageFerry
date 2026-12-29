///|
/// Match page witnesses without assuming page order. Refuse empty, repeated
/// and missing witnesses. The PDF layer must still check geometry and the
/// high-resolution rendering before a mark can be placed.
pub fn pair_surfaces(old : Array[String], next : Array[String]) -> Array[Int32] {
  let repeated : Map[String, Bool] = Map([])
  let seen : Map[String, Bool] = Map([])
  for k in old {
    if seen.contains(k) {
      repeated[k] = true
    }
    seen[k] = true
  }
  let pages : Map[String, Int32] = Map([])
  for i, k in next {
    if pages.contains(k) {
      repeated[k] = true
    }
    pages[k] = i
  }
  old.map(k => {
    if k.is_empty() {
      -3
    } else if repeated.contains(k) {
      -2
    } else {
      pages.get(k).unwrap_or(-1)
    }
  })
}

///|
/// Adjacent glyph ranges are one text run; distant ones must never be
/// flattened to their bounding interval. Preserve the original PDF quads.
/// No partial successes: every quad must contain actual glyphs.
pub fn separate_runs(
  grid : FixedArray[Double],
  quads : FixedArray[Double],
) -> Array[Span] {
  let segments : Array[Span] = []
  if quads.length() < 16 ||
    quads.length() % 8 != 0 ||
    quads.length() > 8 * 256 ||
    grid.length() % 8 != 0 ||
    grid.length() / 8 > 3000000 / (quads.length() / 8) {
    return []
  }
  for j in 0..<(quads.length() / 8) {
    let q = FixedArray::make(8, 0.0)
    for k in 0..<8 {
      q[k] = quads[j * 8 + k]
    }
    let hit = select_glyphs(grid, q)
    if hit.used <= 0 || hit.missed > 0 || hit.holes > 0 {
      return []
    }
    segments.push({ page: 0, start: hit.start, end: hit.end, })
  }
  segments.sort_by((l, r) => l.start.compare(r.start))
  let runs : Array[Span] = []
  for s in segments {
    let j = runs.length() - 1
    if j >= 0 && runs[j].end >= s.start {
      runs[j] = { page: 0, start: runs[j].start, end: runs[j].end.max(s.end), }
    } else {
      runs.push(s)
    }
  }
  runs
}
