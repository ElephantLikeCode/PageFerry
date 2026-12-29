///|
/// PDF reading order and vertical position are independent. Both modes
/// below require a printed label at the bottom of the sheet. In Leading
/// mode the text extractor emitted that label before the body.
#derive(Eq)
pub(all) enum LabelOrder {
  Leading
  Trailing
}

///|
priv struct Leaf {
  number : Int32
  unit : Double
  box : FixedArray[Double]
  x : Double
  y : Double
  height : Double
}

///|
/// Streaming proof for one five-sheet window. Consumes a glyph grid
/// immediately, retaining only a small measurement for each sheet.
/// A failed append invalidates the entire window.
struct PageSeries {
  order : LabelOrder
  start : Int32
  leaves : Array[Leaf]
  mut valid : Bool
}

///|
/// The start is a zero-based physical page index. A leading label must
/// agree with that index plus one. A trailing label may have an offset.
pub fn PageSeries::new(start : Int32, order : LabelOrder) -> PageSeries {
  let limit = if order == Leading { 9994 } else { 9999994 }
  { order, start, leaves: [], valid: start >= 0 && start <= limit, }
}

///|
/// Return the first UTF-16 unit of the terminal line, or the length of
/// the opening line. There is no terminal sentinel in the line index.
fn label_extent(
  order : LabelOrder,
  units : Int32,
  lines : FixedArray[Int32],
) -> Int32? {
  let n = lines.length()
  if n < 3 || lines[0] != 0 || lines[n - 1] >= units {
    return None
  }
  for i in 1..<n {
    if lines[i] <= lines[i - 1] {
      return None
    }
  }
  match order {
    Leading if units >= 240 && lines[1] <= 4 => Some(lines[1])
    Trailing if units >= 160 && n >= 5 && units - lines[n - 1] <= 7 =>
      Some(lines[n - 1])
    _ => None
  }
}

///|
/// Reject malformed page and label data before a caller fetches the
/// (potentially expensive) grid. The full check repeats the validation.
pub fn PageSeries::expects(
  self : PageSeries,
  index : Int32,
  label : String,
  units : Int32,
  lines : FixedArray[Int32],
) -> Bool {
  let k = self.leaves.length()
  if !self.valid || k >= 5 || index != self.start + k {
    return false
  }
  guard label_extent(self.order, units, lines) is Some(edge) else {
    return false
  }
  guard positive(label[:], 7) is Some(value) else { return false }
  match self.order {
    Leading => label.length() == edge && value == index + 1
    Trailing => value > index && (k == 0 || value == self.leaves[0].number + k)
  }
}

///|
fn measure(
  order : LabelOrder,
  label : String,
  lines : FixedArray[Int32],
  grid : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> Leaf? {
  if grid.length() % 8 != 0 ||
    view.length() != 4 ||
    !unit.is_finite() ||
    unit <= 0.0 {
    return None
  }
  let units = grid.length() / 8
  guard label_extent(order, units, lines) is Some(edge) else { return None }
  guard positive(label[:], 7) is Some(number) else { return None }
  let leading = order == Leading
  let start = if leading { 0 } else { edge }
  let end = if leading { edge } else { units }
  for v in view {
    if !v.is_finite() {
      return None
    }
  }
  let x = grid[8 * start]
  let y = grid[8 * start + 1]
  let height = grid[8 * start + 5]
  let distance = y - view[1]
  let span = view[3] - view[1]
  if view[2] <= view[0] ||
    span <= 0.0 ||
    !span.is_finite() ||
    distance <= 0.0 ||
    distance > 0.105 * span {
    return None
  }
  if leading && (height < 4.0 || height > 24.0) {
    return None
  }
  for i in start..<end {
    let g = 8 * i
    for j in g..<(g + 6) {
      if !grid[j].is_finite() {
        return None
      }
    }
    if (grid[g + 1] - y).abs() > 0.5 ||
      grid[g + 4].abs() > 0.2 ||
      grid[g] < view[0] ||
      grid[g + 2] > view[2] ||
      (leading && (grid[g + 5] - height).abs() > 0.3) {
      return None
    }
  }
  // A numbered heading must not be interpreted as an isolated footer.
  if leading {
    for i in end..<units {
      let row = grid[8 * i + 1]
      if !row.is_finite() || row - y < height * 1.25 {
        return None
      }
    }
  }
  Some({ number, unit, box: view.copy(), x, y, height, })
}

///|
/// A grid uses eight values per normalized UTF-16 unit:
/// baseline start and end (two pairs), vertical vector, ascent and descent.
/// Pass only unrotated, static sheets with a trusted text-to-glyph map.
pub fn PageSeries::append(
  self : PageSeries,
  index : Int32,
  label : String,
  lines : FixedArray[Int32],
  grid : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> Bool {
  let expected = self.expects(index, label, grid.length() / 8, lines)
  self.valid = false
  guard expected else { return false }
  guard measure(self.order, label, lines, grid, view, unit) is Some(leaf) else {
    return false
  }
  let k = self.leaves.length()
  if self.order == Leading {
    if k >= 2 && (leaf.x - self.leaves[k - 2].x).abs() >= 16.0 {
      return false
    }
  } else if k > 0 && (leaf.y - self.leaves[k - 1].y).abs() > 1.2 {
    return false
  }
  self.leaves.push(leaf)
  self.valid = true
  true
}

///|
/// Physical index zero would carry this printed number. In Leading
/// mode the result is always one. None means there is no usable proof.
pub fn PageSeries::base(self : PageSeries) -> Int32? {
  if !self.valid || self.leaves.length() != 5 {
    return None
  }
  let leading = self.order == Leading
  let anchor = self.leaves[if leading { 2 } else { 0 }]
  for leaf in self.leaves {
    if leaf.unit != anchor.unit {
      return None
    }
    for i in 0..<4 {
      if (leaf.box[i] - anchor.box[i]).abs() * leaf.unit > 0.0001 {
        return None
      }
    }
    if leading &&
      (
        (leaf.y - anchor.y).abs() >= 1.2 ||
        (leaf.height - anchor.height).abs() >= 0.5
      ) {
      return None
    }
  }
  Some(self.leaves[0].number - self.start)
}
