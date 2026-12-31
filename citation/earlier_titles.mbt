///|
/// A small reverse index of display lines and free-standing labels. Only
/// a compact title and its size survive. No PDF handles or geometry are
/// retained. The sheet number is one-based, as on the printed folio.
struct TitleSheet {
  page : Int32
  count : Int32
  items : Array[(String, Double)]
}

///|
/// Recognise a heading wrapped over multiple lines. A baseline jump, an
/// indentation change, or a change of size ends the cluster.
fn PrintedPage::joins_title(
  self : PrintedPage,
  first : Int32,
  grid : FixedArray[Double],
) -> Bool {
  let a = 8 * self.lines[first]
  let b = 8 * self.lines[first + 1]
  let size = grid[a + 5]
  let step = grid[a + 1] - grid[b + 1]
  (size - grid[b + 5]).abs() <= 0.05 * size &&
  (grid[a] - grid[b]).abs() <= 0.8 * size &&
  step <= 2.0 * size &&
  step >= 0.8 * size
}

///|
/// A running page number is ignored only when its position has been
/// independently verified. A missing or ambiguous grid is a hard stop.
pub fn PrintedPage::title_sheet(
  self : PrintedPage,
  body : Double,
  grid : FixedArray[Double],
  page : Int32,
  count : Int32,
  measured : Bool,
) -> TitleSheet? {
  if !(body >= 4.0 && body <= 28.0) ||
    self.lines.is_empty() ||
    self.lines.length() > 1200 ||
    self.raw.length() > 80000 ||
    self.text.length() > 80000 ||
    grid.length() != 8 * self.text.length() ||
    page < 1 ||
    page > count {
    return None
  }
  let items = []
  let mut i = self.lines.length()
  while i > 0 {
    i -= 1
    let style = self.heading_line(i, grid, body)
    let literal = self.line(i)
    if style < 0 || literal.is_empty() || items.length() >= 96 {
      return None
    }
    if bare_count(literal, page, count, measured) {
      continue
    }
    let em = grid[self.lines[i] * 8 + 5]
    if style == 0 {
      if em >= 0.94 * body &&
        em <= 1.10 * body &&
        literal.length() <= 80 &&
        possible_subheading(self, i, grid, body, literal, []) {
        items.push((literal, 0.0))
      }
      continue
    }
    let tail = i
    let mut name = literal
    while i > 0 &&
          self.heading_line(i - 1, grid, body) == 1 &&
          self.joins_title(i - 1, grid) {
      if tail - i >= 3 {
        return None
      }
      i -= 1
      name = self.line(i) + " " + name
    }
    if name.length() > 200 {
      return None
    }
    items.push((name, em / body))
  }
  Some({ page, count, items, })
}

///|
/// Compare in reading order, including titles on the sheet of the mark.
/// Repagination can change the last heading on an earlier sheet without
/// changing any section. Look for the closest heading at the same level
/// or above, the closest larger parent and any intervening plain label.
/// The selected heading must be independently unique in the book.
fn prior_path(
  sheets : FixedArray[TitleSheet?],
  name : String,
) -> (String, String, String)? {
  if sheets.is_empty() ||
    sheets.length() > 5 ||
    name.length() < 5 ||
    name.length() > 200 {
    return None
  }
  guard sheets[0] is Some(lead) else { return None }
  if sheets.length() != lead.page.min(5) {
    return None
  }
  let mut at = 0.0
  let mut same = ""
  let mut parent = ""
  let mut label = ""
  for i in 0..<sheets.length() {
    guard sheets[i] is Some(row) else { return None }
    if row.page != lead.page - i || row.count != lead.count {
      return None
    }
    for (title, size) in row.items {
      if title == name && size > 0.0 {
        if i != 0 || at > 0.0 {
          return None
        }
        at = size
        continue
      }
      if at == 0.0 {
        continue
      }
      if size == 0.0 {
        if same == "" && label == "" {
          label = title
        }
      } else {
        if same == "" && size >= 0.94 * at {
          same = title
        }
        if parent == "" && size > 1.085 * at {
          parent = title
        }
      }
    }
    if at == 0.0 {
      return None
    }
  }
  Some((same, parent, label))
}

///|
/// False rejects this particular form of corroboration. True is not
/// permission to move a mark without the independent lexical, physical,
/// ambiguity and ownership checks. Sheets begin with the one carrying
/// the heading, followed by up to four consecutive earlier sheets.
pub fn same_lineage(
  left : FixedArray[TitleSheet?],
  right : FixedArray[TitleSheet?],
  title : String,
) -> Bool {
  guard prior_path(left, title) is Some(a) else { return false }
  guard prior_path(right, title) is Some(b) else { return false }
  a == b
}
