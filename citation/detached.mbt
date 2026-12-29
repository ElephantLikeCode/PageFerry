///|
/// A PDF writer may paint a footer before the paragraphs. Search by
/// geometry only for proceedings with an independently parsed full-page
/// range. A second low line, however innocuous, voids the proof.
fn PrintedPage::detached_leaf(
  p : PrintedPage,
  grid : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
  expected : Int32,
) -> Leaf? {
  if grid.length() != p.text.length() * 8 ||
    p.text.length() < 160 ||
    p.text.length() > 80000 ||
    p.lines.length() < 5 ||
    p.lines.length() > 2400 ||
    view.length() != 4 ||
    !unit.is_finite() ||
    unit <= 0.0 ||
    expected < 1 ||
    expected > 9999999 {
    return None
  }
  for v in view {
    if !(v.abs() < 1000000.0) {
      return None
    }
  }
  let width = view[2] - view[0]
  let height = view[3] - view[1]
  if width <= 0.0 || height <= 0.0 {
    return None
  }
  let mut row = -1
  for i in 0..<p.lines.length() {
    let at = 8 * p.lines[i]
    let y = grid[at + 1] - view[1]
    if !y.is_finite() {
      return None
    }
    if y <= 0.0 || y > height * 0.105 {
      continue
    }
    if row >= 0 {
      return None
    }
    row = i
  }
  if row < 0 {
    return None
  }
  let first = p.lines[row]
  let last = p.limit(row)
  if last - first > 7 ||
    p.line(row) != expected.to_string() ||
    p.text[first:last] != expected.to_string()[:] {
    return None
  }
  let x = grid[first * 8]
  let y = grid[first * 8 + 1]
  let em = grid[first * 8 + 5]
  if !(em >= 4.0 && em <= 24.0) {
    return None
  }
  for i in first..<last {
    let g = 8 * i
    for k in 0..<6 {
      if !(grid[g + k].abs() < 1000000.0) {
        return None
      }
    }
    let pitch = grid[g + 2] - grid[g]
    if pitch < 0.1 * em ||
      pitch > 1.4 * em ||
      (grid[g + 5] - em).abs() > 0.25 ||
      grid[g + 4].abs() > 0.02 * em ||
      (grid[g + 1] - y).abs() > 0.5 ||
      (grid[g + 3] - y).abs() > 0.5 ||
      (i > first && (grid[g] - grid[g - 6]).abs() > 0.25 * em) {
      return None
    }
  }
  let center = (x + grid[(last - 1) * 8 + 2]) / 2.0
  // Permit centered folios only. Marginal numbers can be line labels.
  if (center - view[0] - width * 0.5).abs() > width * 0.12 {
    return None
  }
  for i in 0..<p.text.length() {
    if i >= first && i < last {
      continue
    }
    if !(grid[8 * i + 1] >= y + 1.5 * em) {
      return None
    }
  }
  Some({ number: expected, unit, box: view.copy(), x, y, height: em, })
}

///|
/// Validate a sequence of isolated page labels independently of PDF
/// painting order. No reordering, deletion or offset correction takes
/// place. Failing one sheet permanently invalidates this series.
pub fn PageSeries::append_at_foot(
  self : PageSeries,
  index : Int32,
  base : Int32,
  page : PrintedPage,
  grid : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> Bool {
  let valid = self.valid
  self.valid = false
  let k = self.leaves.length()
  if !valid ||
    self.order != Trailing ||
    k >= 5 ||
    index != self.start + k ||
    base < 1 ||
    base > 9999999 ||
    index < 0 ||
    index > 1700 {
    return false
  }
  guard page.detached_leaf(grid, view, unit, base + index) is Some(leaf) else {
    return false
  }
  if k > 0 {
    let first = self.leaves[0]
    if first.number != self.start + base ||
      (leaf.x - first.x).abs() > 10.0 ||
      (leaf.y - first.y).abs() > 1.2 ||
      (leaf.height - first.height).abs() > 0.3 {
      return false
    }
  }
  self.leaves.push(leaf)
  self.valid = true
  true
}

///|
/// Suppress an incidental title-style change caused by the preceding
/// copyright line gaining a period. All lines following it up to and
/// including the selection must be identical.
pub fn Passage::stable_opening(a : Passage, b : Passage) -> Bool {
  let p = a.page
  let q = b.page
  if p.lines.length() < 5 ||
    q.lines.length() < 5 ||
    a.first < p.lines[3] ||
    b.first < q.lines[3] ||
    a.first - p.lines[2] != b.first - q.lines[2] ||
    a.last - p.lines[2] != b.last - q.lines[2] ||
    a.last - p.lines[2] > 5000 ||
    p.line(2).length() < 24 ||
    p.line(2) != q.line(2) ||
    p.line(0) == q.line(0) {
    return false
  }
  guard imprint(p.line(0)) is Some(u) else { return false }
  guard imprint(q.line(0)) is Some(v) else { return false }
  guard conference_stamp(p.line(1)) is Some(day) else { return false }
  if u.volume != v.volume || conference_stamp(q.line(1)) != Some(day) {
    return false
  }
  let end = p.line_at(a.last - 1)
  if end != q.line_at(b.last - 1) {
    return false
  }
  for line in 2..<(end + 1) {
    if p.line(line) != q.line(line) {
      return false
    }
  }
  true
}
