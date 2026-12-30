///|
/// Collect extra title evidence *in addition* to the heading and outline
/// checks. A running counter may precede the true title in reading order.
/// Counting only the first changed line would miss the second change.
fn PrintedPage::above_selection(
  self : PrintedPage,
  first : Int32,
  grid : FixedArray[Double],
) -> Array[String]? {
  if self.lines.length() > 2400 ||
    self.text.length() > 80000 ||
    self.raw.length() > 80000 ||
    first < 0 ||
    first >= self.text.length() ||
    !self.edge(first) ||
    grid.length() != 8 * self.text.length() {
    return None
  }
  let em = grid[8 * first + 5]
  if !(em > 0.0 && em < 100000.0) {
    return None
  }
  let end = self.line_at(first)
  let titles = []
  for line in 0..<end {
    let start = self.lines[line]
    let stop = self.lines[line + 1]
    let n = stop - start
    let mut large = 0
    for j in start..<stop {
      let size = grid[j * 8 + 5]
      if !(size.abs() < 100000.0) {
        return None
      }
      if size >= em * 1.10 {
        large += 1
      }
    }
    let y = grid[8 * start + 1]
    let next = grid[8 * stop + 1]
    if !(y.abs() < 1000000.0 && next.abs() < 1000000.0) {
      return None
    }
    // Catch a same-size title set off with white space, and short
    // headings printed immediately under a running head. Do not
    // identify a number, or a line of running prose, as a title by
    // vertical distance alone.
    let prominent = 2 * large >= n
    let detached = n <= 64 && (y - next >= 1.70 * em || (line < 5 && n <= 36))
    if !prominent && !detached {
      continue
    }
    let label = self.line(line)
    if label.length() == 0 {
      continue
    }
    let last = label[label.length() - 1].to_int()
    let first_char = label[0].to_int()
    let resembles_title = !(last is (33 | 44 | 45 | 46 | 59 | 63 | 8208 | 12290)) &&
      (
        first_char is (65..<=90 | 0x3400..<=0x9fff) ||
        (first_char is (97..<=122) && y - next >= 1.70 * em)
      )
    if prominent || resembles_title {
      if titles.length() >= 48 || label.length() > 240 {
        return None
      }
      titles.push(label)
    }
  }
  Some(titles)
}

///|
/// A mismatch vetoes a local reflow decision. An equal list (including
/// two empty lists) is never proof that two passages belong together.
/// Clients must check ordinary title markers and document structure too.
pub fn PrintedPage::same_display_titles(
  self : PrintedPage,
  first : Int32,
  other : PrintedPage,
  second : Int32,
  grid : FixedArray[Double],
  next_grid : FixedArray[Double],
) -> Bool {
  guard self.above_selection(first, grid) is Some(old) else { return false }
  guard other.above_selection(second, next_grid) is Some(new) else {
    return false
  }
  old == new
}
