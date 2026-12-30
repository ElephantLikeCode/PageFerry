///|
/// A compact physical observation of a printed "i of n" footer. It
/// carries no page text or glyph grid. Numbering starts at one.
struct PageCounter {
  number : Int32
  total : Int32
  copies : Int32
  box : FixedArray[Double]
  unit : Double
  right : Double
  baseline : Double
  size : Double
}

///|
/// Three consecutive counters must agree before one can be discounted.
/// Keep the observation for the actual sheet, not for either neighbour.
struct CounterRun {
  current : PageCounter
}

///|
fn counter_label(number : Int32, total : Int32) -> String {
  number.to_string() + " of " + total.to_string()
}

///|
/// Detect only complete lines. Some generators paint the same counters
/// twice at the same location. A second copy in the body, a mismatched
/// raw string or a missing position makes the observation unusable.
pub fn PrintedPage::page_counter(
  self : PrintedPage,
  index : Int32,
  total : Int32,
  grid : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> PageCounter? {
  if total < 4 ||
    total > 999999 ||
    index < 0 ||
    index >= total ||
    self.lines.length() < 6 ||
    self.lines.length() > 2400 ||
    self.raw.length() > 80000 ||
    self.text.length() > 80000 ||
    grid.length() != self.text.length() * 8 ||
    view.length() != 4 ||
    !(unit > 0.0 && unit < 100000.0) {
    return None
  }
  for v in view {
    if !(v.abs() < 1000000.0) {
      return None
    }
  }
  let w = view[2] - view[0]
  let h = view[3] - view[1]
  if w <= 0.0 || h <= 0.0 {
    return None
  }
  let label = counter_label(index + 1, total)
  let compact = (index + 1).to_string() + "of" + total.to_string()
  let mut copies = 0
  let mut right = 0.0
  let mut baseline = 0.0
  let mut size = 0.0
  for k in 0..<self.lines.length() {
    let a = self.lines[k]
    let b = self.limit(k)
    if self.line(k) != label {
      continue
    }
    if copies >= 2 ||
      (k > 4 && k < self.lines.length() - 4) ||
      self.text[a:b] != compact[:] {
      return None
    }
    let em = grid[8 * a + 5]
    let y = grid[8 * a + 1]
    let edge = grid[8 * b - 6]
    if !(em * unit >= 5.0 &&
      em * unit <= 20.0 &&
      y > view[1] &&
      y - view[1] <= 0.05 * h &&
      grid[8 * a] > view[0] + 0.65 * w &&
      edge < view[2]) {
      return None
    }
    for j in a..<b {
      let q = j * 8
      for f in 0..<6 {
        if !(grid[q + f].abs() < 1000000.0) {
          return None
        }
      }
      let width = grid[q + 2] - grid[q]
      if (grid[q + 1] - y).abs() >= 0.04 * em ||
        (grid[q + 3] - y).abs() >= 0.04 * em ||
        grid[q + 4].abs() >= 0.02 * em ||
        (grid[q + 5] - em).abs() >= 0.04 * em ||
        width <= 0.0 ||
        width >= 1.5 * em {
        return None
      }
      if j > a {
        let gap = grid[q] - grid[q - 6]
        if gap < -0.14 * em || gap > 0.94 * em {
          return None
        }
      }
    }
    if copies > 0 &&
      (
        (edge - right).abs() > 0.05 * em ||
        (y - baseline).abs() > 0.05 * em ||
        (em - size).abs() > 0.05 * em
      ) {
      return None
    }
    right = edge
    baseline = y
    size = em
    copies += 1
  }
  if copies == 0 {
    return None
  }
  Some({
    number: index + 1,
    total,
    copies,
    box: view.copy(),
    unit,
    right,
    baseline,
    size,
  })
}

///|
fn PageCounter::aligned(self : PageCounter, peer : PageCounter) -> Bool {
  if self.unit != peer.unit {
    return false
  }
  for i in 0..<4 {
    if (self.box[i] - peer.box[i]).abs() * self.unit > 0.0001 {
      return false
    }
  }
  let limit = self.size * 0.14
  (self.right - peer.right).abs() <= limit &&
  (self.baseline - peer.baseline).abs() <= limit &&
  (self.size - peer.size).abs() <= limit
}

///|
/// Authenticate a three-page window in physical order, including the
/// target sheet. At a book edge use its first or last three sheets.
pub fn CounterRun::from_pages(
  index : Int32,
  a : PageCounter,
  b : PageCounter,
  c : PageCounter,
) -> CounterRun? {
  if index < 0 ||
    index >= a.total ||
    a.total != b.total ||
    b.total != c.total ||
    a.number + 1 != b.number ||
    b.number + 1 != c.number ||
    !a.aligned(b) ||
    !a.aligned(c) {
    return None
  }
  let current = if index == 0 {
    a
  } else if index == a.total - 1 {
    c
  } else {
    b
  }
  if current.number != index + 1 {
    return None
  }
  Some({ current, })
}

///|
/// Only the exact counter of the selected sheet may be dropped. Never
/// drop more lines than were actually measured at the foot of the page.
fn PageCounter::headings(
  self : PageCounter,
  headings : FixedArray[String],
) -> Array[String]? {
  let label = counter_label(self.number, self.total)
  let out = []
  let mut removed = 0
  for name in headings {
    if name == label {
      removed += 1
      if removed > self.copies {
        return None
      }
    } else {
      out.push(name)
    }
  }
  Some(out)
}

///|
/// Compare the two nearby heading sequences *only*. The caller must
/// independently validate text, placement and the section hierarchy.
/// Identical sequences need no exception. Leave everything else intact.
pub fn CounterRun::explains_difference(
  self : CounterRun,
  before : FixedArray[String],
  peer : CounterRun,
  after : FixedArray[String],
) -> Bool {
  if before.length() > 24 ||
    after.length() > 24 ||
    before == after ||
    !self.current.aligned(peer.current) ||
    (self.current.number - peer.current.number).abs() > 3 {
    return false
  }
  guard self.current.headings(before) is Some(left) else { return false }
  guard peer.current.headings(after) is Some(right) else { return false }
  left == right
}
