///|
/// A physical page number at the top of a leaf. It may share a baseline
/// with a running title. The number must alternate consistently or stay
/// in the same margin, with enough space to separate it from the body.
priv struct TopLabel {
  edge : Double
  height : Double
  baseline : Double
  right : Bool
  title : String
  page : PrintedPage
}

///|
/// Evidence only for the five consecutive physical pages supplied.
/// Unlike PageSeries, this run checks the top margin, not the foot.
struct RunningHeads {
  start : Int32
  labels : Array[TopLabel]
  mut valid : Bool
}

///|
pub fn RunningHeads::new(start : Int32) -> RunningHeads {
  { start, labels: [], valid: start >= 0 && start <= 1695, }
}

///|
fn TopLabel::matches(self : TopLabel, other : TopLabel) -> Bool {
  self.title == other.title &&
  self.right == other.right &&
  (self.height - other.height).abs() <= 0.25 &&
  (self.edge - other.edge).abs() <= 1.25 &&
  (self.baseline - other.baseline).abs() <= 1.0
}

///|
fn PrintedPage::top_label(
  p : PrintedPage,
  index : Int32,
  g : FixedArray[Double],
  box : FixedArray[Double],
) -> TopLabel? {
  if box.length() != 4 ||
    p.lines.length() < 6 ||
    p.text.length() < 240 ||
    p.text.length() > 24000 ||
    g.length() != p.text.length() * 8 {
    return None
  }
  let w = box[2] - box[0]
  let h = box[3] - box[1]
  if !(w >= 250.0 && w < 2200.0 && h >= 360.0 && h < 2600.0) {
    return None
  }
  let baseline = g[1]
  let companion = (baseline - g[8 * p.lines[1] + 1]).abs() <= 0.5
  let digits = (index + 1).to_string()
  let first = p.words(0, p.lines[1]) == digits
  if !first && !companion {
    return None
  }
  let lo = if first { 0 } else { p.lines[1] }
  let hi = if first { p.lines[1] } else { p.lines[2] }
  let body = if companion { p.lines[2] } else { p.lines[1] }
  if hi - lo != digits.length() ||
    p.words(lo, hi) != digits ||
    p.text[lo:hi].to_owned() != digits ||
    body > 120 {
    return None
  }
  let height = g[lo * 8 + 5]
  let x0 = g[lo * 8]
  let x1 = g[(hi - 1) * 8 + 2]
  let right = x0 >= box[0] + 0.72 * w
  if !(height >= 5.5 &&
    height <= 16.0 &&
    baseline >= box[1] + 0.84 * h &&
    baseline <= box[3] - 0.9 * height &&
    x0 >= box[0] + height &&
    x1 <= box[2] - height &&
    (right || x1 <= box[0] + 0.28 * w)) {
    return None
  }
  for i in 0..<body {
    let k = i * 8
    let dx = g[k + 2] - g[k]
    if !((g[k + 1] - baseline).abs() <= 0.6 &&
      (g[k + 3] - baseline).abs() <= 0.6 &&
      g[k + 4].abs() <= 0.02 * height &&
      (g[k + 5] - height).abs() <= 0.25 &&
      g[k] >= box[0] &&
      g[k + 2] <= box[2] &&
      dx > 0.0) {
      return None
    }
    if i >= lo && i < hi {
      if !(dx >= 0.2 * height &&
        dx <= 0.85 * height &&
        (i == lo || (g[k] - g[k - 6]).abs() < 0.12 * height)) {
        return None
      }
    } else if !(g[k] > x1 + 3.0 * height || g[k + 2] < x0 - 3.0 * height) {
      return None
    }
  }
  let mut title = ""
  if companion {
    title = if first { p.words(hi, body) } else { p.words(0, lo) }
    if title.length() < 8 || title.length() > 144 {
      return None
    }
    let mut letters = 0
    for c in title {
      if alphabetic(c.to_int()) {
        letters += 1
      }
    }
    if letters < 6 {
      return None
    }
  }
  // A diagram or a higher line in another column invalidates this
  // interpretation, regardless of the extractor's text order.
  for i in body..<p.text.length() {
    let k = i * 8
    if !(g[k + 1] <= baseline - 1.35 * height &&
      g[k + 3] <= baseline - 1.35 * height &&
      g[k + 1] >= box[1] - height &&
      g[k + 3] >= box[1] - height) {
      return None
    }
  }
  Some({
    edge: if right {
      x1
    } else {
      x0
    },
    height,
    baseline,
    right,
    title,
    page: p,
  })
}

///|
/// A failure closes the run so a caller cannot skip a leaf or retry
/// just one of several competing heading interpretations.
pub fn RunningHeads::append(
  self : RunningHeads,
  index : Int32,
  page : PrintedPage,
  grid : FixedArray[Double],
  box : FixedArray[Double],
  unit : Double,
) -> Bool {
  let n = self.labels.length()
  let prior = self.valid
  self.valid = false
  if !prior || index != self.start + n || n >= 5 || unit != 1.0 {
    return false
  }
  guard page.top_label(index, grid, box) is Some(label) else { return false }
  if n > 0 {
    let initial = self.labels[0]
    if (initial.height - label.height).abs() > 0.25 ||
      (initial.baseline - label.baseline).abs() > 1.0 ||
      (initial.title == "") != (label.title == "") {
      return false
    }
  }
  if n >= 2 && !self.labels[n - 2].matches(label) {
    return false
  }
  self.labels.push(label)
  self.valid = true
  true
}

///|
fn RunningHeads::at(
  self : RunningHeads,
  index : Int32,
  p : PrintedPage,
) -> TopLabel? {
  if !self.valid ||
    self.labels.length() != 5 ||
    index < self.start ||
    index >= self.start + 5 {
    return None
  }
  let item = self.labels[index - self.start]
  if item.page.text != p.text ||
    item.page.raw != p.raw ||
    item.page.lines != p.lines ||
    item.page.starts != p.starts ||
    p.words(0, p.lines[1]) != (index + 1).to_string() {
    return None
  }
  Some(item)
}

///|
/// A page shift may change the printed number without changing the
/// passage. Keep a different adjacent header, ambiguous attribution,
/// and any changed punctuation in the local frame visible for review.
pub fn Passage::running_header(
  a : Passage,
  b : Passage,
  from : Int32,
  to : Int32,
  left : RunningHeads,
  right : RunningHeads,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  if from == to ||
    from < 1 ||
    to < 1 ||
    from > 1699 ||
    to > 1699 ||
    a.last - a.first < 4 ||
    a.last - a.first > 300 ||
    a.printed() != b.printed() {
    return false
  }
  guard left.at(from, a.page) is Some(u) else { return false }
  guard right.at(to, b.page) is Some(v) else { return false }
  let opposite = fn(run : RunningHeads, page : Int32) {
    run.labels[(page - run.start + 1) % 2]
  }
  // A one-page insertion exchanges the two sides of a spread. Compare
  // the physical conventions of odd leaves with odd leaves and likewise
  // for even leaves. Never discard a difference in the printed titles.
  let other_left = opposite(left, from)
  let other_right = opposite(right, to)
  let same_design = if from % 2 == to % 2 {
    u.matches(v) && other_left.matches(other_right)
  } else {
    u.matches(other_right) && other_left.matches(v)
  }
  if !same_design || u.title != v.title {
    return false
  }
  let n = if u.title == "" { 1 } else { 2 }
  // Short labels and large moves are admissible only within a longer,
  // unique span. Never trade a shorter side for a longer opposite side.
  let flank = if (from - to).abs() > 6 || a.last - a.first < 18 {
    144
  } else {
    128
  }
  a.first >= a.page.lines[n] + flank &&
  b.first >= b.page.lines[n] + flank &&
  a.frame_ok(b, flank, old, next) &&
  a.window(flank, flank) == b.window(flank, flank)
}

///|
/// If both neighbours print their real page numbers, a different
/// intervening number is a warning even if no known header pattern fits.
pub fn interrupted_number(
  index : Int32,
  before : String,
  label : String,
  after : String,
) -> Bool {
  if index < 1 ||
    index >= 1699 ||
    label == (index + 1).to_string() ||
    label.length() < 1 ||
    label.length() > 5 {
    return false
  }
  for c in label {
    if !(c.to_int() is (48..<=57)) {
      return false
    }
  }
  before == index.to_string() && after == (index + 2).to_string()
}
