///|
priv struct ReadingFrame {
  leading : String
  selected : String
  trailing : String
  joined : String
  first_space : Bool
  last_space : Bool
  cuts : Array[Int32]
}

///|
fn small_gap(s : String, i : Int32) -> Bool {
  i >= 0 && i < s.length() && s[i].to_int() is (9 | 10 | 32)
}

///|
/// Project each side separately, retaining spaces at the boundaries
/// of the selection. A cut at an edge could move the first or last
/// glyph across that edge, so it is deliberately ineligible.
fn Passage::read_frame(self : Passage) -> ReadingFrame? {
  let p = self.page
  if self.last - self.first < 16 ||
    self.last - self.first > 440 ||
    self.first < 112 ||
    self.last + 112 > p.text.length() ||
    p.lines.length() > 2400 ||
    p.text.length() > 80000 ||
    !self.clean_edges(112, 112) {
    return None
  }
  let lo = p.starts[self.first - 112]
  let from = p.starts[self.first]
  let to = p.starts[self.last]
  let hi = p.starts[self.last + 112]
  if hi - lo > 2100 {
    return None
  }
  let raw = p.raw
  let cuts = []
  for i in lo..<hi {
    if !line_dash(raw, i) {
      continue
    }
    if (i <= from && i + 2 >= from) || (i <= to && i + 2 >= to) {
      return None
    }
    // 112 search units include the entire smaller comparison border.
    // Verify every dash in the projection including those just outside
    // that border. A failed check is a reason to keep the item on hold.
    if i < lo + 2 || i + 4 > hi || cuts.length() >= 6 {
      return None
    }
    cuts.push(i)
  }
  let left = join_for_count(raw[lo:from].to_owned())
  let right = join_for_count(raw[to:hi].to_owned())
  if left.length() < 104 || right.length() < 104 {
    return None
  }
  let leading = left[left.length() - 104:].to_owned()
  let trailing = right[:104].to_owned()
  let selected = join_for_count(raw[from:to].to_owned())
  if !clean_prose(leading) ||
    !clean_prose(trailing) ||
    selected.length() < 16 ||
    selected.length() > 620 {
    return None
  }
  let first_space = small_gap(raw, from - 1)
  let last_space = small_gap(raw, to - 1)
  let l = if first_space { " " } else { "" }
  let r = if last_space { " " } else { "" }
  let joined = leading + l + selected + r + trailing
  Some({ leading, selected, trailing, joined, first_space, last_space, cuts, })
}

///|
/// A line-end dash must be the actual final glyph, not a minus sign in
/// the middle of a row, not a break between columns, and not a spurious
/// newline inferred from the text alone.
fn PrintedPage::continuation(
  p : PrintedPage,
  cut : Int32,
  grid : FixedArray[Double],
  paragraph : Bool,
) -> (String, String)? {
  let raw = p.raw
  if !line_dash(raw, cut) || grid.length() != p.text.length() * 8 {
    return None
  }
  let mut a = cut
  let mut b = cut + 2
  while lower_at(raw, a - 1) {
    a -= 1
  }
  while lower_at(raw, b) {
    b += 1
  }
  if !isolated(raw, a - 1) ||
    !isolated(raw, b) ||
    cut - a > 24 ||
    b - cut - 2 > 24 {
    return None
  }
  let mut lo = 0
  let mut hi = p.lines.length()
  while lo < hi {
    let middle = (lo + hi) / 2
    if p.starts[p.lines[middle]] < cut + 2 {
      lo = middle + 1
    } else {
      hi = middle
    }
  }
  if lo == 0 || lo == p.lines.length() {
    return None
  }
  let dash = p.lines[lo] - 1
  let left_size = cut - a
  let right_size = b - cut - 2
  if p.starts[dash + 1] != cut + 2 ||
    p.starts[dash] != cut ||
    dash < left_size ||
    dash + right_size >= p.text.length() ||
    p.starts[dash - left_size] != a ||
    p.starts[dash + right_size] != b - 1 ||
    (
      !@ferry.printed_break(
        grid,
        p.lines[lo - 1],
        dash,
        p.limit(lo),
        left_size,
        right_size,
      ) &&
      !(paragraph && p.paragraph_column(grid, lo, dash, left_size, right_size))
    ) {
    return None
  }
  Some((raw[a:cut].to_owned(), raw[cut + 2:b].to_owned()))
}

///|
fn PrintedPage::physical_cut(
  p : PrintedPage,
  cut : Int32,
  grid : FixedArray[Double],
  old : SpellingBook,
  next : SpellingBook,
  paragraph : Bool,
) -> Bool {
  guard p.continuation(cut, grid, paragraph) is Some((l, r)) else {
    return false
  }
  old.attests(l, r) && next.attests(l, r)
}

///|
/// Check that at least one line break is present and that the printed
/// words and their boundaries agree. This is evidence for one candidate,
/// not a search operation. The host is still responsible for rejecting
/// competing destinations, changed headings and non-text annotations.
/// The callers supply one complete raw SpellingBook for each edition and
/// the original (eight values per search unit) page grids.
pub fn Passage::line_witness(
  a : Passage,
  b : Passage,
  old : SpellingBook,
  next : SpellingBook,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  if left.length() != a.page.text.length() * 8 ||
    right.length() != b.page.text.length() * 8 {
    return false
  }
  guard a.read_frame() is Some(x) else { return false }
  guard b.read_frame() is Some(y) else { return false }
  if x.cuts.length() + y.cuts.length() == 0 ||
    !a.clean_edges(72, 72) ||
    !b.clean_edges(72, 72) ||
    same_type(a.window(72, 72), b.window(72, 72)) ||
    x.leading != y.leading ||
    x.trailing != y.trailing ||
    x.selected != y.selected ||
    x.first_space != y.first_space ||
    x.last_space != y.last_space ||
    old.folded.classify(x.joined) != Unique ||
    next.folded.classify(y.joined) != Unique {
    return false
  }
  let paragraph = a.full_line() &&
    b.full_line() &&
    join_for_count(a.page.raw) == join_for_count(b.page.raw)
  for cut in x.cuts {
    if !a.page.physical_cut(cut, left, old, next, paragraph) {
      return false
    }
  }
  for cut in y.cuts {
    if !b.page.physical_cut(cut, right, old, next, paragraph) {
      return false
    }
  }
  true
}
